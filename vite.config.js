import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

function localApiChatPlugin(env) {
  return {
    name: "local-api-chat",
    configureServer(server) {
      if (env.RAGAI_API_URL) process.env.RAGAI_API_URL = env.RAGAI_API_URL;
      if (env.RAGAI_API_KEY) process.env.RAGAI_API_KEY = env.RAGAI_API_KEY;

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

        const wrappedRes = {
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
        };

        try {
          const { default: handler } = await import("./api/chat.js");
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
