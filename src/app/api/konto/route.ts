import { apiUser } from "@/lib/supabase/api";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isOwner } from "@/lib/owner";

/**
 * Raderar den inloggades konto och all data (krävs av App Store).
 * Alla tabeller med träningsdata tas bort automatiskt via "on delete cascade" på auth.users.
 * Medlemsraden (inbjudan) tas bort först, annars blir den kvar utan konto.
 * Ägarens konto kan inte raderas här.
 */
export async function DELETE() {
  const auth = await apiUser();
  if (!auth) return Response.json({ error: "Inte inloggad" }, { status: 401 });
  const { user } = auth;
  if (isOwner(user.email)) return Response.json({ error: "owner" }, { status: 403 });

  const admin = supabaseAdmin();
  const { error: memberError } = await admin.from("members").delete().eq("user_id", user.id);
  if (memberError) {
    console.error("Radera konto: medlem", memberError);
    return Response.json({ error: "Kunde inte radera kontot." }, { status: 500 });
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("Radera konto", error);
    return Response.json({ error: "Kunde inte radera kontot." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
