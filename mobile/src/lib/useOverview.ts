import { useCallback } from "react";
import { loadOverview } from "@shared/overview";
import { useAuth } from "./auth";
import { supabase } from "./supabase";
import { useLoad } from "./useLoad";

/** Översikten från Supabase (samma regler som webben, via RLS). */
export function useOverview() {
  const userId = useAuth().session?.user.id;
  const load = useCallback(() => loadOverview(supabase, userId!), [userId]);
  return useLoad(userId ? load : null);
}
