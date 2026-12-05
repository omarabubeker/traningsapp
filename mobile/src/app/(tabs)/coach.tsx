import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Brain, CalendarCheck, CaretRight, ChatCircleDots, WarningCircle } from "phosphor-react-native";
import { historySince } from "@shared/coachConversation";
import { weekNumber } from "@shared/dates";
import { loadPlans } from "@shared/planData";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { IconBadge } from "@/components/IconBadge";
import { PressableCard } from "@/components/PressableCard";
import { Screen } from "@/components/Screen";
import { SectionHead } from "@/components/SectionHead";
import { Text } from "@/components/Text";
import { TodayCard } from "@/components/TodayCard";
import { coachStatus, QUICK, runWeekly } from "@/lib/coach";
import { fmtDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, radius, space, useTheme } from "@/theme";

async function loadCoach() {
  const [plans, status, { data: last }] = await Promise.all([
    loadPlans(supabase),
    coachStatus().catch(() => null),
    supabase.from("coach_messages").select("role, content, created_at").gte("created_at", historySince()).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const l = last as { role: string; content: string; created_at: string } | null;
  // Ett samtal räknas som pågående i 12 timmar (som på servern).
  const recent = !!l && Date.now() - Date.parse(l.created_at) < 12 * 3600e3;
  return { ...plans, status, last: l, recent };
}

/** Coach-fliken: chatten, veckoavstämningen, veckans plan och coachens minne. */
export default function Coach() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const { data, error, loading, refreshing, refresh, reload } = useLoad(loadCoach);
  const [weeklyBusy, setWeeklyBusy] = useState(false);

  const status = data?.status;
  const offline = status ? !status.configured : false;
  const resets = status ? fmtDate(status.resetsOn + "T12:00:00Z", { day: "numeric", month: "long" }) : "";
  const plan = data?.plans.find((p) => p.items.some((i) => i.date >= data.today)) ?? data?.plans[0];
  const work = plan?.items.filter((i) => i.kind !== "rest") ?? [];
  const todayItems = plan?.items.filter((i) => i.date === data?.today) ?? [];
  const recent = data?.recent;

  function weekly() {
    Alert.alert(t("coach.weeklyTitle"), t("coach.weeklyText"), [
      { text: t("coach.cancel"), style: "cancel" },
      {
        text: t("coach.weeklyRun"),
        onPress: async () => {
          setWeeklyBusy(true);
          try {
            await runWeekly();
            await reload();
            router.push("/plan");
          } catch {
            Alert.alert(t("coach.weeklyError"));
          } finally {
            setWeeklyBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <Screen title={t("coach.title")} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}>
      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("coach.loadError")} />}

      {data && (
        <>
          {offline && (
            <Text variant="small" style={{ color: colors.danger }}>
              {t("coach.notConfigured")}
            </Text>
          )}

          {/* Chatten */}
          <Card style={{ gap: space.md }}>
            <Pressable onPress={() => router.push("/chatt")} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <IconBadge icon={ChatCircleDots} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.semibold }}>{recent ? t("coach.continueChat") : t("coach.chatTitle")}</Text>
                <Text variant="small" muted numberOfLines={2}>
                  {recent ? data.last!.content.replace(/[*#]/g, "") : t("coach.chatText")}
                </Text>
              </View>
              <CaretRight size={16} color={colors.muted} />
            </Pressable>
            {status?.quota !== "out" && !offline && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {QUICK.map((k) => (
                  <Pressable
                    key={k}
                    onPress={() => router.push({ pathname: "/chatt", params: { q: t(`coach.quick.${k}`) } })}
                    accessibilityRole="button"
                    style={({ pressed }) => ({ borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.surface, paddingHorizontal: 14, paddingVertical: 8 })}
                  >
                    <Text variant="small">{t(`coach.quick.${k}`)}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {status && status.quota !== "ok" && (
              <Text variant="small" muted>
                {t(status.quota === "low" ? "coach.quotaLow" : "coach.quotaOut", { date: resets })}
              </Text>
            )}
          </Card>

          <Button title={weeklyBusy ? t("coach.weeklyBusy") : t("coach.weekly")} loading={weeklyBusy} disabled={offline} onPress={weekly} />

          {/* Veckans plan */}
          <View style={{ gap: space.md }}>
            <SectionHead title={t("coach.plan")} link={plan ? t("coach.planScreen.title") : undefined} onPress={() => router.push("/plan")} />
            {plan ? (
              <>
                <PressableCard onPress={() => router.push("/plan")} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <IconBadge icon={CalendarCheck} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={{ fontFamily: font.semibold }}>
                      {t("coach.planWeek", { n: weekNumber(plan.week_start), done: work.filter((i) => i.status === "done").length, total: work.length })}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 3 }}>
                      {work.map((i) => (
                        <View key={i.id} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i.status === "done" ? colors.brand : colors.surface2 }} />
                      ))}
                    </View>
                  </View>
                  <CaretRight size={16} color={colors.muted} />
                </PressableCard>
                {todayItems.map((it) => (
                  <TodayCard key={it.id} item={it} onPress={() => router.push("/plan")} />
                ))}
              </>
            ) : (
              <EmptyState icon={CalendarCheck} title={t("coach.noPlan")} text={t("coach.noPlanText")} />
            )}
          </View>

          {/* Minnet */}
          <PressableCard onPress={() => router.push("/minne")} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <IconBadge icon={Brain} tone="heart" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.semibold }}>{t("coach.memory")}</Text>
              <Text variant="small" muted>
                {t("coach.memoryText")}
              </Text>
            </View>
            <CaretRight size={16} color={colors.muted} />
          </PressableCard>
        </>
      )}
    </Screen>
  );
}
