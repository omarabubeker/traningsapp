import { describe, expect, it } from "vitest";
import { fastTimes, RAMADAN_TABLE, ramadanActive, ramadanPeriod, ramadanPhase } from "./ramadan";

const DAY = 864e5;
const hijri = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
const parts = (iso: string) => Object.fromEntries(hijri.formatToParts(new Date(iso + "T12:00:00Z")).map((p) => [p.type, p.value]));
const shift = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * DAY).toISOString().slice(0, 10);
const hhmm = (d: Date) => new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm" }).format(d);

describe("Ramadan-tabellen", () => {
  it("stämmer med Umm al-Qura-kalendern i Intl", () => {
    for (const [year, start, end] of RAMADAN_TABLE) {
      expect(parts(start)).toMatchObject({ month: "9", day: "1", year: String(year) });
      expect(parts(shift(start, -1)).month).toBe("8");
      expect(parts(end).month).toBe("9");
      expect(parts(shift(end, 1))).toMatchObject({ month: "10", day: "1" });
    }
  });
});

describe("ramadanPeriod och ramadanPhase", () => {
  it("hittar nästa Ramadan och räknar dagar", () => {
    expect(ramadanPeriod("2026-12-05")).toEqual({ year: 1448, start: "2027-02-08", end: "2027-03-08", days: 29 });
    expect(ramadanPhase("2026-12-05").kind).toBe("none");
    expect(ramadanPhase("2027-01-25")).toMatchObject({ kind: "before", daysLeft: 14 });
    expect(ramadanPhase("2027-02-08")).toMatchObject({ kind: "during", day: 1 });
    expect(ramadanPhase("2027-03-08")).toMatchObject({ kind: "during", day: 29 });
    expect(ramadanPhase("2027-03-09")).toMatchObject({ kind: "none", period: { year: 1449 } });
  });

  it("flyttar start och slut med offset", () => {
    expect(ramadanPhase("2027-02-08", 1)).toMatchObject({ kind: "before", daysLeft: 1 });
    expect(ramadanPhase("2027-02-07", -1)).toMatchObject({ kind: "during", day: 1 });
    expect(ramadanPhase("2027-03-09", 1)).toMatchObject({ kind: "during", day: 29 });
  });
});

describe("ramadanActive", () => {
  it("gäller bara det år läget slogs på för", () => {
    expect(ramadanActive("2027-02-10", { ramadan_year: 1448 })).toMatchObject({ kind: "during", day: 3 });
    expect(ramadanActive("2027-02-01", { ramadan_year: 1448 })).toMatchObject({ kind: "before" });
    expect(ramadanActive("2027-02-10", { ramadan_year: 1447 })).toBeNull();
    expect(ramadanActive("2028-01-30", { ramadan_year: 1448 })).toBeNull();
    expect(ramadanActive("2027-02-10", { ramadan_year: null })).toBeNull();
  });
});

describe("fastTimes", () => {
  it("ger rimliga tider i Stockholm i februari", () => {
    const t = fastTimes("2027-02-08", 59.33, 18.07)!;
    expect(hhmm(t.dawn) > "05:00" && hhmm(t.dawn) < "06:30").toBe(true);
    expect(hhmm(t.sunset) > "16:15" && hhmm(t.sunset) < "16:45").toBe(true);
  });

  it("ger tider även långt norrut och mitt i sommaren", () => {
    expect(fastTimes("2027-02-08", 67.86, 20.23)).not.toBeNull(); // Kiruna
    const summer = fastTimes("2044-07-26", 59.33, 18.07)!; // Stockholm, ljusa nätter
    expect(summer.dawn.getTime()).toBeLessThan(summer.sunset.getTime());
  });
});
