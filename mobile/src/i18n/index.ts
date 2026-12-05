import "expo-sqlite/localStorage/install";
import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "expo-localization";
import { en } from "./en";
import { sv } from "./sv";

export const LANGUAGES = ["sv", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

const KEY = "sprak";

/** Telefonens språk om det är svenska, annars engelska. */
export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === "sv" ? "sv" : "en";
}

/** Eget val under Profil ("sv"/"en"), eller null = som telefonen. */
export function savedLanguage(): Language | null {
  const v = globalThis.localStorage?.getItem(KEY);
  return v === "sv" || v === "en" ? v : null;
}

/** Sparar valet och byter språk direkt (null = som telefonen). */
export function setLanguage(lang: Language | null) {
  if (lang) globalThis.localStorage?.setItem(KEY, lang);
  else globalThis.localStorage?.removeItem(KEY);
  i18n.changeLanguage(lang ?? deviceLanguage());
}

const i18n = createInstance();
i18n.use(initReactI18next).init({
  resources: { sv: { translation: sv }, en: { translation: en } },
  lng: savedLanguage() ?? deviceLanguage(),
  fallbackLng: "sv",
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
