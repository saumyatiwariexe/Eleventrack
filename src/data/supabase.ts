import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const rawKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  ""
).trim();

function validHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const supabaseConfigError =
  rawUrl && !validHttpUrl(rawUrl)
    ? "VITE_SUPABASE_URL must be a valid https:// or http:// URL."
    : "";

export const supabase: SupabaseClient | null =
  rawUrl && rawKey && !supabaseConfigError
    ? createClient(rawUrl, rawKey)
    : null;
