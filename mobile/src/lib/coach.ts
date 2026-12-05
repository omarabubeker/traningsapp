import { fetch as expoFetch } from "expo/fetch";
import { supabase } from "./supabase";
import { api } from "./api";

/** Snabbsvar (nycklar under coach.quick). */
export const QUICK = ["tired", "good", "pain", "today", "noTime"] as const;

const API_URL = process.env.EXPO_PUBLIC_API_URL!;

export type CoachStatus = { configured: boolean; quota: "ok" | "low" | "out"; resetsOn: string };

/** Om coachen är kopplad och hur mycket som finns kvar av månaden (aldrig belopp). */
export async function coachStatus(): Promise<CoachStatus> {
  const res = await api("/api/coach/status");
  if (!res.ok) throw new Error(`status ${res.status}`);
  return (await res.json()) as CoachStatus;
}

/**
 * Skickar ett meddelande och tar emot svaret bit för bit (`onText` får hela texten hittills).
 * expo/fetch används eftersom React Natives egen fetch inte kan läsa en ström.
 */
export async function sendToCoach(message: string, newConversation: boolean, onText: (text: string) => void) {
  const { data } = await supabase.auth.getSession();
  const res = await expoFetch(`${API_URL}/api/coach/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify({ message, newConversation }),
  });
  if (!res.ok || !res.body) throw new Error(`chat ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let acc = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    acc += decoder.decode(value, { stream: true });
    onText(acc);
  }
  return acc;
}

/** Veckoavstämningen: coachen går igenom veckan och skapar nästa plan (tar upp till en minut). */
export async function runWeekly() {
  const res = await api("/api/coach/weekly", { method: "POST", body: "{}" });
  if (!res.ok) throw new Error(`weekly ${res.status}`);
}
