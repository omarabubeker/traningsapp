import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { CalendarCheck, CaretDown, ChatCircleText, Target, WarningCircle } from "phosphor-react-native";
import { weekNumber } from "@shared/dates";
import { loadPlans, type PlanItemWithStatus, type PlanWithItems } from "@shared/planData";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { Markdown } from "@/components/Markdown";
import { PlanItemCard } from "@/components/PlanItemCard";
import { Text } from "@/components/Text";
import { fmtDate, fmtNum } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, space, useTheme } from "@/theme";

const loadPlan = () => loadPlans(supabase);

/** Veckoplanen dag för dag, som webbens /plan. */
export default function PlanScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { data, error, loading, refreshing, refresh, reload } = useLoad(loadPlan);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}
    >
      <Stack.Screen options={{ title: t("coach.planScreen.title") }} />
      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("coach.loadError")} />}
      {data && data.plans.length === 0 && (
        <>
          <EmptyState icon={CalendarCheck} title={t("coach.noPlan")} text={t("coach.noPlanText")} />
          <Button title={t("coach.planScreen.toCoach")} onPress={() => router.navigate("/coach")} />
        </>
      )}
      {data?.plans.map((p) => <Week key={p.id} plan={p} today={data.today} onChanged={reload} />)}
    </ScrollView>
  );
}

const SEG = { run: "run", gym: "gym", other: "streak" } as const;

function Week({ plan: p, today, onChanged }: { plan: PlanWithItems; today: string; onChanged: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [showReview, setShowReview] = useState(false);
  const work = p.items.filter((i) => i.kind !== "rest");
  const runs = work.filter((i) => i.kind === "run");
  const km = runs.reduce((s, i) => s + (Number((i.target as { distance_km?: number } | null)?.distance_km) || 0), 0);
  const done = work.filter((i) => i.status === "done").length;
  const days = [...new Set(p.items.map((i) => i.date))].sort();
  const byDay = (d: string) => p.items.filter((i) => i.date === d);

  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <CalendarCheck size={16} color={colors.brand} weight="fill" />
            <Text variant="label" style={{ color: colors.brand }}>
              {t("coach.planScreen.week", { n: weekNumber(p.week_start) })}
            </Text>
          </View>
          <Text variant="label" muted style={{ fontSize: 12 }}>
            {t("coach.planScreen.doneOf", { done, total: work.length })}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 4 }} accessibilityLabel={t("coach.planScreen.doneOf", { done, total: work.length })}>
          {work.map((i) => (
            <View key={i.id} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: i.status === "done" && i.kind !== "rest" ? colors[SEG[i.kind]] : colors.surface2 }} />
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Fact value={String(runs.length)} unit={t("coach.planScreen.runs")} />
          <Fact value={km ? fmtNum(Math.round(km)) : "–"} unit="km" />
          <Fact value={String(work.filter((i) => i.kind === "gym").length)} unit={t("coach.planScreen.gyms")} />
        </View>
      </Card>

      {p.focus ? (
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Target size={16} color={colors.brand} weight="fill" />
            <Text variant="label" style={{ color: colors.brand }}>
              {t("coach.planScreen.focus")}
            </Text>
          </View>
          <Text style={{ fontSize: 15, lineHeight: 22 }}>{p.focus}</Text>
        </Card>
      ) : null}

      <View>
        {days.map((d, idx) => (
          <View key={d} style={{ flexDirection: "row", gap: space.md, paddingBottom: idx < days.length - 1 ? space.lg : 0 }}>
            {idx < days.length - 1 && <View style={{ position: "absolute", top: 52, bottom: 0, left: 21, width: 1, backgroundColor: colors.line }} />}
            <DayMark day={d} today={today} items={byDay(d)} />
            <View style={{ flex: 1, gap: space.md }}>
              {byDay(d).map((it) => (
                <PlanItemCard key={it.id} item={it} status={it.status} doneDay={it.doneDay} doneKm={it.doneKm} doneTimeS={it.doneTimeS} today={today} onMoved={onChanged} />
              ))}
            </View>
          </View>
        ))}
      </View>

      {p.summary ? (
        <Card>
          <Pressable onPress={() => setShowReview((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: showReview }} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <ChatCircleText size={18} color={colors.brand} weight="duotone" />
              <Text style={{ color: colors.brand, fontFamily: font.semibold, fontSize: 15 }}>{t("coach.planScreen.review")}</Text>
            </View>
            <CaretDown size={14} color={colors.muted} weight="bold" style={{ transform: [{ rotate: showReview ? "180deg" : "0deg" }] }} />
          </Pressable>
          {showReview && (
            <View style={{ marginTop: space.sm }}>
              <Markdown text={p.summary} small />
            </View>
          )}
        </Card>
      ) : null}
    </View>
  );
}

function DayMark({ day, today, items }: { day: string; today: string; items: PlanItemWithStatus[] }) {
  const { colors } = useTheme();
  const isToday = day === today;
  const work = items.filter((i) => i.kind !== "rest");
  const allDone = work.length > 0 && work.every((i) => i.status === "done");
  const dow = fmtDate(day + "T12:00:00Z", { weekday: "short" }).replace(".", "").toUpperCase();
  return (
    <View style={{ width: 44, alignItems: "center", gap: 2, paddingTop: 6 }} accessibilityLabel={fmtDate(day + "T12:00:00Z", { weekday: "long", day: "numeric", month: "long" })}>
      <Text style={{ fontSize: 11, fontFamily: font.bold, color: isToday ? colors.brand : colors.muted }}>{dow}</Text>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: isToday ? colors.primary : allDone ? colors.brand + "26" : colors.surface2 }}>
        <Text style={{ fontSize: 15, fontFamily: font.extrabold, color: isToday ? colors.onPrimary : allDone ? colors.brand : colors.text }}>{Number(day.slice(8))}</Text>
      </View>
    </View>
  );
}

function Fact({ value, unit }: { value: string; unit: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, borderRadius: 16, backgroundColor: colors.surface2, paddingHorizontal: space.md, paddingVertical: 10 }}>
      <Text style={{ fontFamily: font.extrabold, fontSize: 22 }}>{value}</Text>
      <Text muted style={{ fontSize: 12, fontFamily: font.semibold }}>
        {unit}
      </Text>
    </View>
  );
}
