import { useState } from "react";
import { ActivityIndicator, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Barbell, CalendarCheck, CaretRight, Fire, Flag, ListChecks, PersonSimpleRun, Target, Trophy, WarningCircle } from "phosphor-react-native";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Celebrate } from "@/components/Celebrate";
import { EmptyState } from "@/components/EmptyState";
import { GoalEditor } from "@/components/GoalEditor";
import { IconBadge } from "@/components/IconBadge";
import { MiniBars } from "@/components/MiniBars";
import { PressableCard } from "@/components/PressableCard";
import { RamadanCard } from "@/components/RamadanCard";
import { RaceResult } from "@/components/RaceResult";
import { Screen } from "@/components/Screen";
import { SectionHead } from "@/components/SectionHead";
import { StatCard } from "@/components/StatCard";
import { Text } from "@/components/Text";
import { TodayCard } from "@/components/TodayCard";
import { WeatherCard } from "@/components/WeatherCard";
import { WeekList } from "@/components/WeekList";
import { WeekRings } from "@/components/WeekRings";
import { cap, fmtDate, fmtNum, fmtTime, greetingKey, pl } from "@/lib/format";
import { useHealthSync } from "@/lib/useHealthSync";
import { useOverview } from "@/lib/useOverview";
import { font, space, useTheme } from "@/theme";

export default function Home() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { data, error, loading, refreshing, refresh, reload } = useOverview();
  // Nya pass från Apple Hälsa hämtas i bakgrunden; Översikten laddas om när något kommit.
  useHealthSync(reload);
  const [newGoal, setNewGoal] = useState(false);
  const todayRun = data?.todayItems.find((i) => i.kind === "run");
  const goal = data?.primaryGoal;
  const raceOver = goal?.kind === "race" && !!goal.race_date && goal.race_date < data!.today;

  const greeting = t(`home.greeting.${greetingKey()}`);
  const title = data?.name ? `${greeting}, ${data.name.split(" ")[0]}` : greeting;
  const dateLine = [cap(fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long" })), data?.goal?.daysLeft != null && data.goal.daysLeft > 0 ? t(pl("home.daysToGoal", data.goal.daysLeft), { n: data.goal.daysLeft, goal: data.goal.title }) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Screen title={title} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}>
      <Text muted style={{ marginTop: -space.md }}>
        {dateLine}
      </Text>

      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("home.loadError")} />}

      {data && (
        <>
          {data.activeGym && (
            <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md, borderColor: colors.gym }}>
              <IconBadge icon={Barbell} tone="gym" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: "Inter_600SemiBold" }}>{t("home.activeGym")}</Text>
                <Text variant="small" muted>
                  {t("home.startedAt", { time: fmtTime(data.activeGym.started_at) })}
                </Text>
              </View>
              <Button title={t("home.continue")} onPress={() => router.push(`/gym/${data.activeGym!.id}`)} style={{ minHeight: 40, paddingHorizontal: 16 }} />
            </Card>
          )}

          {raceOver && <RaceResult goal={goal} onSaved={reload} />}

          <RamadanCard />

          <View style={{ gap: space.md }}>
            <SectionHead title={t("home.today")} />
            {data.todayItems.length > 0 ? (
              data.todayItems.map((it) => <TodayCard key={it.id} item={it} order={data.order[it.id]} onPress={() => router.push("/plan")} />)
            ) : data.hasPlan ? (
              <EmptyState icon={CalendarCheck} title={t("home.nothingToday")} text={data.nextItem ? t("home.next", { title: data.nextItem.title }) : t("home.planDone")} />
            ) : (
              <EmptyState icon={ListChecks} title={t("home.noPlan")} text={t("home.noPlanText")} />
            )}
            {todayRun && <WeatherCard km={Number((todayRun.target as { distance_km?: number } | null)?.distance_km) || null} />}
          </View>

          <View style={{ gap: space.md }}>
            {!goal && (
              <PressableCard onPress={() => setNewGoal(true)} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <IconBadge icon={Target} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font.semibold }}>{data.hasGoalHistory ? t("goals.nextGoal") : t("goals.setGoal")}</Text>
                  <Text variant="small" muted>
                    {t("goals.setGoalText")}
                  </Text>
                </View>
                <CaretRight size={16} color={colors.muted} />
              </PressableCard>
            )}
            <SectionHead title={t("home.week")} link={t("goals.link")} onPress={() => router.push("/mal")} />
            {data.rings && (
              <Card accessibilityLabel={t("home.weekRings")}>
                <WeekRings rings={data.rings} />
              </Card>
            )}
            <View style={{ flexDirection: "row", gap: space.md }}>
              <StatCard icon={PersonSimpleRun} tone="run" title={t("home.running")} value={fmtNum(data.runKm)} unit="km" onPress={() => router.navigate("/lopning")}>
                <MiniBars values={data.kmPerDay} highlight={data.days.indexOf(data.today)} color={colors.run} labels={data.days.map((d) => fmtDate(d + "T12:00:00Z", { weekday: "narrow" }))} />
              </StatCard>
              <StatCard icon={Barbell} tone="gym" title={t("home.gym")} value={data.gymCount} unit={data.rings ? t("home.ofTotal", { total: data.rings.gym.target }) : ""} onPress={() => router.navigate("/gym")} />
            </View>
            <View style={{ flexDirection: "row", gap: space.md }}>
              <StatCard
                icon={Fire}
                tone="streak"
                title={t("home.streak")}
                value={data.streak.current}
                unit={t(pl("home.streakUnit", data.streak.current))}
                sub={data.streak.current > 0 ? t("home.streakSub") : t("home.streakStart")}
              />
              {data.milestones.total > 0 && (
                <StatCard
                  icon={Flag}
                  tone="brand"
                  title={t("home.milestone")}
                  value={data.milestones.done}
                  unit={t("home.ofTotal", { total: data.milestones.total })}
                  sub={data.milestones.next ? t("home.nextMilestone", { label: data.milestones.next }) : t("home.allDone")}
                />
              )}
            </View>
            {data.records.length > 0 && (
              <Card>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Trophy size={16} color={colors.streak} weight="fill" />
                  <Text variant="label" style={{ color: colors.streak }}>
                    {t(pl("home.newRecord", data.records.length))}
                  </Text>
                </View>
                {data.records.map((r) => (
                  <View key={r.key} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
                    <Text muted style={{ flexShrink: 1 }}>
                      {r.label}
                    </Text>
                    <Text style={{ fontFamily: "Inter_700Bold" }}>{r.value}</Text>
                  </View>
                ))}
              </Card>
            )}
          </View>

          <View style={{ gap: space.md }}>
            <SectionHead title={t("home.weekSessions")} />
            {data.week.length > 0 ? <WeekList entries={data.week} /> : <EmptyState icon={PersonSimpleRun} tone="run" title={t("home.noSessions")} />}
          </View>

          <Celebrate items={data.celebrations} />
          <GoalEditor mode={{ type: "new-primary" }} open={newGoal} onClose={() => setNewGoal(false)} onSaved={reload} />
        </>
      )}
    </Screen>
  );
}
