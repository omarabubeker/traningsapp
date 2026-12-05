import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

/**
 * Hämtar data när skärmen visas (och igen varje gång man kommer tillbaka till den),
 * med stöd för "dra nedåt för att uppdatera". `load` ska kasta vid fel.
 */
export function useLoad<T>(load: (() => Promise<T>) | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const busy = useRef(false);

  const run = useCallback(async () => {
    if (!load || busy.current) return;
    busy.current = true;
    try {
      setData(await load());
      setError(false);
    } catch {
      setError(true);
    } finally {
      busy.current = false;
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      run();
    }, [run]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await run();
    setRefreshing(false);
  }, [run]);

  return { data, error, loading: !data && !error, refreshing, refresh, reload: run };
}
