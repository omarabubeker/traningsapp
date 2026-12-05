import { CalculationMethod, Coordinates, HighLatitudeRule, PolarCircleResolution, PrayerTimes } from "adhan";

/**
 * Ramadan-läget: datum för månaden och dagens tider för gryning (suhur slutar) och
 * solnedgång (iftar). Allt räknas lokalt, utan extern tjänst.
 *
 * Datumen kommer från den islamiska Umm al-Qura-kalendern (Intl, "islamic-umalqura"),
 * utskrivna som tabell eftersom telefonernas Intl inte alltid har den kalendern.
 * ramadan.test.ts kontrollerar tabellen mot Intl. Förläng den innan 2045.
 * Moskéer kan börja en dag före eller efter; användaren kan flytta ±1 dag (offset).
 */
export const RAMADAN_TABLE: readonly (readonly [year: number, start: string, end: string])[] = [
  [1447, "2026-02-18", "2026-03-19"],
  [1448, "2027-02-08", "2027-03-08"],
  [1449, "2028-01-28", "2028-02-25"],
  [1450, "2029-01-16", "2029-02-13"],
  [1451, "2030-01-05", "2030-02-03"],
  [1452, "2030-12-26", "2031-01-23"],
  [1453, "2031-12-16", "2032-01-13"],
  [1454, "2032-12-04", "2033-01-02"],
  [1455, "2033-11-23", "2033-12-22"],
  [1456, "2034-11-12", "2034-12-11"],
  [1457, "2035-11-01", "2035-11-30"],
  [1458, "2036-10-21", "2036-11-18"],
  [1459, "2037-10-10", "2037-11-08"],
  [1460, "2038-09-30", "2038-10-28"],
  [1461, "2039-09-19", "2039-10-18"],
  [1462, "2040-09-08", "2040-10-06"],
  [1463, "2041-08-28", "2041-09-26"],
  [1464, "2042-08-17", "2042-09-15"],
  [1465, "2043-08-06", "2043-09-04"],
  [1466, "2044-07-26", "2044-08-23"],
  [1467, "2045-07-16", "2045-08-13"],
];

/** Hur många dagar före start appen frågar om Ramadan-läget. */
export const ASK_DAYS_BEFORE = 14;

const DAY = 864e5;
const addDays = (dayIso: string, n: number) => new Date(Date.parse(dayIso + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const diffDays = (a: string, b: string) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / DAY);

export type RamadanPeriod = { year: number; start: string; end: string; days: number };

/** Pågående eller nästa Ramadan för en dag (YYYY-MM-DD), med användarens flytt i dagar. */
export function ramadanPeriod(today: string, offset = 0): RamadanPeriod | null {
  for (const [year, s, e] of RAMADAN_TABLE) {
    const start = addDays(s, offset);
    const end = addDays(e, offset);
    if (today <= end) return { year, start, end, days: diffDays(end, start) + 1 };
  }
  return null;
}

/** Läget för en dag: före (dagar kvar), under (dag nr) eller utanför frågefönstret. */
export type RamadanPhase =
  | { kind: "before"; period: RamadanPeriod; daysLeft: number }
  | { kind: "during"; period: RamadanPeriod; day: number }
  | { kind: "none"; period: RamadanPeriod | null };

export function ramadanPhase(today: string, offset = 0, askDays = ASK_DAYS_BEFORE): RamadanPhase {
  const period = ramadanPeriod(today, offset);
  if (!period) return { kind: "none", period };
  if (today >= period.start) return { kind: "during", period, day: diffDays(today, period.start) + 1 };
  const daysLeft = diffDays(period.start, today);
  return daysLeft <= askDays ? { kind: "before", period, daysLeft } : { kind: "none", period };
}

/** Profilens fält för läget. Läget gäller bara det år det slogs på för, så det stängs av sig självt. */
export type RamadanSettings = { ramadan_year?: number | null; ramadan_offset?: number | null };

export function ramadanActive(today: string, s: RamadanSettings | null | undefined) {
  if (!s?.ramadan_year) return null;
  const phase = ramadanPhase(today, s.ramadan_offset ?? 0);
  return phase.kind !== "none" && phase.period.year === s.ramadan_year ? phase : null;
}

export type FastTimes = { dawn: Date; sunset: Date } | null;

/**
 * Gryning (fajr, suhur slutar) och solnedgång (maghrib, iftar) för en dag och plats.
 * Standardmetod: Muslim World League (18°/17°) med rekommenderad regel för höga
 * breddgrader, så att det fungerar i hela Sverige även när det knappt blir mörkt.
 * Null när solen inte går ner eller upp (midnattssol/polarnatt långt norrut).
 */
export function fastTimes(dayIso: string, lat: number, lon: number): FastTimes {
  const coords = new Coordinates(lat, lon);
  const params = CalculationMethod.MuslimWorldLeague();
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  params.polarCircleResolution = PolarCircleResolution.AqrabYaum;
  const [y, m, d] = dayIso.split("-").map(Number);
  // adhan läser dagen ur datumets lokala år/månad/dag, så den skapas i lokal tid.
  const t = new PrayerTimes(coords, new Date(y, m - 1, d, 12), params);
  const ok = (x: Date) => x instanceof Date && !Number.isNaN(x.getTime());
  return ok(t.fajr) && ok(t.maghrib) ? { dawn: t.fajr, sunset: t.maghrib } : null;
}
