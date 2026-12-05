import { describe, expect, it } from "vitest";
import { buildOverview } from "./overview";
import type { Goals } from "./goalsData";
import type { PlanItemWithStatus } from "./planData";
import type { Activity } from "./types";

const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
const today = "2026-12-05";

const goals = (over: Partial<Goals> = {}): Goals =>
  ({
    today,
    rings: { km: { done: 10, target: 10 }, gym: { done: 1, target: 1 }, plan: { done: 3, total: 3 } },
    weekKm: 10,
    streak: { current: 2, best: 4 },
    weeks: [],
    records: [],
    goal: null,
    subGoals: [],
    history: [],
    milestones: [],
    ...over,
  }) as Goals;

const run = (id: string, start: string, km: number): Activity =>
  ({ id, sport_type: "Run", start_time: start, distance_m: km * 1000, distance_override_m: null, moving_time_s: km * 330, avg_pace_s_per_km: 330, indoor: false, source: "apple_health" }) as unknown as Activity;

const item = (id: string, date: string, kind: PlanItemWithStatus["kind"], status = "planned"): PlanItemWithStatus =>
  ({ id, date, kind, title: id, sort: 0, target: null, status }) as unknown as PlanItemWithStatus;

describe("buildOverview", () => {
  const base = {
    days,
    today,
    gym: [{ id: "g1", started_at: "2026-12-02T17:00:00Z", ended_at: "2026-12-02T18:00:00Z", gym_sets: [{ is_warmup: false, exercise_id: "a" }, { is_warmup: true, exercise_id: "a" }, { is_warmup: false, exercise_id: "b" }] }],
    activities: [run("r1", "2026-12-01T06:00:00Z", 5), run("r2", "2026-12-05T08:00:00Z", 5.04), run("old", "2026-11-20T08:00:00Z", 10)],
    plans: [{ items: [item("mon", "2026-11-30", "rest"), item("tue", "2026-12-01", "run", "done"), item("sat", "2026-12-05", "run"), item("sun", "2026-12-06", "gym")] }],
    goals: goals(),
    name: "Omar",
  };

  it("räknar veckans km per dag och bara veckans pass", () => {
    const o = buildOverview(base);
    expect(o.kmPerDay[1]).toBe(5);
    expect(o.kmPerDay[5]).toBeCloseTo(5.04);
    expect(o.runKm).toBe(10);
    expect(o.week.map((w) => w.activity?.id ?? w.gym?.id)).toEqual(["r1", "g1", "r2"]);
  });

  it("räknar gympassets set och övningar (utan uppvärmning)", () => {
    const g = buildOverview(base).week.find((w) => w.gym)!.gym!;
    expect(g).toMatchObject({ sets: 3, exercises: 2, avgHr: null });
  });

  it("dagens pass, nästa pass och ordningen i veckan (vila räknas inte)", () => {
    const o = buildOverview(base);
    expect(o.todayItems.map((i) => i.id)).toEqual(["sat"]);
    expect(o.nextItem?.id).toBe("sun");
    expect(o.order.sat).toEqual({ n: 2, of: 3 });
    expect(o.order.mon).toBeUndefined();
  });

  it("firar stängda ringar en gång per vecka", () => {
    expect(buildOverview(base).celebrations).toEqual([{ key: "ringar:2026-11-30", kind: "rings" }]);
    const open = goals({ rings: { km: { done: 4, target: 10 }, gym: { done: 1, target: 1 }, plan: { done: 1, total: 3 } } });
    expect(buildOverview({ ...base, goals: open }).celebrations).toEqual([]);
  });

  it("visar pågående gympass", () => {
    const gym = [{ ...base.gym[0], ended_at: null }];
    expect(buildOverview({ ...base, gym }).activeGym?.id).toBe("g1");
  });
});
