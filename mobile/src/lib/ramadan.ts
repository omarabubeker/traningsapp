import { isoDay } from "@shared/dates";
import { ramadanPeriod, ramadanPhase } from "@shared/ramadan";
import type { Profile } from "@shared/types";
import { supabase } from "./supabase";

/** Klockan för Ramadan-läget. Samlad här så att ett datum kan simuleras i simulatorn vid test. */
export const ramadanNow = () => Date.now();

export type RamadanProfile = Pick<Profile, "ramadan_year" | "ramadan_offset" | "ramadan_asked" | "weather_place" | "weather_lat" | "weather_lon">;

const CACHE = "ramadan-profil";
const yesterday = (iso: string) => new Date(Date.parse(iso + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);

/**
 * Profilens Ramadan-fält och dagens läge (före, under eller utanför Ramadan). Fälten sparas
 * också i telefonen, så att kortet fungerar utan nät: tiderna räknas ändå ut lokalt.
 * eid är sant dagen efter en Ramadan som läget var påslaget för.
 */
export async function loadRamadan() {
  const userId = (await supabase.auth.getSession()).data.session?.user.id ?? "";
  const { data, error } = await supabase.from("profile").select("ramadan_year, ramadan_offset, ramadan_asked, weather_place, weather_lat, weather_lon").maybeSingle();
  let profile: RamadanProfile;
  if (error) {
    const saved = localStorage.getItem(CACHE);
    const cached = saved ? (JSON.parse(saved) as { userId: string; profile: RamadanProfile }) : null;
    if (!cached || cached.userId !== userId) throw error;
    profile = cached.profile;
  } else {
    profile = (data ?? {}) as RamadanProfile;
    localStorage.setItem(CACHE, JSON.stringify({ userId, profile }));
  }
  const offset = profile.ramadan_offset ?? 0;
  const today = isoDay(new Date(ramadanNow()));
  const prev = ramadanPeriod(yesterday(today), offset);
  const eid = !!prev && prev.end === yesterday(today) && profile.ramadan_year === prev.year;
  return { profile, today, phase: ramadanPhase(today, offset), eid };
}

export async function saveRamadan(userId: string, patch: Partial<Pick<Profile, "ramadan_year" | "ramadan_offset" | "ramadan_asked">>) {
  const { error } = await supabase.from("profile").upsert({ user_id: userId, ...patch }, { onConflict: "user_id" });
  if (error) throw error;
}
