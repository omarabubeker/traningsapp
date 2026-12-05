import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { DotsThreeCircle, Plus, Watch } from "phosphor-react-native";
import { enqueue, flush, pendingOps, subscribe } from "@shared/gymQueue";
import { fetchPrev, type Prev } from "@shared/gymData";
import type { Exercise, GymSession, GymSet } from "@shared/types";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Stepper } from "@/components/Stepper";
import { Text } from "@/components/Text";
import { cap, fmtDate, fmtNum, fmtTime } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { font, radius, space, useTheme } from "@/theme";

type WatchInfo = { minutes: number; hr: number | null; maxHr: number | null; kcal: number | null };

const kg = (n: number | string) => fmtNum(Number(n), 2);

export default function GymSessionScreen() {
  const { id: sessionId } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [session, setSession] = useState<GymSession | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [serverSets, setServerSets] = useState<GymSet[]>([]);
  const [queueVersion, setQueueVersion] = useState(0);
  const [activeEx, setActiveEx] = useState<string | null>(null);
  const [weight, setWeight] = useState(20);
  const [reps, setReps] = useState(8);
  const [prev, setPrev] = useState<Record<string, Prev | null>>({});
  const [picker, setPicker] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [message, setMessage] = useState<string | null>(null);
  const [watch, setWatch] = useState<WatchInfo | null>(null);

  // --- Ladda pass, övningar och set -----------------------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, ex, sets] = await Promise.all([
        supabase.from("gym_sessions").select("*").eq("id", sessionId).maybeSingle(),
        supabase.from("exercises").select("*").eq("archived", false).order("name"),
        supabase.from("gym_sets").select("*").eq("session_id", sessionId).order("created_at"),
      ]);
      if (cancelled) return;
      if (s.error || !s.data) return setNotFound(true);
      const sess = s.data as GymSession;
      setSession(sess);
      setExercises((ex.data ?? []) as Exercise[]);
      setServerSets((sets.data ?? []) as GymSet[]);
      // Styrkepass från klockan under samma tid (puls och kalorier).
      const from = new Date(Date.parse(sess.started_at) - 30 * 60e3).toISOString();
      const to = new Date((sess.ended_at ? Date.parse(sess.ended_at) : Date.parse(sess.started_at) + 3 * 3600e3) + 30 * 60e3).toISOString();
      supabase
        .from("activities")
        .select("moving_time_s, elapsed_time_s, avg_hr, max_hr, calories")
        .in("sport_type", ["Strength", "WeightTraining"])
        .is("deleted_at", null)
        .gte("start_time", from)
        .lte("start_time", to)
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          const w = data as { moving_time_s: number | null; elapsed_time_s: number | null; avg_hr: number | null; max_hr: number | null; calories: number | null } | null;
          if (w && !cancelled) setWatch({ minutes: Math.round((w.elapsed_time_s ?? w.moving_time_s ?? 0) / 60), hr: w.avg_hr, maxHr: w.max_hr, kcal: w.calories });
        });
      const last = ((sets.data ?? []) as GymSet[]).at(-1);
      if (last) {
        setActiveEx(last.exercise_id);
        setWeight(Number(last.weight_kg));
        setReps(last.reps);
        const r = await fetchPrev(supabase, last.exercise_id, sessionId);
        if (!cancelled) setPrev((p) => ({ ...p, [last.exercise_id]: r }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  // --- Offlinekö: set sparas på telefonen först och skickas när det finns nät ---
  useEffect(() => {
    const unsub = subscribe(() => setQueueVersion((v) => v + 1));
    const tryFlush = () => void flush(supabase);
    tryFlush();
    const app = AppState.addEventListener("change", (s) => s === "active" && tryFlush());
    const timer = setInterval(tryFlush, 20000);
    return () => {
      unsub();
      app.remove();
      clearInterval(timer);
    };
  }, []);

  const { sets, pendingIds } = useMemo(() => {
    void queueVersion;
    const ops = pendingOps();
    const deleted = new Set(ops.flatMap((o) => (o.kind === "deleteSet" ? [o.id] : [])));
    const pending = ops.flatMap((o) => (o.kind === "upsertSet" && o.row.session_id === sessionId ? [o.row] : []));
    const byId = new Map(serverSets.map((s) => [s.id, s]));
    pending.forEach((p) => byId.set(p.id, p));
    const all = [...byId.values()].filter((s) => !deleted.has(s.id)).sort((a, b) => a.created_at.localeCompare(b.created_at));
    return { sets: all, pendingIds: new Set(pending.map((p) => p.id)) };
  }, [serverSets, queueVersion, sessionId]);

  // --- Skärmen hålls vaken under passet --------------------------------------
  const ended = !!session?.ended_at;
  useEffect(() => {
    if (!session || ended) return;
    activateKeepAwakeAsync("gym").catch(() => {});
    return () => void deactivateKeepAwake("gym").catch(() => {});
  }, [session, ended]);

  // --- Vilotimer -------------------------------------------------------------
  useEffect(() => {
    if (ended) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ended]);
  const lastSetAt = sets.at(-1)?.created_at;
  const restSec = lastSetAt ? Math.max(0, Math.floor((now - Date.parse(lastSetAt)) / 1000)) : null;

  // --- Förra gången ------------------------------------------------------------
  const loadPrev = useCallback(
    async (exId: string) => {
      if (exId in prev) return prev[exId];
      const result = await fetchPrev(supabase, exId, sessionId);
      setPrev((p) => ({ ...p, [exId]: result }));
      return result;
    },
    [prev, sessionId],
  );

  async function selectExercise(exId: string, list = exercises) {
    setActiveEx(exId);
    setPicker(false);
    const lastHere = sets.filter((s) => s.exercise_id === exId).at(-1);
    if (lastHere) {
      setWeight(Number(lastHere.weight_kg));
      setReps(lastHere.reps);
      return;
    }
    const p = await loadPrev(exId);
    const first = p?.sets.find((s) => !s.is_warmup) ?? p?.sets[0];
    if (first) {
      setWeight(Number(first.weight_kg));
      setReps(first.reps);
    } else {
      setWeight(list.find((e) => e.id === exId)?.is_bodyweight ? 0 : 20);
      setReps(8);
    }
  }

  // --- Åtgärder ------------------------------------------------------------------
  function saveSet() {
    if (!activeEx) return;
    const row: GymSet = {
      id: Crypto.randomUUID(),
      session_id: sessionId,
      exercise_id: activeEx,
      set_no: sets.filter((s) => s.exercise_id === activeEx).length + 1,
      reps,
      weight_kg: weight,
      rpe: null,
      is_warmup: false,
      created_at: new Date().toISOString(),
    };
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    enqueue({ kind: "upsertSet", row });
    setServerSets((xs) => [...xs, row]);
    void flush(supabase);
  }

  function removeSet(s: GymSet) {
    Alert.alert(t("gym.session.removeSetTitle"), s.duration_s ? `${s.duration_s} s` : `${kg(s.weight_kg)} kg × ${s.reps}`, [
      { text: t("gym.session.cancel"), style: "cancel" },
      {
        text: t("gym.session.removeSet"),
        style: "destructive",
        onPress: () => {
          setServerSets((xs) => xs.filter((x) => x.id !== s.id));
          enqueue({ kind: "deleteSet", id: s.id });
          void flush(supabase);
        },
      },
    ]);
  }

  async function createExercise(name: string) {
    const { data, error } = await supabase.from("exercises").insert({ name }).select().single();
    if (error) {
      setPicker(false);
      setMessage(error.code === "23505" ? t("gym.session.exists") : t("gym.session.createError"));
      return;
    }
    const list = [...exercises, data as Exercise].sort((a, b) => a.name.localeCompare(b.name, "sv"));
    setExercises(list);
    setPrev((p) => ({ ...p, [data.id]: null }));
    selectExercise(data.id, list);
  }

  async function finish() {
    await flush(supabase);
    if (pendingOps().length) setMessage(t("gym.session.pendingAfterFinish"));
    const { error } = await supabase.from("gym_sessions").update({ ended_at: new Date().toISOString() }).eq("id", sessionId);
    if (error) return setMessage(t("gym.session.finishError"));
    router.back();
  }

  async function reopen() {
    const { error } = await supabase.from("gym_sessions").update({ ended_at: null }).eq("id", sessionId);
    if (!error) setSession((s) => (s ? { ...s, ended_at: null } : s));
  }

  function deleteSession() {
    Alert.alert(t("gym.session.deleteTitle"), t("gym.session.deleteText"), [
      { text: t("gym.session.cancel"), style: "cancel" },
      {
        text: t("gym.session.deleteConfirm"),
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("gym_sessions").delete().eq("id", sessionId);
          if (error) return setMessage(t("gym.session.deleteError"));
          router.back();
        },
      },
    ]);
  }

  // --- Vy ------------------------------------------------------------------------
  const header = (
    <Stack.Screen
      options={{
        title: session ? cap(fmtDate(session.started_at, { weekday: "long", day: "numeric", month: "short" })) : "",
        headerRight: session
          ? () => (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <Pressable onPress={ended ? reopen : finish} hitSlop={8} accessibilityRole="button">
                  <Text style={{ color: colors.brand, fontFamily: font.semibold }}>{ended ? t("gym.session.reopen") : t("gym.session.finish")}</Text>
                </Pressable>
                <Pressable
                  onPress={() => Alert.alert(t("gym.session.more"), undefined, [{ text: t("gym.session.delete"), style: "destructive", onPress: deleteSession }, { text: t("gym.session.cancel"), style: "cancel" }])}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t("gym.session.more")}
                >
                  <DotsThreeCircle size={26} color={colors.brand} />
                </Pressable>
              </View>
            )
          : undefined,
      }}
    />
  );

  if (notFound) {
    return (
      <View style={{ flex: 1, padding: space.lg, gap: space.lg, justifyContent: "center" }}>
        {header}
        <Text>{t("gym.session.notFound")}</Text>
        <Button title={t("gym.session.back")} variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }
  if (!session) {
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        {header}
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }

  const exName = (id: string) => exercises.find((e) => e.id === id)?.name ?? t("gym.session.exercise");
  const groups = [...new Set(sets.map((s) => s.exercise_id))];
  if (activeEx && !groups.includes(activeEx)) groups.push(activeEx);
  const active = activeEx ? exercises.find((e) => e.id === activeEx) : null;
  const activePrev = activeEx ? prev[activeEx] : undefined;
  const status = [ended ? t("gym.session.endedAt", { time: fmtTime(session.ended_at!) }) : t("gym.session.startedAt", { time: fmtTime(session.started_at) }), pendingIds.size ? t("gym.session.pending", { n: pendingIds.size }) : null].filter(Boolean).join(" · ");

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {header}
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md }}>
        <Text variant="small" muted style={pendingIds.size ? { color: colors.gym } : undefined}>
          {status}
        </Text>

        {watch && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: radius.field, backgroundColor: colors.surface2, padding: space.md }}>
            <Watch size={18} color={colors.muted} />
            <Text variant="small" muted style={{ flex: 1 }}>
              {[t("gym.session.watch", { min: watch.minutes }), watch.hr ? t("gym.session.watchHr", { hr: watch.hr }) : null, watch.maxHr ? t("gym.session.watchMax", { max: watch.maxHr }) : null, watch.kcal ? `${watch.kcal} kcal` : null].filter(Boolean).join(" · ")}
            </Text>
          </View>
        )}

        {message && (
          <Pressable onPress={() => setMessage(null)} style={{ borderRadius: radius.field, backgroundColor: colors.surface2, padding: space.md }}>
            <Text variant="small">{message}</Text>
          </Pressable>
        )}

        {groups.map((exId) => {
          const exSets = sets.filter((s) => s.exercise_id === exId);
          const isActive = exId === activeEx && !ended;
          return (
            <Pressable key={exId} onPress={() => !ended && !isActive && selectExercise(exId)} disabled={ended || isActive} accessibilityRole={ended || isActive ? undefined : "button"}>
              <Card style={isActive ? { borderColor: colors.brand, borderWidth: 1.5 } : undefined}>
                <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.md }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 17, flexShrink: 1 }}>{exName(exId)}</Text>
                  <Text variant="small" muted style={{ fontSize: 12 }}>
                    {t("gym.sets", { n: exSets.length })}
                  </Text>
                </View>
                {exSets.length > 0 && (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                    {exSets.map((s, i) => (
                      <Pressable
                        key={s.id}
                        onPress={() => removeSet(s)}
                        accessibilityRole="button"
                        style={({ pressed }) => ({ borderRadius: 10, backgroundColor: pressed ? colors.line : colors.surface2, paddingHorizontal: 12, paddingVertical: 7, opacity: pendingIds.has(s.id) ? 0.6 : 1 })}
                      >
                        <Text variant="small">
                          <Text variant="small" muted>
                            {i + 1}.{" "}
                          </Text>
                          {s.duration_s ? `${s.duration_s} s` : `${kg(s.weight_kg)} × ${s.reps}`}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </Card>
            </Pressable>
          );
        })}
        {groups.length === 0 && (
          <Card>
            <Text muted>{t("gym.session.pickToStart")}</Text>
          </Card>
        )}

        {!ended && (
          <Pressable
            onPress={() => setPicker(true)}
            accessibilityRole="button"
            style={({ pressed }) => ({ minHeight: 50, borderRadius: radius.pill, backgroundColor: pressed ? colors.line : colors.surface2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 })}
          >
            <Plus size={18} color={colors.text} weight="bold" />
            <Text style={{ fontFamily: font.semibold }}>{t("gym.session.addExercise")}</Text>
          </Pressable>
        )}
      </ScrollView>

      {/* Inmatningen ligger fast längst ner, nära tummen. */}
      {!ended && active && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.md), gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.sm }}>
            <Text style={{ fontFamily: font.semibold, flexShrink: 1 }} numberOfLines={1}>
              {active.name}
            </Text>
            {restSec !== null && (
              <Text variant="small" muted>
                {t("gym.session.rest")}{" "}
                <Text variant="small" style={{ fontFamily: font.semibold }}>
                  {Math.floor(restSec / 60)}:{String(restSec % 60).padStart(2, "0")}
                </Text>
              </Text>
            )}
          </View>
          <Text variant="small" muted numberOfLines={1} style={{ minHeight: 19, marginTop: -space.sm }}>
            {activePrev === undefined
              ? " "
              : activePrev
                ? t("gym.session.prev", { date: fmtDate(activePrev.date, { day: "numeric", month: "short" }), sets: activePrev.sets.map((s) => `${kg(s.weight_kg)}×${s.reps}`).join(" · ") })
                : t("gym.session.firstTime")}
          </Text>
          <View style={{ flexDirection: "row", gap: space.md }}>
            <Stepper label={active.is_bodyweight ? t("gym.session.extraWeight") : t("gym.session.weight")} value={weight} step={2.5} min={0} decimals onChange={setWeight} />
            <Stepper label={t("gym.session.repsLabel")} value={reps} step={1} min={0} onChange={setReps} />
          </View>
          <Button title={t("gym.session.saveSet")} onPress={saveSet} />
        </View>
      )}

      <ExercisePicker open={picker} exercises={exercises} onPick={(id) => selectExercise(id)} onCreate={createExercise} onClose={() => setPicker(false)} />
    </KeyboardAvoidingView>
  );
}
