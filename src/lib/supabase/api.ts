import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { supabaseServer } from "./server";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";
import { bearer } from "./bearer";

export type ApiUser = { supabase: SupabaseClient; user: { id: string; email: string } };

/**
 * Inloggad användare för API-rutter. Webben skickar sessionen i kakor, native-appen
 * skickar Supabase-JWT:n i `Authorization: Bearer <token>`. JWT:n verifieras med
 * getClaims, och klienten skickar samma token vidare så att RLS gäller som vanligt.
 * Returnerar null om ingen giltig inloggning finns.
 */
export async function apiUser(): Promise<ApiUser | null> {
  const token = bearer((await headers()).get("authorization"));
  if (token) {
    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data } = await supabase.auth.getClaims(token);
    return toUser(supabase, data?.claims);
  }
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getClaims();
  return toUser(supabase, data?.claims);
}

function toUser(supabase: SupabaseClient, claims?: { sub?: string; email?: unknown } | null): ApiUser | null {
  if (!claims?.sub) return null;
  return { supabase, user: { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" } };
}
