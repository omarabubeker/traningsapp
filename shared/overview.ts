// Data för Översikten i native-appen. Allt hämtas direkt från Supabase med användarens
// inloggning (RLS), och det som visas räknas ut här så att appen bara behöver rita.
// Texter byggs i appen (språkfilerna); här finns bara siffror, nycklar och datum.
import type { SupabaseClient } from "@supabase/supabase-js";
import { isoDay, weekRange } from "./dates";
import { applyOverride, isRun } from "./running";
import { daysTo, raceBadge } from "./goalDef";
import { loadPlans, type PlanItemWithStatus } from "./planData";
import { loadGoals, type Goals } from "./goalsData";
import { matchWatchToGym } from "./watchMerge";
import type { Activity } from "./types";

export type WeekGymSession = {
  id: string;
  started_at: string;
  ended_at: string | null;
  day: string;
  sets: number;
  exercises: number;
  avgHr: number | null;
};

export type WeekEntry = { at: string; activity: (Activity & { day: string }) | null; gym: WeekGymSession | null };

/** Något att fira, en gång per nyckel. Texten byggs i appen utifrån `kind`. */
export type Celebration =
  | { key: string; kind: "milestone"; label: string; badge: string; done: number; total: number; goal: string | null }
  | { key: string; kind: "race"; title: string; timeS: number | null; targetS: number | null; badge?: string }
  | { key: string; kind: "record"; label: string; value: string; previous: string | null }
  | { key: string; kind: "rings" };

type GymRow = {
  id: string;
  started_at: string;
  ended_at: string | null;
  gym_sets: { is_warmup: boolean; exercise_id: string }[];
};

const ACTIVITY_COLUMNS = "id, sport_type, name, start_time, distance_m, distance_override_m, moving_time_s, elapsed_time_s, avg_hr, calories, avg_pace_s_per_km, indoor, source";

export async function loadOverview(supabase: SupabaseClient, userId: string, now: Date = new Date()) {
  const { days, today, from, to } = weekRange(now);
  const [{ data: gymData }, { data: actData }, { plans }, goals, { data: prof }] = await Promise.all([
    supabase.from("gym_sessions").select("id, started_at, ended_at, gym_sets(is_warmup, exercise_id)").gte("started_at", from).lt("started_at", to).order("started_at"),
    supabase.from("activities").select(ACTIVITY_COLUMNS).is("deleted_at", null).gte("start_time", from).lt("start_time", to).order("start_time"),
    loadPlans(supabase),
    loadGoals(supabase),
    supabase.from("profile").select("display_name").eq("user_id", userId).maybeSingle(),
  ]);
  return buildOverview({
    days,
    today,
    gym: (gymData ?? []) as GymRow[],
    activities: (actData ?? []) as Activity[],
    plans,
    goals,
    name: (prof as { display_name: string | null } | null)?.display_name?.trim() || null,
  });
}

/** Ren uträkning (testbar) av allt Översikten visar. */
export function buildOverview(input: {
  days: string[];
  today: string;
  gym: GymRow[];
  activities: Activity[];
  plans: { items: PlanItemWithStatus[] }[];
  goals: Goals;
  name: string | null;
}) {
  const { days, today, goals } = input;
  const activities = input.activities
    .map(applyOverride)
    .map((a) => ({ ...a, day: isoDay(new Date(a.start_time)) }))
    .filter((a) => days.includes(a.day));
  const sessions = input.gym
    .map((s) => ({ ...s, day: isoDay(new Date(s.started_at)) }))
    .filter((s) => days.includes(s.day));

  // Styrkepass från klockan som hör till ett loggat gympass visas inte separat.
  const watchToGym = matchWatchToGym(activities, sessions);
  const gymSessions: WeekGymSession[] = sessions.map((s) => {
    const work = s.gym_sets.filter((x) => !x.is_warmup);
    const watch = activities.find((a) => watchToGym.get(a.id) === s.id);
    return {
      id: s.id,
      started_at: s.started_at,
      ended_at: s.ended_at,
      day: s.day,
      sets: s.gym_sets.length,
      exercises: new Set(work.map((x) => x.exercise_id)).size,
      avgHr: watch?.avg_hr ?? null,
    };
  });
  const week: WeekEntry[] = [
    ...activities.filter((a) => !watchToGym.has(a.id)).map((a) => ({ at: a.start_time, activity: a, gym: null })),
    ...gymSessions.map((g) => ({ at: g.started_at, activity: null, gym: g })),
  ].sort((x, y) => Date.parse(x.at) - Date.parse(y.at));

  const allItems = input.plans.flatMap((p) => p.items);
  const todayItems = allItems.filter((i) => i.date === today);
  const nextItem = allItems.find((i) => i.date > today && i.kind !== "rest") ?? null;
  // "Pass 3 av 5": dagens pass bland veckans planerade (vila räknas inte).
  const weekWork = allItems.filter((i) => i.kind !== "rest" && days.includes(i.date));
  const order: Record<string, { n: number; of: number }> = Object.fromEntries(weekWork.map((i, n) => [i.id, { n: n + 1, of: weekWork.length }]));

  const kmPerDay = days.map((d) => activities.filter((a) => a.day === d && isRun(a.sport_type)).reduce((t, a) => t + (a.distance_m ?? 0) / 1000, 0));
  const runKm = kmPerDay.reduce((s, x) => s + x, 0);

  const goal = goals.goal;
  const doneMs = goals.milestones.filter((m) => m.day).length;
  const nextMs = goals.milestones.find((m) => !m.day) ?? null;
  const fresh = goals.records.filter((r) => r.isNew).slice(0, 3);

  // Händelser att fira: nya milstolpar, avklarade mål, nya rekord och stängda ringar (senaste veckan).
  const weekAgo = new Date(Date.parse(today + "T12:00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  const r = goals.rings;
  const ringsClosed = !!r && r.km.target > 0 && r.km.done >= r.km.target && r.gym.done >= r.gym.target && r.plan.total > 0 && r.plan.done >= r.plan.total;
  const celebrations: Celebration[] = [
    ...goals.milestones
      // bara sådant som nåtts efter att målet sattes (annars firas gamla pass när man byter mål)
      .filter((m) => m.day && m.day >= weekAgo && (!goal?.created_at || m.day >= goal.created_at.slice(0, 10)))
      .map((m) => ({ key: `milstolpe:${m.key}`, kind: "milestone" as const, label: m.label, badge: m.badge, done: doneMs, total: goals.milestones.length, goal: goal?.title ?? null })),
    ...goals.history
      .filter((h) => h.completed_at && h.completed_at >= weekAgo)
      .map((h) => ({ key: `mal:${h.id}`, kind: "race" as const, title: h.title, timeS: h.result_time_s ?? null, targetS: h.target_time_s ?? null, badge: h.distance_km ? raceBadge(h.distance_km) : undefined })),
    ...fresh.map((rec) => ({ key: `rekord:${rec.key}:${rec.day}`, kind: "record" as const, label: rec.label, value: rec.value, previous: rec.previous })),
    ...(ringsClosed ? [{ key: `ringar:${days[0]}`, kind: "rings" as const }] : []),
  ];

  return {
    today,
    days,
    name: input.name,
    goal: goal ? { title: goal.title, daysLeft: daysTo(goal, today) } : null,
    primaryGoal: goal,
    hasGoalHistory: goals.history.length > 0,
    activeGym: gymSessions.find((s) => !s.ended_at) ?? null,
    hasPlan: input.plans.length > 0,
    todayItems,
    nextItem,
    order,
    rings: goals.rings,
    streak: goals.streak,
    runKm: Math.round(runKm * 10) / 10,
    kmPerDay,
    gymCount: gymSessions.length,
    milestones: { done: doneMs, total: goals.milestones.length, next: nextMs?.label ?? null },
    records: fresh.map((x) => ({ key: x.key, label: x.label, value: x.value })),
    week,
    celebrations,
  };
}

export type Overview = ReturnType<typeof buildOverview>;
