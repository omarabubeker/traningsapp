import { describe, expect, it } from "vitest";
import { buildHealthActivity, healthExternalId, isDuplicateStart, toMeters } from "./healthWorkout";

const base = { end: null, durationS: null, distanceM: null, kcal: null, avgHr: null, maxHr: null, elevationM: null, indoor: false, track: [] };

describe("healthWorkout", () => {
  it("kapar bråkdelar av sekunder i id:t (samma som exportfilen)", () => {
    expect(healthExternalId(new Date("2026-11-05T18:16:37.684Z"))).toBe("2026-11-05T18:16:37.000Z");
  });

  it("räknar tempo för löppass och avrundar", () => {
    const row = buildHealthActivity({ ...base, rawType: "Running", start: "2026-11-05T18:16:37.5Z", end: "2026-11-05T18:46:40Z", durationS: 1800.4, distanceM: 5012.34, kcal: 351.6, avgHr: 151.4, maxHr: 170.6 });
    expect(row).toMatchObject({
      sport_type: "Run",
      external_id: "2026-11-05T18:16:37.000Z",
      distance_m: 5012.3,
      moving_time_s: 1800,
      elapsed_time_s: 1803,
      avg_hr: 151,
      max_hr: 171,
      calories: 352,
      avg_pace_s_per_km: 359.1,
    });
  });

  it("okända typer behålls, tempo bara för löpning", () => {
    const row = buildHealthActivity({ ...base, rawType: "Rowing", start: "2026-11-05T18:00:00Z", durationS: 600, distanceM: 2000 });
    expect(row.sport_type).toBe("Rowing");
    expect(row.avg_pace_s_per_km).toBeNull();
  });

  it("enheter och dubbletter", () => {
    expect(toMeters(5, "km")).toBe(5000);
    expect(toMeters("1", "mi")).toBeCloseTo(1609.344);
    expect(toMeters(null, "m")).toBeNull();
    expect(isDuplicateStart("2026-11-05T18:00:00Z", [Date.parse("2026-11-05T18:01:30Z")])).toBe(true);
    expect(isDuplicateStart("2026-11-05T18:00:00Z", [Date.parse("2026-11-05T18:03:00Z")])).toBe(false);
  });
});
