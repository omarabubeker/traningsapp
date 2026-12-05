import { useState } from "react";
import { ActivityIndicator, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import * as Crypto from "expo-crypto";
import { useTranslation } from "react-i18next";
import { Barbell, CaretRight, WarningCircle } from "phosphor-react-native";
import { isoDay } from "@shared/dates";
import { daysAgo, exerciseProgress, type ExerciseProgress, type ExerciseRow } from "@shared/gymData";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { IconBadge } from "@/components/IconBadge";
import { PressableCard } from "@/components/PressableCard";
import { Screen } from "@/components/Screen";
import { SectionHead } from "@/components/SectionHead";
import { Sparkline } from "@/components/Sparkline";
import { Text } from "@/components/Text";
import { agoKey, cap, fmtDate, fmtNum, fmtTime, pl } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, space, useTheme } from "@/theme";

type SessionRow = { id: string; started_at: string; ended_at: string | null; gym_sets: { exercise_id: string; exercises: { name: string } | null }[] };

async function loadGym() {
  const [s, e] = await Promise.all([
    supabase.from("gym_sessions").select("id, started_at, ended_at, gym_sets(exercise_id, exercises(name))").order("started_at", { ascending: false }).limit(30),
    supabase.from("exercises").select("id, name, is_bodyweight, gym_sets(reps, weight_kg, is_warmup, created_at)").eq("archived", false).order("name"),
  ]);
  if (s.error || e.error) throw s.error ?? e.error;
  const today = isoDay();
  return { today, sessions: (s.data ?? []) as unknown as SessionRow[], exercises: exerciseProgress((e.data ?? []) as ExerciseRow[], today) };
}

export default function Gym() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { data, error, loading, refreshing, refresh } = useLoad(loadGym);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(false);

  const active = data?.sessions.find((s) => !s.ended_at);

  async function start() {
    setStarting(true);
    setStartError(false);
    const id = Crypto.randomUUID();
    const { error: err } = await supabase.from("gym_sessions").insert({ id });
    setStarting(false);
    if (err) return setStartError(true);
    router.push(`/gym/${id}`);
  }

  return (
    <Screen title={t("gym.title")} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}>
      {active ? (
        <Button title={t("gym.continueActive")} onPress={() => router.push(`/gym/${active.id}`)} />
      ) : (
        <Button title={starting ? t("gym.starting") : t("gym.start")} loading={starting} onPress={start} disabled={!data} />
      )}
      {startError && (
        <Text variant="small" style={{ color: colors.danger }}>
          {t("gym.startError")}
        </Text>
      )}

      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("gym.loadError")} />}

      {data && data.exercises.length > 0 && (
        <View style={{ gap: space.md }}>
          <View style={{ gap: 2 }}>
            <SectionHead title={t("gym.exercises")} />
            <Text variant="small" muted>
              {t("gym.exercisesHint")}
            </Text>
          </View>
          {data.exercises.map((e) => (
            <ExerciseCard key={e.id} e={e} today={data.today} onPress={() => router.push(`/gym/ovning/${e.id}`)} />
          ))}
          <Text variant="small" muted style={{ fontSize: 12, lineHeight: 16 }}>
            {t("gym.exercisesFoot")}
          </Text>
        </View>
      )}

      {data && (
        <View style={{ gap: space.md }}>
          <SectionHead title={t("gym.recent")} />
          {data.sessions.length === 0 && <EmptyState icon={Barbell} tone="gym" title={t("gym.noSessions")} text={t("gym.noSessionsText")} />}
          {data.sessions.map((s) => {
            const names = [...new Map(s.gym_sets.map((x) => [x.exercise_id, x.exercises?.name ?? "?"])).values()];
            return (
              <PressableCard key={s.id} onPress={() => router.push(`/gym/${s.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <IconBadge icon={Barbell} tone="gym" />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={{ fontFamily: font.semibold }}>{cap(fmtDate(s.started_at, { weekday: "short", day: "numeric", month: "short" }))}</Text>
                  <Text variant="small" muted numberOfLines={1}>
                    {names.length ? names.join(" · ") : t("gym.noSets")}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontFamily: font.semibold }}>{t("gym.sets", { n: s.gym_sets.length })}</Text>
                  <Text variant="small" muted style={!s.ended_at ? { color: colors.gym } : undefined}>
                    {s.ended_at ? fmtTime(s.started_at) : t("gym.inProgress")}
                  </Text>
                </View>
              </PressableCard>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

function ExerciseCard({ e, today, onPress }: { e: ExerciseProgress; today: string; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ago = agoKey(daysAgo(e.last.day, today));
  const best = e.bw ? t("gym.reps", { n: e.last.best.reps }) : `${fmtNum(Number(e.last.best.weight_kg), 2)} kg × ${e.last.best.reps}`;
  const delta = (d: number) => (e.bw ? String(Math.round(d)) : `${fmtNum(Math.round(d * 2) / 2)} kg`);
  return (
    <PressableCard onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: font.medium }} numberOfLines={1}>
          {e.name}
        </Text>
        <Text variant="small" muted numberOfLines={1}>
          {best} · {t(ago.key, { n: ago.n })}
        </Text>
      </View>
      <Sparkline id={`sp-${e.id}`} values={e.points.map((p) => p.score)} color={colors.gym} />
      <View style={{ width: 64, alignItems: "flex-end" }}>
        {e.change == null ? (
          <Text variant="small" muted style={{ fontSize: 12 }}>
            {t(pl("gym.sessions", e.sessions), { n: e.sessions })}
          </Text>
        ) : e.change > 0.5 ? (
          <Text variant="small" style={{ color: colors.brand }}>
            ↑ {delta(e.change)}
          </Text>
        ) : e.change < -0.5 ? (
          <Text variant="small" muted>
            ↓ {delta(-e.change)}
          </Text>
        ) : (
          <Text variant="small" muted>
            {t("gym.stable")}
          </Text>
        )}
      </View>
      <CaretRight size={14} color={colors.muted} weight="bold" />
    </PressableCard>
  );
}
