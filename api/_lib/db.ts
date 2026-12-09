import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./http.ts";

let client: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the service role key. That key bypasses row rules, so every
 * query made with it MUST filter by the verified user id. The table also has row level security
 * enabled with no policies, so the public anon key can never read it.
 */
export function db(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(503, "database is not configured");
  client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
