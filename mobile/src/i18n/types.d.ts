import "i18next";
import type { sv } from "./sv";

// Ger typkontroll av nycklar: t("home.title") godkänns, t("home.titel") ger fel.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof sv };
  }
}
