import { describe, expect, it } from "vitest";
import { daysAgo, exerciseHistory, exerciseProgress, type ExerciseRow, type HistoryRow } from "./gymData";

const set = (day: string, weight_kg: number, reps: number, is_warmup = false) => ({ reps, weight_kg, is_warmup, created_at: `${day}T10:00:00Z` });

describe("exerciseProgress", () => {
  it("räknar bästa set per dag, ändring mot en månad sedan och sorterar på senaste dag", () => {
    const rows: ExerciseRow[] = [
      { id: "a", name: "Knäböj", is_bodyweight: false, gym_sets: [set("2026-10-01", 80, 5), set("2026-10-01", 40, 10, true), set("2026-12-01", 90, 5)] },
      { id: "b", name: "Chins", is_bodyweight: true, gym_sets: [set("2026-12-04", 0, 8), set("2026-12-04", 0, 10)] },
      { id: "c", name: "Bara uppvärmning", is_bodyweight: false, gym_sets: [set("2026-12-04", 20, 10, true)] },
    ];
    const out = exerciseProgress(rows, "2026-12-05");
    expect(out.map((e) => e.id)).toEqual(["b", "a"]);
    expect(out[0]).toMatchObject({ bw: true, change: null, sessions: 1 });
    expect(out[0].last.best.reps).toBe(10);
    expect(out[1].last.best.weight_kg).toBe(90);
    expect(out[1].change).toBeCloseTo(90 * (1 + 5 / 30) - 80 * (1 + 5 / 30));
  });
});

describe("exerciseHistory", () => {
  it("grupperar per pass och väljer 1RM när vikt används", () => {
    const row = (id: string, session: string, date: string, weight_kg: number, reps: number): HistoryRow => ({ id, reps, weight_kg, is_warmup: false, session_id: session, gym_sessions: { started_at: date } });
    const h = exerciseHistory([row("1", "s2", "2026-12-03T10:00:00Z", 100, 1), row("2", "s1", "2026-12-01T10:00:00Z", 60, 10), row("3", "s1", "2026-12-01T10:00:00Z", 70, 3)], false);
    expect(h.usesWeight).toBe(true);
    expect(h.sessions.map((s) => s.date)).toEqual(["2026-12-01T10:00:00Z", "2026-12-03T10:00:00Z"]);
    expect(h.points.map((p) => p.value)).toEqual([80, 100]);
    expect(h.best?.value).toBe(100);
  });
});

it("daysAgo", () => {
  expect(daysAgo("2026-12-05", "2026-12-05")).toBe(0);
  expect(daysAgo("2026-12-04", "2026-12-05")).toBe(1);
});
