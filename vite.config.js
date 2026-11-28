import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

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
    plugins: [react()],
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
