import { supabase } from "./supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL!;

/**
 * Anrop till servern (Next.js på Vercel). Skickar inloggningen som Bearer-token,
 * som servern läser med apiUser() i src/lib/supabase/api.ts.
 */
export async function api(path: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(`${API_URL}${path}`, { ...init, headers });
}
