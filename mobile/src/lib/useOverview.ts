import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { loadOverview, type Overview } from "@shared/overview";
import { useAuth } from "./auth";
import { supabase } from "./supabase";

/**
 * Hämtar Översikten från Supabase (samma regler som webben, via RLS).
 * Hämtas igen varje gång fliken visas och när användaren drar nedåt.
 */
export function useOverview() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (!userId || busy.current) return;
    busy.current = true;
    try {
      setData(await loadOverview(supabase, userId));
      setError(false);
    } catch {
      setError(true);
    } finally {
      busy.current = false;
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { data, error, loading: !data && !error, refreshing, refresh };
}
