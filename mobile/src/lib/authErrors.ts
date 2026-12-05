import { isAuthError } from "@supabase/supabase-js";

/** Översätter Supabase-fel till en nyckel i språkfilerna (auth.*). */
export function authErrorKey(e: unknown): "auth.badCode" | "auth.tooMany" | "auth.badEmail" | "auth.failed" {
  if (isAuthError(e)) {
    if (e.status === 429 || e.code?.startsWith("over_")) return "auth.tooMany";
    if (e.code === "otp_expired" || e.code === "invalid_credentials" || e.code === "bad_jwt") return "auth.badCode";
    if (e.code === "email_address_invalid" || e.code === "validation_failed") return "auth.badEmail";
  }
  return "auth.failed";
}
