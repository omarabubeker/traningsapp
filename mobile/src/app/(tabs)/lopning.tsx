import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { ArrowsClockwise, ChartBar, Heartbeat, PersonSimpleRun, Timer, WarningCircle } from "phosphor-react-native";
import { isoDay, weekNumber, weekRange } from "@shared/dates";
import { applyOverride, formatPace, isRun } from "@shared/running";
import type { Activity } from "@shared/types";
import { matchWatchToGym } from "@shared/watchMerge";
import { ActivityItem } from "@/components/ActivityItem";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { Segmented } from "@/components/Segmented";
import { Text } from "@/components/Text";
import { TrendLine } from "@/components/TrendLine";
import { WeekBars, type WeekBar } from "@/components/WeekBars";
import { fmtNum, pl } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useHealthSync } from "@/lib/useHealthSync";
import { useLoad } from "@/lib/useLoad";
import { font, space, useTheme } from "@/theme";

const COLS = "id, sport_type, name, start_time, distance_m, distance_override_m, moving_time_s, elapsed_time_s, avg_hr, avg_pace_s_per_km, indoor, source";
const WEEKS = 16;
const DAY = 864e5;

async function loadRunning() {
  const { days } = weekRange();
  const monday = Date.parse(days[0] + "T00:00:00Z");
  const since = new Date(monday - 26 * 7 * DAY).toISOString();
  const [a, g] = await Promise.all([
    supabase.from("activities").select(COLS).is("deleted_at", null).gte("start_time", since).order("start_time", { ascending: false }),
    supabase.from("gym_sessions").select("id, started_at, ended_at").gte("started_at", since),
  ]);
  if (a.error || g.error) throw a.error ?? g.error;
  const merged = matchWatchToGym((a.data ?? []) as Activity[], g.data ?? []);
  const all = ((a.data ?? []) as Activity[])
    .filter((x) => !merged.has(x.id)) // klockans styrkepass visas på gympasset i stället
    .map(applyOverride)
    .map((x) => ({ ...x, day: isoDay(new Date(x.start_time)) }));
  const runs = all.filter((x) => isRun(x.sport_type));
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const start = monday - (WEEKS - 1 - i) * 7 * DAY;
    const ws = new Date(start).toISOString().slice(0, 10);
    const we = new Date(start + 7 * DAY).toISOString().slice(0, 10);
    const r = runs.filter((x) => x.day >= ws && x.day < we);
    return { week: weekNumber(ws), km: Math.round(r.reduce((s, x) => s + (x.distance_m ?? 0) / 1000, 0) * 10) / 10, runs: r.length, current: i === WEEKS - 1 };
  });
  const chrono = [...runs].reverse();
  // Tempo: utomhuspass och rättade löpbandspass (klockans löpbandsdistans är opålitlig).
  const pace = chrono.filter((x) => x.avg_pace_s_per_km && (!x.indoor || x.corrected) && (x.distance_m ?? 0) >= 2000).map((x) => Number(x.avg_pace_s_per_km));
  const hr = chrono.filter((x) => x.avg_hr).map((x) => Number(x.avg_hr));
  return { all, weeks, pace, hr };
}

export default function Running() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const [tab, setTab] = useState<"progress" | "sessions">("progress");
  const { data, error, loading, refreshing, refresh, reload } = useLoad(loadRunning);
  const health = useHealthSync(reload);

  const pull = useCallback(async () => {
    await Promise.all([health.sync(true), refresh()]);
  }, [health, refresh]);

  const bars: WeekBar[] = useMemo(() => (data?.weeks ?? []).map((w) => ({ label: t("run.week", { n: w.week }), km: w.km, current: w.current })), [data, t]);
  const thisWeek = data?.weeks.at(-1);
  const avg4 = data ? data.weeks.slice(-5, -1).reduce((s, w) => s + w.km, 0) / 4 : 0;

  return (
    <Screen title={t("run.title")} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={colors.muted} />}>
      {thisWeek && (
        <Text muted style={{ marginTop: -space.md }}>
          {t("run.thisWeek", { km: fmtNum(thisWeek.km), n: thisWeek.runs })}
        </Text>
      )}

      {health.state === "syncing" && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ArrowsClockwise size={16} color={colors.muted} />
          <Text variant="small" muted>
            {t("run.syncing")}
          </Text>
        </View>
      )}
      {health.state === "error" && (
        <Text variant="small" style={{ color: colors.danger }}>
          {t("run.syncError")}
        </Text>
      )}
      {health.state === "idle" && health.saved > 0 && (
        <Text variant="small" style={{ color: colors.brand }}>
          {t(pl("run.synced", health.saved), { n: health.saved })}
        </Text>
      )}

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "progress", label: t("run.tabProgress") },
          { value: "sessions", label: t("run.tabSessions") },
        ]}
      />

      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("run.loadError")} />}

      {data && tab === "progress" && (
        <>
          <Card style={{ gap: space.md }}>
            <CardHead icon={ChartBar} color={colors.run} title={t("run.kmPerWeek")} right={t("run.weeks16")} />
            <View>
              <Big value={fmtNum(thisWeek?.km ?? 0)} unit="km" />
              <Text variant="small" muted>
                {t("run.thisWeekAvg", { km: fmtNum(avg4) })}
              </Text>
            </View>
            <WeekBars data={bars} color={colors.run} />
          </Card>

          <Card style={{ gap: space.md }}>
            <CardHead icon={Timer} color={colors.run} title={t("run.pace")} />
            {data.pace.length > 0 ? (
              <>
                <View>
                  <Big value={formatPace(data.pace.at(-1)!)} unit="/km" />
                  <Text variant="small" muted>
                    {t("run.paceSub")}
                  </Text>
                </View>
                <TrendLine id="pace" values={data.pace} color={colors.run} format={formatPace} invert />
              </>
            ) : (
              <Text variant="small" muted>
                {t("run.noData")}
              </Text>
            )}
            <Text variant="small" muted style={{ fontSize: 12 }}>
              {t("run.paceFoot")}
            </Text>
          </Card>

          <Card style={{ gap: space.md }}>
            <CardHead icon={Heartbeat} color={colors.heart} title={t("run.hr")} />
            {data.hr.length > 0 ? (
              <>
                <View>
                  <Big value={String(data.hr.at(-1))} unit="bpm" />
                  <Text variant="small" muted>
                    {t("run.hrSub")}
                  </Text>
                </View>
                <TrendLine id="hr" values={data.hr} color={colors.heart} format={(v) => String(Math.round(v))} />
              </>
            ) : (
              <Text variant="small" muted>
                {t("run.noData")}
              </Text>
            )}
          </Card>
        </>
      )}

      {data && tab === "sessions" && (
        <>
          {data.all.length === 0 ? (
            <EmptyState icon={PersonSimpleRun} tone="run" title={t("run.noRuns")} text={health.available ? t("run.noRunsText") : t("run.noHealthText")} />
          ) : (
            <Card style={{ paddingVertical: space.xs }}>
              {data.all.slice(0, 50).map((a, i, list) => (
                <ActivityItem key={a.id} a={a} withDate last={i === list.length - 1} onPress={() => router.push(`/lopning/${a.id}`)} />
              ))}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

function CardHead({ icon: IconComponent, color, title, right }: { icon: typeof ChartBar; color: string; title: string; right?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <IconComponent size={16} color={color} weight="fill" />
        <Text variant="label" style={{ color }}>
          {title}
        </Text>
      </View>
      {right ? (
        <Text variant="label" muted style={{ fontSize: 12 }}>
          {right}
        </Text>
      ) : null}
    </View>
  );
}

function Big({ value, unit }: { value: string; unit: string }) {
  return (
    <Text style={{ fontFamily: font.extrabold, fontSize: 34, lineHeight: 40 }}>
      {value}
      <Text variant="label" muted>
        {" "}
        {unit}
      </Text>
    </Text>
  );
}
