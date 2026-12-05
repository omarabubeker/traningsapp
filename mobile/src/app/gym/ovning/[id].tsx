import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { ChartLineUp, WarningCircle } from "phosphor-react-native";
import { isoDay } from "@shared/dates";
import { exerciseHistory, type HistoryRow } from "@shared/gymData";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Sparkline } from "@/components/Sparkline";
import { Text } from "@/components/Text";
import { cap, fmtDate, fmtNum } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, space, useTheme } from "@/theme";

type Ex = { id: string; name: string; muscle_group: string | null; is_bodyweight: boolean };

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  const load = useCallback(async () => {
    const [{ data: ex, error: e1 }, { data: sets, error: e2 }] = await Promise.all([
      supabase.from("exercises").select("id, name, muscle_group, is_bodyweight").eq("id", id).maybeSingle(),
      supabase.from("gym_sets").select("id, reps, weight_kg, is_warmup, session_id, gym_sessions!inner(started_at)").eq("exercise_id", id).order("created_at"),
    ]);
    if (e1 || e2) throw e1 ?? e2;
    if (!ex) return { ex: null, h: null };
    return { ex: ex as Ex, h: exerciseHistory((sets ?? []) as unknown as HistoryRow[], (ex as Ex).is_bodyweight) };
  }, [id]);
  const { data, error, loading, refreshing, refresh } = useLoad(load);

  const ex = data?.ex;
  const h = data?.h;
  const unit = h?.usesWeight ? "kg" : "reps";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, gap: space.lg }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}
    >
      <Stack.Screen options={{ title: ex?.name ?? "" }} />
      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("gym.loadError")} />}
      {data && !ex && <EmptyState icon={WarningCircle} tone="streak" title={t("gym.exercise.notFound")} />}

      {ex && h && (
        <>
          {ex.muscle_group ? (
            <Text variant="small" muted style={{ marginTop: -space.sm }}>
              {ex.muscle_group}
            </Text>
          ) : null}
          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <ChartLineUp size={16} color={colors.gym} weight="fill" />
              <Text variant="label" style={{ color: colors.gym }}>
                {h.usesWeight ? t("gym.exercise.oneRm") : t("gym.exercise.mostReps")}
              </Text>
            </View>
            {h.best && (
              <View>
                <Text variant="page" style={{ fontSize: 34, lineHeight: 40 }}>
                  {h.usesWeight ? Math.round(h.best.value) : fmtNum(h.best.value)}
                  <Text variant="label" muted>
                    {" "}
                    {unit}
                  </Text>
                </Text>
                <Text variant="small" muted>
                  {t("gym.exercise.bestSoFar")}
                </Text>
              </View>
            )}
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ minHeight: h.points.length > 1 ? 120 : 0 }}>
              {width > 0 && <Sparkline id="ex-trend" values={h.points.map((p) => p.value)} color={colors.gym} width={width} height={120} />}
            </View>
            {h.points.length > 1 && (
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text variant="small" muted style={{ fontSize: 12 }}>
                  {fmtDate(h.points[0].date, { day: "numeric", month: "short" })}
                </Text>
                <Text variant="small" muted style={{ fontSize: 12 }}>
                  {fmtDate(h.points.at(-1)!.date, { day: "numeric", month: "short" })}
                </Text>
              </View>
            )}
            {h.usesWeight && (
              <Text variant="small" muted style={{ fontSize: 12, lineHeight: 16 }}>
                {t("gym.exercise.formula")}
              </Text>
            )}
          </Card>

          <View style={{ gap: space.md }}>
            <Text variant="section" accessibilityRole="header">
              {t("gym.exercise.allSessions")}
            </Text>
            {h.sessions.length === 0 && (
              <Card>
                <Text variant="small" muted>
                  {t("gym.exercise.noSets")}
                </Text>
              </Card>
            )}
            {[...h.sessions].reverse().map((s) => (
              <Card key={s.date} style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space.md }}>
                <Text variant="small" style={{ fontFamily: font.semibold }}>
                  {cap(fmtDate(isoDay(new Date(s.date)) + "T12:00:00Z", { weekday: "short", day: "numeric", month: "short" }))}
                </Text>
                <Text variant="small" muted style={{ flex: 1, textAlign: "right" }}>
                  {s.sets
                    .filter((x) => !x.is_warmup)
                    .map((x) => `${fmtNum(Number(x.weight_kg), 2)}×${x.reps}`)
                    .join(" · ")}
                </Text>
              </Card>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}
