"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { confirmDialog } from "@/components/ConfirmDialog";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Raderar kontot och all träningsdata för gott. */
export function DeleteAccount() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    const ok = await confirmDialog({
      title: "Radera kontot?",
      description: "Alla dina pass, mål, planer och samtal med coachen raderas för gott. Det går inte att ångra.",
      confirmLabel: "Radera kontot",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    const res = await fetch("/api/konto", { method: "DELETE" });
    if (!res.ok) {
      setBusy(false);
      return toast.error("Kunde inte radera kontot. Försök igen.");
    }
    await supabaseBrowser().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button onClick={remove} disabled={busy} className="text-sm text-muted-foreground underline-offset-2 hover:underline disabled:opacity-50">
      {busy ? "Raderar…" : "Radera konto"}
    </button>
  );
}
