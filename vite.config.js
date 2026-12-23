import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

function localApiChatPlugin(env) {
  return {
    name: "local-api-chat",
    configureServer(server) {
      if (env.RAGAI_API_URL) process.env.RAGAI_API_URL = env.RAGAI_API_URL;
      if (env.RAGAI_API_KEY) process.env.RAGAI_API_KEY = env.RAGAI_API_KEY;
      if (env.GROQ_API_KEY) process.env.GROQ_API_KEY = env.GROQ_API_KEY;
      if (env.GROQ_MODEL) process.env.GROQ_MODEL = env.GROQ_MODEL;
      if (env.SUPABASE_URL || env.VITE_SUPABASE_URL) {
        process.env.SUPABASE_URL = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
      }
      if (env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_ANON_KEY) {
        process.env.SUPABASE_KEY = env.SUPABASE_SERVICE_ROLE_KEY || env.VITE_SUPABASE_ANON_KEY;
      }
      if (env.GDRIVE_FOLDER_ID) process.env.GDRIVE_FOLDER_ID = env.GDRIVE_FOLDER_ID;
      if (env.GDRIVE_TOKEN_JSON) process.env.GDRIVE_TOKEN_JSON = env.GDRIVE_TOKEN_JSON;
      if (env.GOOGLE_API_KEY) process.env.GOOGLE_API_KEY = env.GOOGLE_API_KEY;

      const wrapRes = (res) => ({
        statusCode: 200,
        setHeader(k, v) {
          res.setHeader(k, v);
        },
        status(code) {
          this.statusCode = code;
          res.statusCode = code;
          return this;
        },
        json(payload) {
          if (!res.headersSent) {
            res.setHeader("Content-Type", "application/json");
          }
          res.end(JSON.stringify(payload));
        },
        end(body) {
          res.end(body);
        },
      });

      server.middlewares.use("/api/drive-videos", async (req, res, next) => {
        if (req.url && req.url !== "/" && !req.url.startsWith("/?")) {
          return next();
        }
        try {
          if (
            process.env.GDRIVE_FOLDER_ID &&
            (process.env.GDRIVE_TOKEN_JSON || process.env.GOOGLE_API_KEY)
          ) {
            const { default: handler } = await import("./api/drive-videos.js");
            return await handler(req, wrapRes(res));
          }
          const prodRes = await fetch("https://www.elinity.in/api/drive-videos");
          const data = await prodRes.json();
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
        } catch (err) {
          console.error("Local /api/drive-videos error:", err);
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ storage: "google_drive", editions: [] }));
        }
      });

      server.middlewares.use("/api/drive-stream", async (req, res) => {
        try {
          const targetUrl = `https://www.elinity.in/api/drive-stream${req.url || ""}`;
          const headers = {};
          if (req.headers.range) headers.Range = req.headers.range;
          const upstream = await fetch(targetUrl, { method: req.method, headers });
          res.statusCode = upstream.status;
          for (const h of ["content-type", "content-length", "content-range", "accept-ranges"]) {
            const val = upstream.headers.get(h);
            if (val) res.setHeader(h, val);
          }
          if (req.method === "HEAD" || !upstream.body) {
            return res.end();
          }
          const { Readable } = await import("node:stream");
          Readable.fromWeb(upstream.body).pipe(res);
        } catch (err) {
          console.error("Local /api/drive-stream error:", err);
          res.statusCode = 502;
          res.end("Drive stream proxy error");
        }
      });

      server.middlewares.use("/api/chat", async (req, res, next) => {
        if (req.url && req.url !== "/" && !req.url.startsWith("/?")) {
          return next();
        }
        try {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const raw = Buffer.concat(chunks).toString("utf8");
          req.body = raw ? JSON.parse(raw) : {};
        } catch {
          req.body = {};
        }

        const wrappedRes = wrapRes(res);

        try {
          const path = await import("node:path");
          const { pathToFileURL } = await import("node:url");
          const chatUrl = `${pathToFileURL(path.resolve(process.cwd(), "api/chat.js")).href}?t=${Date.now()}`;
          const { default: handler } = await new Function("u", "return import(u)")(chatUrl);
          await handler(req, wrappedRes);
        } catch (err) {
          console.error("Local /api/chat error:", err);
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: err?.message || "Local API error" }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  // Build security guard: prevent accidental bundling of secret keys
  if (env.VITE_SUPABASE_ANON_KEY && env.VITE_SUPABASE_ANON_KEY.startsWith("sb_secret_")) {
    throw new Error(
      "SECURITY ALERT: VITE_SUPABASE_ANON_KEY is set to a secret key (sb_secret_...). " +
      "Secret keys must NEVER be exposed to browser bundles! Use sb_publishable_... instead."
    );
  }

  return {
    plugins: [react(), localApiChatPlugin(env)],
    server: {
      host: "localhost",
      port: 5173,
      strictPort: true,
      hmr: {
        protocol: "ws",
        host: "localhost",
        port: 5173,
      },
    },
  };
});
