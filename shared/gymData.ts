// Gymdata som både webben och appen använder: översikt av övningar, "förra gången" och
// utvecklingen per övning. Hämtning sker med användarens inloggning (RLS).
import type { SupabaseClient } from "@supabase/supabase-js";
import { bestSet, e1rm } from "./gym";
import type { GymSet } from "./types";

const DAY = 864e5;

export type ExerciseRow = {
  id: string;
  name: string;
  is_bodyweight: boolean;
  gym_sets: { reps: number; weight_kg: number; is_warmup: boolean; created_at: string }[];
};

/**
 * Övningar med bästa set per träningsdag (uppskattat 1RM, eller reps för kroppsvikt),
 * senaste setet, ändring mot för en månad sedan och de senaste punkterna för en trendkurva.
 */
export function exerciseProgress(rows: ExerciseRow[], todayIso: string) {
  const now = Date.parse(todayIso + "T12:00:00Z");
  return rows
    .map((e) => ({ ...e, gym_sets: (e.gym_sets ?? []).filter((x) => !x.is_warmup) }))
    .filter((e) => e.gym_sets.length)
    .map((e) => {
      const byDay = new Map<string, typeof e.gym_sets>();
      for (const x of e.gym_sets) byDay.set(x.created_at.slice(0, 10), [...(byDay.get(x.created_at.slice(0, 10)) ?? []), x]);
      const days = [...byDay.keys()].sort();
      const bw = e.is_bodyweight && e.gym_sets.every((x) => Number(x.weight_kg) === 0);
      const score = (x: { reps: number; weight_kg: number }) => (bw ? x.reps : e1rm(Number(x.weight_kg), x.reps));
      const points = days.map((d) => {
        const b = bestSet(byDay.get(d)!, e.is_bodyweight)!;
        return { day: d, best: b, score: score(b) };
      });
      const last = points.at(-1)!;
      const monthAgo = [...points].reverse().find((p) => Date.parse(p.day) <= now - 28 * DAY);
      const change = monthAgo ? last.score - monthAgo.score : null;
      return { id: e.id, name: e.name, bw, last, points: points.slice(-8), change, sessions: points.length };
    })
    .sort((a, b) => b.last.day.localeCompare(a.last.day));
}

export type ExerciseProgress = ReturnType<typeof exerciseProgress>[number];

/** Hela dagar sedan en dag (för "idag", "igår", "3 dagar sedan" …). */
export const daysAgo = (day: string, todayIso: string) => Math.round((Date.parse(todayIso + "T12:00:00Z") - Date.parse(day + "T12:00:00Z")) / DAY);

export type Prev = { date: string; sets: GymSet[] };

/** Seten från senaste tidigare pass med samma övning. */
export async function fetchPrev(supabase: SupabaseClient, exId: string, sessionId: string): Promise<Prev | null> {
  const { data, error } = await supabase
    .from("gym_sets")
    .select("*, gym_sessions!inner(started_at)")
    .eq("exercise_id", exId)
    .neq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) return null;
  const rows = (data ?? []) as (GymSet & { gym_sessions: { started_at: string } })[];
  if (!rows.length) return null;
  const last = rows[0].session_id;
  const sets = rows
    .filter((r) => r.session_id === last)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map(({ gym_sessions, ...set }) => (void gym_sessions, set as GymSet));
  return { date: rows[0].gym_sessions.started_at, sets };
}

export type HistoryRow = { id: string; reps: number; weight_kg: number; is_warmup: boolean; session_id: string; gym_sessions: { started_at: string } };

/** En övnings alla pass (äldst först) och bästa värde per pass: 1RM om vikt används, annars reps. */
export function exerciseHistory(rows: HistoryRow[], isBodyweight: boolean) {
  const bySession = new Map<string, { date: string; sets: HistoryRow[] }>();
  for (const s of rows) {
    const g = bySession.get(s.session_id) ?? { date: s.gym_sessions.started_at, sets: [] };
    g.sets.push(s);
    bySession.set(s.session_id, g);
  }
  const sessions = [...bySession.values()].sort((a, b) => a.date.localeCompare(b.date));
  const usesWeight = sessions.some((s) => s.sets.some((x) => Number(x.weight_kg) > 0));
  const points = sessions.flatMap((s) => {
    const b = bestSet(s.sets, isBodyweight);
    if (!b) return [];
    const value = usesWeight ? e1rm(Number(b.weight_kg), b.reps) : b.reps;
    return [{ date: s.date, value: Math.round(value * 10) / 10, best: b }];
  });
  const best = points.reduce<(typeof points)[number] | null>((m, p) => (!m || p.value > m.value ? p : m), null);
  return { sessions, usesWeight, points, best };
}
