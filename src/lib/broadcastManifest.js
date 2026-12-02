export const BROADCAST_CDN_BASE =
  "https://atonkzxonfemlctmtdvo.supabase.co/storage/v1/object/public/news_videos";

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
    return {
      ...ed,
      video_name: ed.video_name || filename,
      videoUrl: ed.videoUrl || `${BROADCAST_CDN_BASE}/${filename}`,
      thumbnailUrl: ed.thumbnailUrl || `${BROADCAST_CDN_BASE}/thumbnails/${stem}.jpg`,
    };
  });
}

/**
 * Fetch the live broadcast manifest from Supabase Storage CDN,
 * falling back to the local public mirror only if the CDN request fails.
 */
export async function fetchBroadcastManifest() {
  const manifestUrl = `${BROADCAST_CDN_BASE}/broadcast_manifest.json?t=${Date.now()}`;
  try {
    const res = await fetch(manifestUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const manifest = await res.json();
    return normalizeManifestEditions(manifest);
  } catch (err) {
    console.warn("Live Supabase CDN manifest fetch failed, trying local mirror:", err);
    const localRes = await fetch(`/broadcast/broadcast_manifest.json?t=${Date.now()}`);
    if (!localRes.ok) throw new Error(`Local mirror HTTP ${localRes.status}`);
    const manifest = await localRes.json();
    return normalizeManifestEditions(manifest);
  }
}
