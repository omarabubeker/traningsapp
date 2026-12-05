import { apiUser } from "@/lib/supabase/api";
import { claudeConfigured } from "@/lib/coach/claude";
import { coachQuota } from "@/lib/coach/quota";
import { nextMonthStartIso } from "@shared/coachConversation";

/**
 * Coachens läge för appen: om den är kopplad och hur mycket som finns kvar av månaden.
 * Bara "ok", "low" eller "out" – aldrig belopp.
 */
export async function GET() {
  const auth = await apiUser();
  if (!auth) return Response.json({ error: "Inte inloggad" }, { status: 401 });
  const quota = await coachQuota(auth.supabase, auth.user.email);
  return Response.json({ configured: claudeConfigured(), quota, resetsOn: nextMonthStartIso() }, { headers: { "Cache-Control": "no-store" } });
}
