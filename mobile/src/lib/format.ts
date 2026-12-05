import i18n from "@/i18n";
import { TZ } from "@shared/dates";

/** Locale för siffror och datum efter valt språk. Tiden räknas alltid i svensk tid (som webben). */
export const locale = () => (i18n.language === "en" ? "en-GB" : "sv-SE");

export function fmtDate(d: string | Date, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(locale(), { timeZone: TZ, ...opts }).format(typeof d === "string" ? new Date(d) : d);
}

export const fmtTime = (d: string | Date) => fmtDate(d, { hour: "2-digit", minute: "2-digit" });

export const fmtNum = (n: number, max = 1) => n.toLocaleString(locale(), { maximumFractionDigits: max });

/** Tidsrelaterad hälsning (svensk tid), som nyckel i home.greeting. */
export function greetingKey(now: Date = new Date()) {
  const h = Number(new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, hour: "2-digit", hour12: false }).format(now));
  if (h >= 5 && h < 10) return "morning" as const;
  if (h >= 10 && h < 12) return "forenoon" as const;
  if (h >= 12 && h < 18) return "afternoon" as const;
  if (h >= 18 && h < 23) return "evening" as const;
  return "night" as const;
}

/** Singular/plural utan Intl.PluralRules (finns inte överallt i Hermes): "_one" för 1, annars "_other". */
export const pl = <K extends string>(key: K, n: number) => `${key}_${n === 1 ? "one" : "other"}` as `${K}_one` | `${K}_other`;

/** Första bokstaven stor ("lördag 5 december" → "Lördag 5 december"). */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "idag", "igår", "3 dagar sedan", "förra veckan", "5 veckor sedan" – nycklar i gym.*. */
export function agoKey(days: number): { key: "gym.today" | "gym.yesterday" | "gym.lastWeek" | "gym.daysAgo_one" | "gym.daysAgo_other" | "gym.weeksAgo_one" | "gym.weeksAgo_other"; n: number } {
  if (days <= 0) return { key: "gym.today", n: 0 };
  if (days === 1) return { key: "gym.yesterday", n: 1 };
  if (days < 7) return { key: pl("gym.daysAgo", days), n: days };
  if (days < 14) return { key: "gym.lastWeek", n: 1 };
  const w = Math.round(days / 7);
  return { key: pl("gym.weeksAgo", w), n: w };
}
