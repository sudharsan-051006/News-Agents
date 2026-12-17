export const config = {
  runtime: "edge",
};

const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";

let cachedToken = null;
let cachedTokenExp = 0;

async function getAccessToken() {
  const now = Date.now();
  if (cachedToken && now < cachedTokenExp) {
    return cachedToken;
  }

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
      if (data.access_token) {
        cachedToken = data.access_token;
        cachedTokenExp = now + Math.max(60, (Number(data.expires_in) || 3600) - 300) * 1000;
        return cachedToken;
      }
    }
  }

  return info.token || null;
}

export default async function handler(req) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const url = new URL(req.url);
  const fileId = (url.searchParams.get("id") || "").trim();
  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(fileId)) {
    return new Response("Invalid Drive file id", { status: 400 });
  }

  const accessToken = await getAccessToken();
  const apiKey = (process.env.GOOGLE_API_KEY || "").trim();
  if (!accessToken && !apiKey) {
    return new Response("Google Drive credentials not configured", { status: 500 });
  }

  const driveUrl = accessToken
    ? `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`
    : `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(apiKey)}`;

  const upstreamHeaders = {};
  if (accessToken) {
    upstreamHeaders["Authorization"] = `Bearer ${accessToken}`;
  }
  const range = req.headers.get("range");
  if (range) {
    upstreamHeaders["Range"] = range;
  }

  const driveRes = await fetch(driveUrl, {
    method: req.method,
    headers: upstreamHeaders,
  });

  if (!driveRes.ok && driveRes.status !== 206) {
    return new Response(`Drive stream error (${driveRes.status})`, {
      status: driveRes.status === 404 ? 404 : 502,
    });
  }

  const outHeaders = new Headers();
  outHeaders.set("Content-Type", driveRes.headers.get("content-type") || "video/mp4");
  outHeaders.set("Accept-Ranges", "bytes");
  outHeaders.set("Cache-Control", "public, max-age=3600");

  const contentRange = driveRes.headers.get("content-range");
  if (contentRange) outHeaders.set("Content-Range", contentRange);

  const contentLength = driveRes.headers.get("content-length");
  if (contentLength) outHeaders.set("Content-Length", contentLength);

  return new Response(req.method === "HEAD" ? null : driveRes.body, {
    status: driveRes.status,
    headers: outHeaders,
  });
}
