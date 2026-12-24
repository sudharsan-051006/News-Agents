import { supabase } from "../supabaseClient";

export const BROADCAST_CDN_BASE =
  "https://atonkzxonfemlctmtdvo.supabase.co/storage/v1/object/public/news_videos";

const isTimestampId = (val) =>
  typeof val === "string" && /^\d{4}-\d{2}-\d{2}T/.test(val);

const formatPublishedAgo = (ed) => {
  const rawIso = ed.updated_at || ed.created_at || (isTimestampId(ed.id) ? ed.id : null);
  let dt = rawIso ? new Date(rawIso) : null;

  if ((!dt || Number.isNaN(dt.getTime())) && typeof ed.publishedAt === "string") {
    const m = ed.publishedAt.match(/(\d{4}-\d{2}-\d{2})\s*•\s*(\d{2}):(\d{2})(AM|PM)/i);
    if (m) {
      let hours = parseInt(m[2], 10);
      const mins = m[3];
      const ampm = m[4].toUpperCase();
      if (ampm === "PM" && hours < 12) hours += 12;
      if (ampm === "AM" && hours === 12) hours = 0;
      dt = new Date(`${m[1]}T${String(hours).padStart(2, "0")}:${mins}:00+05:30`);
    }
  }

  if (!dt || Number.isNaN(dt.getTime())) {
    return ed.publishedAgo || ed.publishedAt || "";
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round((startOfToday - startOfDate) / 86400000);
  const timeStr = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  if (diffDays === 0) return `Today, ${timeStr}`;
  if (diffDays === 1) return `Yesterday, ${timeStr}`;
  const dateStr = dt.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${dateStr}, ${timeStr}`;
};

/**
 * Normalize raw manifest editions into consistent broadcast video items.
 * Zero hardcoded videos: everything comes from Supabase Storage manifest.
 */
export function normalizeManifestEditions(manifest) {
  if (!manifest?.editions || !Array.isArray(manifest.editions)) {
    return [];
  }
  return manifest.editions.map((ed) => {
    const filename = ed.filename || `${ed.id}.mp4`;
    const stem = filename.replace(/\.mp4$/i, "");
    const timestampId = ed.updated_at || ed.created_at || ed.id;
    return {
      ...ed,
      id: String(timestampId),
      stem: ed.stem || stem,
      video_name: ed.video_name || filename,
      videoUrl: ed.videoUrl || `${BROADCAST_CDN_BASE}/${filename}`,
      thumbnailUrl: ed.thumbnailUrl || `${BROADCAST_CDN_BASE}/thumbnails/${stem}.jpg`,
      publishedAgo: formatPublishedAgo(ed),
    };
  });
}

/**
 * Fetch and merge broadcast manifests from:
 * 1) Live Google Drive API (`/api/drive-videos`)
 * 2) Supabase Storage `broadcast_manifest.json` + direct `news_videos` bucket listing fallback
 * 3) Local `/broadcast/broadcast_manifest.json` fallback
 */
export async function fetchBroadcastManifest() {
  const ts = Date.now();
  const driveUrl = `/api/drive-videos?t=${ts}`;
  const localUrl = `/broadcast/broadcast_manifest.json?t=${ts}`;
  const cdnUrl = `${BROADCAST_CDN_BASE}/broadcast_manifest.json?t=${ts}`;

  const fetchJson = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return res.json();
  };

  const [driveRes, localRes, cdnRes] = await Promise.allSettled([
    fetchJson(driveUrl),
    fetchJson(localUrl),
    fetchJson(cdnUrl),
  ]);

  const driveEditions =
    driveRes.status === "fulfilled" ? normalizeManifestEditions(driveRes.value) : [];
  const cdnEditions =
    cdnRes.status === "fulfilled" ? normalizeManifestEditions(cdnRes.value) : [];
  const localEditions =
    cdnEditions.length === 0 && localRes.status === "fulfilled"
      ? normalizeManifestEditions(localRes.value)
      : [];

  let storageFallbackEditions = [];
  if (driveEditions.length === 0 && cdnEditions.length === 0 && localEditions.length === 0) {
    try {
      const { data: storageItems } = await supabase.storage
        .from("news_videos")
        .list("", { limit: 50, sortBy: { column: "created_at", order: "desc" } });
      const mp4s = (storageItems || []).filter((f) => f?.name && f.name.toLowerCase().endsWith(".mp4"));
      storageFallbackEditions = normalizeManifestEditions({
        editions: mp4s.map((f) => {
          const name = f.name;
          const lower = name.toLowerCase();
          const categoryKey =
            lower.startsWith("short_") || lower.startsWith("spotlight")
              ? "shorts"
              : lower.includes("trending")
              ? "trending"
              : "top25";
          return {
            id: f.updated_at || f.created_at || name,
            filename: name,
            title: name.replace(/\.mp4$/i, "").replace(/[_-]+/g, " "),
            categoryKey,
            created_at: f.created_at,
            updated_at: f.updated_at,
          };
        }),
      });
    } catch {
      // ignore
    }
  }

  const mergedByName = new Map();
  for (const ed of [...cdnEditions, ...localEditions, ...storageFallbackEditions, ...driveEditions]) {
    const key = ed.video_name || ed.filename || ed.id;
    const existing = mergedByName.get(key);
    if (!existing || ed.storage === "google_drive" || ed.driveFileId) {
      mergedByName.set(key, ed);
    }
  }

  let editions = Array.from(mergedByName.values());

  // Resolve Supabase Storage timestamps only for non-Drive editions lacking a timestamp ID
  const needsSupabaseTs = editions.some(
    (ed) => ed.storage !== "google_drive" && !ed.driveFileId && !isTimestampId(ed.id)
  );
  if (needsSupabaseTs) {
    try {
      const { data: storageItems } = await supabase.storage.from("news_videos").list();
      if (Array.isArray(storageItems) && storageItems.length > 0) {
        const tsByName = new Map();
        for (const item of storageItems) {
          if (item?.name) {
            const itemTs = item.updated_at || item.created_at;
            if (itemTs) tsByName.set(item.name, itemTs);
          }
        }
        editions = editions.map((ed) => {
          if (ed.storage === "google_drive" || ed.driveFileId || isTimestampId(ed.id)) {
            return ed;
          }
          const resolvedTs = tsByName.get(ed.video_name) || tsByName.get(ed.filename);
          return resolvedTs ? { ...ed, id: String(resolvedTs) } : ed;
        });
      }
    } catch (e) {
      console.warn("Could not resolve storage timestamps for manifest:", e);
    }
  }

  // Drop duplicate *_latest.mp4 aliases when timestamped videos exist, and sort newest-first
  const hasTimestampedTop25 = editions.some(
    (ed) =>
      ed.video_name !== "top25_headlines_latest.mp4" &&
      ed.categoryKey === "top25"
  );
  const hasTimestampedTrending = editions.some(
    (ed) =>
      ed.video_name !== "trending_headlines_latest.mp4" &&
      ed.categoryKey === "trending"
  );
  const hasTimestampedShorts = editions.some(
    (ed) =>
      ed.video_name !== "spotlight_latest.mp4" &&
      ed.categoryKey === "shorts"
  );

  editions = editions.filter((ed) => {
    if (ed.video_name === "top25_headlines_latest.mp4" && hasTimestampedTop25) return false;
    if (ed.video_name === "trending_headlines_latest.mp4" && hasTimestampedTrending) return false;
    if (ed.video_name === "spotlight_latest.mp4" && hasTimestampedShorts) return false;
    return true;
  });

  editions.sort((a, b) => {
    const ta = Date.parse(a.id) || 0;
    const tb = Date.parse(b.id) || 0;
    return tb - ta;
  });

  return editions;
}
