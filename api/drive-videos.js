/**
 * Vercel Serverless Function: /api/drive-videos
 * Lists newly uploaded .mp4 broadcast videos from Google Drive so news_web
 * displays incoming Drive videos alongside existing Supabase Storage videos.
 */

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";

function parseCategory(name) {
  const lower = String(name || "").toLowerCase();
  if (lower.startsWith("short_") || lower.startsWith("spotlight")) {
    return {
      categoryKey: "shorts",
      badge: "60-SEC SPOTLIGHT",
      subtitle: "60-Second Fast-Paced Incident Spotlight",
      coverageBadge: "Focused Incident Analysis",
      views: "4 Incident Segments",
    };
  }
  if (lower.includes("trending")) {
    return {
      categoryKey: "trending",
      badge: "TRENDING TOP 10",
      subtitle: "Top 10 Global Trending Stories & AI Analysis",
      coverageBadge: "Real-Time Momentum Watch",
      views: "10 Trending Topics",
    };
  }
  return {
    categoryKey: "top25",
    badge: "TOP 25 HEADLINES",
    subtitle: "25 Verified Global Headlines & Intelligence",
    coverageBadge: "Complete Daily Briefing",
    views: "25 Verified Headlines",
  };
}

function buildTitleFromFilename(name) {
  let clean = String(name || "").replace(/\.mp4$/i, "");
  clean = clean.replace(/_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}(?:AM|PM)$/i, "");
  clean = clean.replace(/^short_/i, "");
  if (clean === "top25_headlines_latest" || clean.startsWith("top25_headlines")) {
    return "Top 25 News Headlines";
  }
  if (clean === "trending_headlines_latest" || clean.startsWith("trending_headlines")) {
    return "Trending Stories Bulletin";
  }
  return (
    clean
      .replace(/[_-]+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase()) || "Elinity Broadcast"
  );
}

function formatPublishedAt(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return "";
  const ist = new Date(dt.getTime() + 5.5 * 60 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  let hours = ist.getUTCHours();
  const mins = String(ist.getUTCMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${y}-${m}-${d} • ${String(hours).padStart(2, "0")}:${mins}${ampm}`;
}

async function getAccessTokenFromEnv() {
  const raw = (process.env.GDRIVE_TOKEN_JSON || "").trim();
  if (!raw) return null;
  let info;
  try {
    info = JSON.parse(raw);
  } catch {
    return null;
  }
  if (info.refresh_token && info.client_id && info.client_secret) {
    const body = new URLSearchParams({
      client_id: info.client_id,
      client_secret: info.client_secret,
      refresh_token: info.refresh_token,
      grant_type: "refresh_token",
    });
    const res = await fetch(OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.access_token) return data.access_token;
    }
  }
  return info.token || null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const folderId = (process.env.GDRIVE_FOLDER_ID || "").trim();
  const apiKey = (process.env.GOOGLE_API_KEY || "").trim();
  const accessToken = await getAccessTokenFromEnv();

  if (!folderId || (!accessToken && !apiKey)) {
    return res.status(200).json({ storage: "google_drive", configured: false, editions: [] });
  }

  try {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false and mimeType contains 'video/'`,
      fields: "files(id,name,size,createdTime,modifiedTime,thumbnailLink,videoMediaMetadata)",
      orderBy: "createdTime desc",
      pageSize: "50",
    });
    if (!accessToken && apiKey) {
      params.set("key", apiKey);
    }

    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
    const driveRes = await fetch(`${DRIVE_FILES_URL}?${params.toString()}`, { headers });
    if (!driveRes.ok) {
      const errText = await driveRes.text();
      return res.status(200).json({
        storage: "google_drive",
        configured: true,
        error: `Drive HTTP ${driveRes.status}`,
        detail: errText.slice(0, 200),
        editions: [],
      });
    }

    const payload = await driveRes.json();
    const files = Array.isArray(payload.files) ? payload.files : [];

    const editions = files
      .filter((f) => String(f.name || "").toLowerCase().endsWith(".mp4"))
      .map((file) => {
        const name = file.name;
        const stem = name.replace(/\.mp4$/i, "");
        const meta = parseCategory(name);
        const title = buildTitleFromFilename(name);
        const createdIso = file.createdTime || file.modifiedTime || new Date().toISOString();
        const publishedAt = formatPublishedAt(createdIso);
        const durMs = Number(file.videoMediaMetadata?.durationMillis || 0);
        const durSec = durMs > 0 ? durMs / 1000 : null;
        const duration =
          durSec !== null
            ? `${String(Math.floor(durSec / 60)).padStart(2, "0")}:${String(Math.floor(durSec % 60)).padStart(2, "0")}`
            : meta.categoryKey === "shorts"
            ? "01:00"
            : "02:30";
        const sizeMb = file.size ? Math.round((Number(file.size) / (1024 * 1024)) * 10) / 10 : null;

        return {
          id: createdIso,
          stem,
          filename: name,
          video_name: name,
          driveFileId: file.id,
          storage: "google_drive",
          categoryKey: meta.categoryKey,
          label: publishedAt ? `${title} (${publishedAt})` : title,
          badge: meta.badge,
          videoUrl: `/api/drive-stream?id=${encodeURIComponent(file.id)}`,
          thumbnailUrl: file.thumbnailLink || `https://drive.google.com/thumbnail?id=${file.id}&sz=w1280`,
          duration,
          duration_seconds: durSec ? Math.round(durSec * 100) / 100 : null,
          views: meta.views,
          publishedAgo: publishedAt,
          channelName: "Elinity News Network",
          title: publishedAt ? `${title} (${publishedAt})` : title,
          subtitle: meta.subtitle,
          summary: `Rapid AI intelligence breakdown covering ${title}.`,
          coverageBadge: meta.coverageBadge,
          publishedAt,
          fileSizeMb: sizeMb,
        };
      });

    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
    return res.status(200).json({
      storage: "google_drive",
      configured: true,
      total_editions: editions.length,
      editions,
    });
  } catch (err) {
    return res.status(200).json({
      storage: "google_drive",
      configured: true,
      error: err?.message || "Drive fetch failed",
      editions: [],
    });
  }
}
