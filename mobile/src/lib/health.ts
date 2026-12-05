// Läser träningspass direkt från Apple Hälsa (HealthKit) och sparar dem i Supabase.
// Bara läsning: appen skriver aldrig något till Hälsa. Finns inte på Android (Health Connect kommer senare).
import { Platform } from "react-native";
import {
  WorkoutActivityType,
  WorkoutRouteTypeIdentifier,
  WorkoutTypeIdentifier,
  isHealthDataAvailable,
  queryWorkoutSamples,
  requestAuthorization,
} from "@kingstinct/react-native-healthkit";
import { buildHealthActivity, healthExternalId, isDuplicateStart, ROUTE_SPORTS, sportFromHealth, toMeters, type HealthActivityRow } from "@shared/healthWorkout";
import type { TrackPoint } from "@shared/running";
import { supabase } from "./supabase";

type WorkoutProxy = Awaited<ReturnType<typeof queryWorkoutSamples>>[number];

const PROVIDER = "apple_health";
const FIRST_SYNC_DAYS = 120;
const OVERLAP_DAYS = 3; // läs om några dagar bakåt (pass som synkats till telefonen sent)
const DAY = 864e5;

export const healthAvailable = () => Platform.OS === "ios" && isHealthDataAvailable();

const READ = [
  WorkoutTypeIdentifier,
  WorkoutRouteTypeIdentifier,
  "HKQuantityTypeIdentifierHeartRate",
  "HKQuantityTypeIdentifierActiveEnergyBurned",
  "HKQuantityTypeIdentifierDistanceWalkingRunning",
  "HKQuantityTypeIdentifierDistanceCycling",
  "HKQuantityTypeIdentifierDistanceSwimming",
] as const;

/**
 * Ber om läsbehörighet (iOS visar rutan bara första gången). Svaret säger inte om användaren
 * sa ja – Apple döljer det av integritetsskäl – utan bara att frågan kunde ställas.
 */
export async function requestHealthAccess() {
  if (!healthAvailable()) return false;
  return requestAuthorization({ toRead: READ });
}

/** Apples typ som namn ("Running"), som i exportfilen. */
const rawTypeName = (t: WorkoutActivityType) => {
  const name = WorkoutActivityType[t] ?? "Other";
  return name.charAt(0).toUpperCase() + name.slice(1);
};

async function toRow(w: WorkoutProxy): Promise<HealthActivityRow> {
  const rawType = rawTypeName(w.workoutActivityType);
  const sport = sportFromHealth(rawType);
  const [hr, routes] = await Promise.all([
    w.getStatistic("HKQuantityTypeIdentifierHeartRate", "count/min").catch(() => undefined),
    ROUTE_SPORTS.has(sport) ? w.getWorkoutRoutes().catch(() => []) : Promise.resolve([]),
  ]);
  const locations = routes.flatMap((r) => r.locations);
  const t0 = locations[0] ? new Date(locations[0].date).getTime() : 0;
  const track: TrackPoint[] = locations.map((l) => ({ t: (new Date(l.date).getTime() - t0) / 1000, lat: l.latitude, lng: l.longitude, ele: l.verticalAccuracy >= 0 ? l.altitude : undefined }));
  const meta = (w.metadata ?? {}) as { HKIndoorWorkout?: boolean | number; HKElevationAscended?: { quantity: number; unit: string } };
  return buildHealthActivity({
    rawType,
    start: w.startDate,
    end: w.endDate,
    durationS: w.duration ? (w.duration.unit === "min" ? w.duration.quantity * 60 : w.duration.unit === "hr" ? w.duration.quantity * 3600 : w.duration.quantity) : null,
    distanceM: w.totalDistance ? toMeters(w.totalDistance.quantity, w.totalDistance.unit) : null,
    kcal: w.totalEnergyBurned && w.totalEnergyBurned.unit === "kcal" ? w.totalEnergyBurned.quantity : null,
    avgHr: hr?.averageQuantity?.quantity ?? null,
    maxHr: hr?.maximumQuantity?.quantity ?? null,
    elevationM: meta.HKElevationAscended ? toMeters(meta.HKElevationAscended.quantity, meta.HKElevationAscended.unit) : null,
    indoor: meta.HKIndoorWorkout === true || meta.HKIndoorWorkout === 1,
    track,
  });
}

export type HealthSyncResult = { found: number; saved: number };

/**
 * Hämtar nya pass sedan förra synken och sparar dem. Pass som redan finns (från Hälsa
 * eller från klockan via intervals.icu) hoppas över, så synken kan köras hur ofta som helst.
 */
export async function syncHealth(): Promise<HealthSyncResult> {
  if (!healthAvailable()) return { found: 0, saved: 0 };
  await requestHealthAccess();

  const now = new Date();
  const { data: state } = await supabase.from("sync_state").select("last_sync_at").eq("provider", PROVIDER).maybeSingle();
  const last = (state as { last_sync_at: string | null } | null)?.last_sync_at;
  const from = new Date(last ? Date.parse(last) - OVERLAP_DAYS * DAY : now.getTime() - FIRST_SYNC_DAYS * DAY);

  const workouts = await queryWorkoutSamples({ limit: 0, ascending: true, filter: { date: { startDate: from, endDate: now } } });

  const { data: existing, error } = await supabase
    .from("activities")
    .select("source, external_id, start_time")
    .gte("start_time", new Date(from.getTime() - DAY).toISOString());
  if (error) throw error;
  const rows = (existing ?? []) as { source: string; external_id: string; start_time: string }[];
  // Raderade pass räknas också: de ska inte komma tillbaka.
  const known = new Set(rows.filter((r) => r.source === PROVIDER).map((r) => r.external_id));
  const otherStarts = rows.filter((r) => r.source !== PROVIDER).map((r) => Date.parse(r.start_time));

  const fresh = workouts.filter((w) => {
    const id = healthExternalId(w.startDate);
    const keep = !known.has(id) && !isDuplicateStart(id, otherStarts);
    if (!keep) w.dispose();
    return keep;
  });

  const out: HealthActivityRow[] = [];
  for (const w of fresh) {
    try {
      out.push(await toRow(w));
    } finally {
      w.dispose();
    }
  }
  for (let i = 0; i < out.length; i += 25) {
    const { error: e } = await supabase.from("activities").upsert(out.slice(i, i + 25), { onConflict: "user_id,source,external_id", ignoreDuplicates: true });
    if (e) throw e;
  }
  const result = { found: workouts.length, saved: out.length };
  const userId = (await supabase.auth.getSession()).data.session?.user.id;
  await supabase.from("sync_state").upsert({ user_id: userId, provider: PROVIDER, last_sync_at: now.toISOString(), last_result: { ...result, at: now.toISOString() } });
  return result;
}
