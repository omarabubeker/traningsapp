// Ett träningspass från Apple Hälsa → en rad i tabellen `activities`.
// Används både av webbens import (export.zip) och av appen (HealthKit direkt), så att
// samma pass får samma id och siffror oavsett väg in.
import { computeSplits, elevationGain, simplifyRoute, withDistance, type TrackPoint } from "./running";

export type HealthActivityRow = {
  source: "apple_health";
  external_id: string;
  sport_type: string;
  name: string | null;
  start_time: string;
  distance_m: number | null;
  moving_time_s: number | null;
  elapsed_time_s: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  elevation_gain_m: number | null;
  avg_pace_s_per_km: number | null;
  calories: number | null;
  indoor: boolean;
  splits: ReturnType<typeof computeSplits> | null;
  route: [number, number][] | null;
  details_fetched: boolean;
};

/** Apples passtyper (utan prefixet HKWorkoutActivityType) → appens sporttyper. */
export const HEALTH_TYPE_MAP: Record<string, string> = {
  Running: "Run",
  Walking: "Walk",
  Hiking: "Hike",
  Cycling: "Ride",
  TraditionalStrengthTraining: "Strength",
  FunctionalStrengthTraining: "Strength",
  HighIntensityIntervalTraining: "HIIT",
  Swimming: "Swim",
  CrossTraining: "CrossTraining",
  Yoga: "Yoga",
  Kickboxing: "Kickboxing",
};

/** Sporter där en GPS-rutt är intressant att hämta. */
export const ROUTE_SPORTS = new Set(["Run", "Walk", "Hike", "Ride"]);

export const sportFromHealth = (rawType: string) => HEALTH_TYPE_MAP[rawType] ?? (rawType || "Other");

/**
 * Passets id: starttiden på hela sekunder (som i Apples export). HealthKit ger ibland
 * bråkdelar av sekunder – de kapas så att ett pass som först importerats från filen inte
 * dubbleras när appen läser det direkt.
 */
export const healthExternalId = (start: Date | string) => new Date(Math.floor(new Date(start).getTime() / 1000) * 1000).toISOString();

/** Längd i meter från ett värde och Apples enhet (m, km, mi …). */
export function toMeters(v: number | string | null | undefined, unit: string | null | undefined) {
  const n = Number(v);
  if (v === null || v === undefined || v === "" || !isFinite(n)) return null;
  if (unit === "km") return n * 1000;
  if (unit === "mi") return n * 1609.344;
  if (unit === "m") return n;
  if (unit === "cm") return n / 100;
  if (unit === "yd") return n * 0.9144;
  return null;
}

export type HealthWorkoutInput = {
  /** Apples typ utan prefix, t.ex. "Running". */
  rawType: string;
  start: Date | string;
  end: Date | string | null;
  durationS: number | null;
  distanceM: number | null;
  kcal: number | null;
  avgHr: number | null;
  maxHr: number | null;
  elevationM: number | null;
  indoor: boolean;
  /** GPS-punkter (tid i sekunder från första punkten). Tom om rutt saknas. */
  track: TrackPoint[];
};

export function buildHealthActivity(w: HealthWorkoutInput): HealthActivityRow {
  const sport = sportFromHealth(w.rawType);
  const start = healthExternalId(w.start);
  const duration = w.durationS !== null && isFinite(w.durationS) ? Math.round(w.durationS) : null;
  let elevation = w.elevationM;
  let splits: HealthActivityRow["splits"] = null;
  let route: HealthActivityRow["route"] = null;
  if (w.track.length > 1) {
    const track = withDistance(w.track);
    if (sport === "Run") splits = computeSplits(track);
    route = simplifyRoute(track);
    elevation ??= elevationGain(track);
  }
  const distance = w.distanceM;
  return {
    source: "apple_health",
    external_id: start,
    sport_type: sport,
    name: null,
    start_time: start,
    distance_m: distance !== null ? Math.round(distance * 10) / 10 : null,
    moving_time_s: duration,
    elapsed_time_s: w.end ? Math.round((Date.parse(new Date(w.end).toISOString()) - Date.parse(start)) / 1000) : duration,
    avg_hr: w.avgHr ? Math.round(w.avgHr) : null,
    max_hr: w.maxHr ? Math.round(w.maxHr) : null,
    elevation_gain_m: elevation !== null ? Math.round(elevation) : null,
    avg_pace_s_per_km: sport === "Run" && distance && duration ? Math.round((duration / distance) * 1000 * 10) / 10 : null,
    calories: w.kcal && isFinite(w.kcal) && w.kcal > 0 ? Math.round(w.kcal) : null,
    indoor: w.indoor,
    splits,
    route,
    details_fetched: true,
  };
}

/** Pass som redan finns från en annan källa (t.ex. intervals.icu) inom två minuter hoppas över. */
export const DUPLICATE_WINDOW_MS = 120_000;
export const isDuplicateStart = (start: string, others: number[]) => others.some((s) => Math.abs(s - Date.parse(start)) < DUPLICATE_WINDOW_MS);
