import { NextResponse } from "next/server";
import { apiUser } from "@/lib/supabase/api";
import { pushConfigured, sendPush } from "@/lib/push";

/** Skickar en testnotis till den inloggades telefoner. */
export async function POST() {
  const auth = await apiUser();
  if (!auth) return NextResponse.json({ error: "Inte inloggad" }, { status: 401 });
  const { supabase, user } = auth;
  if (!pushConfigured()) return NextResponse.json({ error: "Notiser är inte uppsatta i Vercel än." }, { status: 400 });
  const sent = await sendPush(supabase, [user.id], { title: "Det funkar! 🎉", body: "Så här ser notiserna från träningsappen ut.", url: "/profil", tag: "test" });
  if (!sent) return NextResponse.json({ error: "Hittade ingen telefon att skicka till – aktivera notiser igen." }, { status: 400 });
  return NextResponse.json({ ok: true, sent });
}
