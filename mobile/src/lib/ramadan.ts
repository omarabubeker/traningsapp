import { isoDay } from "@shared/dates";
import { ramadanPhase } from "@shared/ramadan";
import type { Profile } from "@shared/types";
import { supabase } from "./supabase";

/** Klockan för Ramadan-läget. Samlad här så att ett datum kan simuleras i simulatorn vid test. */
export const ramadanNow = () => Date.now();

export type RamadanProfile = Pick<Profile, "ramadan_year" | "ramadan_offset" | "ramadan_asked" | "weather_place" | "weather_lat" | "weather_lon">;

/** Profilens Ramadan-fält och dagens läge (före, under eller utanför Ramadan). */
export async function loadRamadan() {
  const { data, error } = await supabase.from("profile").select("ramadan_year, ramadan_offset, ramadan_asked, weather_place, weather_lat, weather_lon").maybeSingle();
  if (error) throw error;
  const profile = (data ?? {}) as RamadanProfile;
  const today = isoDay(new Date(ramadanNow()));
  return { profile, today, phase: ramadanPhase(today, profile.ramadan_offset ?? 0) };
}

export async function saveRamadan(userId: string, patch: Partial<Pick<Profile, "ramadan_year" | "ramadan_offset" | "ramadan_asked">>) {
  const { error } = await supabase.from("profile").upsert({ user_id: userId, ...patch }, { onConflict: "user_id" });
  if (error) throw error;
}
