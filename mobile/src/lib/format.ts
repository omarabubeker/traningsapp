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
