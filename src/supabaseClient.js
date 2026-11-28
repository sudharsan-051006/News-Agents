import { createClient } from "@supabase/supabase-js";

const DEFAULT_SUPABASE_URL = "https://atonkzxonfemlctmtdvo.supabase.co";
const DEFAULT_ANON_KEY = "sb_publishable_GjfnraQqolHtQ-tFsJ7fRQ_rEqHw9hC";

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseUrl = rawUrl || DEFAULT_SUPABASE_URL;

// Client-side safety filter: If environment has a secret service_role key or is missing,
// automatically fall back to the safe public publishable key so browser requests never get blocked.
let sanitizedKey = rawKey;
if (!sanitizedKey || sanitizedKey.startsWith("sb_secret_") || sanitizedKey.includes("service_role")) {
  console.warn(
    "⚠️ Warning: A secret or invalid Supabase key was detected in browser environment variables. " +
    "Falling back to the safe public publishable key (sb_publishable_...)."
  );
  sanitizedKey = DEFAULT_ANON_KEY;
}

export const supabaseAnonKey = sanitizedKey;

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
