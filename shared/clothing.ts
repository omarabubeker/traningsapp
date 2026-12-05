// Klädtips för löpning utifrån väder – rena regler (testbara).
// Tumregel: klä dig som om det vore ~10 grader varmare, eftersom kroppen blir varm efter några minuter.

export type Weather = {
  hour: string; // "2026-11-13T07:00"
  temp: number; // °C
  feels: number; // upplevd temperatur °C
  wind: number; // m/s
  precipProb: number; // %
  precip: number; // mm/h
  code: number; // WMO-vädertyp
  dark: boolean; // före soluppgång eller efter solnedgång
};

const SNOW = new Set([71, 73, 75, 77, 85, 86]);
const THUNDER = new Set([95, 96, 99]);

export type WeatherKind = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "showers" | "thunder" | "mixed";

/** Vädertyp som nyckel (appen översätter den). */
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if (code >= 61 && code <= 67) return "rain";
  if (SNOW.has(code)) return "snow";
  if (code >= 80 && code <= 82) return "showers";
  if (THUNDER.has(code)) return "thunder";
  return "mixed";
}

export const WEATHER_SV: Record<WeatherKind, string> = {
  clear: "Klart",
  partly: "Halvklart",
  cloudy: "Mulet",
  fog: "Dimma",
  drizzle: "Duggregn",
  rain: "Regn",
  snow: "Snö",
  showers: "Regnskurar",
  thunder: "Åska",
  mixed: "Växlande",
};

/** Kort beskrivning av vädret ("Duggregn", "Klart" …). */
export const describe = (code: number) => WEATHER_SV[weatherKind(code)];

export const CLOTHING_SV = {
  singletOrTee: "linne eller t-shirt",
  shorts: "shorts",
  cap: "keps",
  tee: "t-shirt",
  teeOrThinLong: "t-shirt eller tunn långärmad",
  shortsOrShortTights: "shorts eller korta tights",
  longSleeve: "långärmad tröja",
  tights: "tights",
  thinJacket: "tunn jacka",
  thinJacketOrVest: "tunn jacka eller väst",
  thinGloves: "tunna handskar",
  headband: "pannband eller tunn mössa",
  baseLayer: "underställ",
  runJacket: "löparjacka",
  warmTights: "varma tights",
  gloves: "handskar",
  hat: "mössa",
  warmJacket: "varm löparjacka",
  windTights: "vindtäta tights",
  mittens: "vantar",
  buff: "buff",
  thinRainJacket: "tunn regnjacka om du vill",
  waterJacket: "vattenavvisande jacka",
  windJacket: "vindtät jacka",
} as const;
export type ClothingItem = keyof typeof CLOTHING_SV;

export const CLOTHING_NOTES_SV = {
  slippery: "Risk för halka – broddar eller dubbskor.",
  maybeSlippery: "Kan vara halt där det är fuktigt.",
  dark: "Mörkt – reflexväst eller pannlampa.",
  thunder: "Åska – vänta tills den dragit förbi.",
  hotLong: "Varmt – ta med vatten och sänk tempot.",
  hot: "Varmt – drick innan och ta det lugnt.",
  waterLong: "Ta med vatten på långpasset.",
  sun: "Sol – solglasögon och keps.",
} as const;
export type ClothingNote = keyof typeof CLOTHING_NOTES_SV;

const JACKETS = new Set<ClothingItem>(["thinJacket", "thinJacketOrVest", "runJacket", "warmJacket"]);

/** Vad man ska ha på sig och korta varningar (halka, mörker, åska), som nycklar. */
export function clothingKeys(w: Weather, opts: { longRun?: boolean } = {}): { items: ClothingItem[]; notes: ClothingNote[] } {
  const t = w.feels;
  const wet = w.precipProb >= 50 || w.precip >= 0.3;
  const windy = w.wind >= 7;
  let items: ClothingItem[];
  if (t >= 20) items = ["singletOrTee", "shorts", "cap"];
  else if (t >= 14) items = ["tee", "shorts"];
  else if (t >= 9) items = ["teeOrThinLong", "shortsOrShortTights"];
  else if (t >= 4) items = ["longSleeve", "tights"];
  else if (t >= -1) items = ["longSleeve", wet || windy ? "thinJacket" : "thinJacketOrVest", "tights", "thinGloves", "headband"];
  else if (t >= -6) items = ["baseLayer", "runJacket", "warmTights", "gloves", "hat"];
  else items = ["baseLayer", "warmJacket", "windTights", "mittens", "hat", "buff"];

  // Tillägg för regn och vind (bara när en jacka inte redan är med eller det är varmt).
  if (wet && t >= 4) items.push(t >= 14 ? "thinRainJacket" : "waterJacket");
  else if (wet) items = items.map((i) => (JACKETS.has(i) ? "waterJacket" : i));
  if (windy && t >= 4 && !wet) items.push("windJacket");
  if (t >= 4 && t < 9 && (windy || wet || w.temp < 6)) items.push("thinGloves");

  const notes: ClothingNote[] = [];
  if (w.temp <= 1 && (wet || SNOW.has(w.code))) notes.push("slippery");
  else if (w.temp <= 1) notes.push("maybeSlippery");
  if (w.dark) notes.push("dark");
  if (THUNDER.has(w.code)) notes.push("thunder");
  if (w.temp >= 22) notes.push(opts.longRun ? "hotLong" : "hot");
  else if (opts.longRun && w.temp >= 16) notes.push("waterLong");
  if (w.code <= 1 && w.temp >= 15 && !w.dark) notes.push("sun");

  return { items: [...new Set(items)], notes };
}

/** Samma som clothingKeys, men som svensk text (webben). */
export function clothing(w: Weather, opts: { longRun?: boolean } = {}) {
  const k = clothingKeys(w, opts);
  return { items: k.items.map((i) => CLOTHING_SV[i]), notes: k.notes.map((n) => CLOTHING_NOTES_SV[n]) };
}
