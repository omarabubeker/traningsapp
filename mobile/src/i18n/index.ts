import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { getLocales } from "expo-localization";
import { en } from "./en";
import { sv } from "./sv";

export const LANGUAGES = ["sv", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Telefonens språk om det är svenska, annars engelska. Eget val under Profil kommer senare. */
export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === "sv" ? "sv" : "en";
}

const i18n = createInstance();
i18n.use(initReactI18next).init({
  resources: { sv: { translation: sv }, en: { translation: en } },
  lng: deviceLanguage(),
  fallbackLng: "sv",
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
