import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { healthAvailable, syncHealth, type HealthSyncResult } from "./health";

const MIN_INTERVAL_MS = 5 * 60_000;
let lastRun = 0;
let running: Promise<HealthSyncResult> | null = null;

/** Synkar som mest var femte minut (eller direkt med `force`), och bara ett anrop åt gången. */
export function syncHealthThrottled(force = false): Promise<HealthSyncResult | null> {
  if (!healthAvailable()) return Promise.resolve(null);
  if (running) return running;
  if (!force && Date.now() - lastRun < MIN_INTERVAL_MS) return Promise.resolve(null);
  lastRun = Date.now();
  running = syncHealth().finally(() => (running = null));
  return running;
}

/**
 * Hämtar nya pass från Apple Hälsa när skärmen visas. `onNew` körs när något nytt sparats
 * (så att skärmen kan hämta om sin data).
 */
export function useHealthSync(onNew: () => void) {
  const [state, setState] = useState<"idle" | "syncing" | "error">("idle");
  const [saved, setSaved] = useState(0);
  const cb = useRef(onNew);
  useEffect(() => {
    cb.current = onNew;
  }, [onNew]);

  const run = useCallback(async (force = false) => {
    if (!healthAvailable()) return;
    setState("syncing");
    try {
      const r = await syncHealthThrottled(force);
      setState("idle");
      if (r?.saved) {
        setSaved(r.saved);
        cb.current();
      }
    } catch {
      setState("error");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      run();
    }, [run]),
  );

  return { state, saved, sync: run, available: healthAvailable() };
}
