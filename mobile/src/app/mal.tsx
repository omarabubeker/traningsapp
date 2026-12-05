import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Barbell, CaretRight, ChartLineUp, Fire, FlagCheckered, Gauge, PersonSimpleRun, Target, Trophy, WarningCircle } from "phosphor-react-native";
import { weekNumber } from "@shared/dates";
import { daysTo, distanceLabel, formatTime, goalPace, raceBadge, type Goal } from "@shared/goalDef";
import { STREAK_SHARE, type RecordItem } from "@shared/goals";
import { loadGoals, type Goals } from "@shared/goalsData";
import { loadPrognos, type Prognos } from "@shared/prognosData";
import { formatPace } from "@shared/running";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { GoalEditor, type GoalMode } from "@/components/GoalEditor";
import { IconBadge } from "@/components/IconBadge";
import { Medal } from "@/components/Medal";
import { RaceResult } from "@/components/RaceResult";
import { SectionHead } from "@/components/SectionHead";
import { Text } from "@/components/Text";
import { TrendLine } from "@/components/TrendLine";
import { WeekRings } from "@/components/WeekRings";
import { fmtDate, fmtNum, pl } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, radius, space, useTheme, type Colors } from "@/theme";

async function loadAll() {
  const g = await loadGoals(supabase);
  const raceKm = g.goal?.kind === "race" && g.goal.distance_km ? Number(g.goal.distance_km) : null;
  const prognos = await loadPrognos(supabase, raceKm);
  return { g, prognos, raceKm };
}

const day = (d: string) => fmtDate(d + "T12:00:00Z", { day: "numeric", month: "short" });

/** Kort beskrivning av målet, på användarens språk. */
function useGoalSummary() {
  const { t } = useTranslation();
  return (goal: Goal) => {
    const date = goal.race_date ? fmtDate(goal.race_date + "T12:00:00Z", { day: "numeric", month: "short", year: "numeric" }) : null;
    if (goal.focus === "strength") return [t("goals.summaryStrength"), date && t("goals.summaryBy", { date })].filter(Boolean).join(" · ");
    if (goal.kind === "general") return [goal.notes, date && t("goals.summaryBy", { date })].filter(Boolean).join(" · ") || goal.title;
    return [goal.distance_km ? distanceLabel(goal.distance_km) : null, date, goal.target_time_s ? t("goals.summaryTarget", { time: formatTime(goal.target_time_s) }) : null].filter(Boolean).join(" · ");
  };
}

export default function GoalsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data, error, loading, refreshing, refresh, reload } = useLoad(loadAll);
  const [editor, setEditor] = useState<GoalMode | null>(null);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}
    >
      <Stack.Screen options={{ title: t("goals.title") }} />
      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("goals.loadError")} />}
      {data && <Content g={data.g} prognos={data.prognos} raceKm={data.raceKm} onEdit={setEditor} onSaved={reload} />}
      <GoalEditor mode={editor ?? { type: "new-primary" }} open={!!editor} onClose={() => setEditor(null)} onSaved={reload} />
    </ScrollView>
  );
}

function Content({ g, prognos, raceKm, onEdit, onSaved }: { g: Goals; prognos: Prognos; raceKm: number | null; onEdit: (m: GoalMode) => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const summary = useGoalSummary();
  const goal = g.goal;
  const days = goal ? daysTo(goal, g.today) : null;
  const pace = goal ? goalPace(goal) : null;
  const doneCount = g.milestones.filter((m) => m.day).length;
  const nextKey = g.milestones.find((m) => !m.day)?.key;
  const recent = g.weeks.filter((w) => w.total > 0).slice(-8);
  const raceOver = goal?.kind === "race" && goal.race_date && goal.race_date < g.today;

  return (
    <>
      {raceOver && <RaceResult goal={goal} onSaved={onSaved} />}

      {/* Målet */}
      <View style={{ gap: space.md }}>
        <SectionHead title={t("goals.yourGoal")} />
        {goal ? (
          <Card style={{ gap: space.lg }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
              <IconBadge icon={goal.kind === "race" ? PersonSimpleRun : goal.focus === "strength" ? Barbell : Target} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 17 }}>{goal.title}</Text>
                <Text variant="small" muted>
                  {summary(goal)}
                </Text>
              </View>
            </View>
            {goal.focus === "strength" && goal.target_kg ? (
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Fact value={`${fmtNum(Number(goal.target_kg))} kg`} unit={t("goals.targetIn", { lift: goal.exercise?.toLowerCase() ?? t("goals.theLift") })} />
                <Fact value={days !== null && days >= 0 ? String(days) : "–"} unit={days !== null ? t("goals.daysLeft") : t("goals.noEndDate")} />
              </View>
            ) : null}
            {goal.kind === "race" && (
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Fact value={days !== null && days >= 0 ? String(days) : "–"} unit={t("goals.daysLeft")} />
                <Fact value={goal.target_time_s ? formatTime(goal.target_time_s) : "–"} unit={t("goals.targetTime")} />
                <Fact value={pace ? formatPace(pace) : "–"} unit={t("goals.minPerKm")} />
              </View>
            )}
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <Button title={t("goals.edit")} variant="secondary" onPress={() => onEdit({ type: "edit", goal })} style={{ flex: 1, minHeight: 42, paddingHorizontal: 12 }} />
              <Button title={t("goals.replace")} variant="secondary" onPress={() => onEdit({ type: "new-primary", replaces: goal })} style={{ flex: 1, minHeight: 42, paddingHorizontal: 12 }} />
            </View>
          </Card>
        ) : (
          <>
            <EmptyState icon={Target} title={g.history.length ? t("goals.nextGoal") : t("goals.noGoal")} text={t("goals.noGoalText")} />
            <Button title={t("goals.setGoal")} onPress={() => onEdit({ type: "new-primary" })} />
          </>
        )}

        {g.subGoals.map((sg) => (
          <Card key={sg.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.lg }}>
            <IconBadge icon={Target} tone="run" />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.semibold }}>{sg.title}</Text>
              {sg.notes ? (
                <Text variant="small" muted numberOfLines={1}>
                  {sg.notes}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={() => onEdit({ type: "edit", goal: sg })} hitSlop={10} accessibilityRole="button">
              <Text style={{ color: colors.brand, fontFamily: font.semibold }}>{t("goals.editShort")}</Text>
            </Pressable>
          </Card>
        ))}
        <Pressable onPress={() => onEdit({ type: "new-sub" })} accessibilityRole="button" style={{ alignItems: "center", paddingVertical: space.xs }}>
          <Text style={{ color: colors.brand, fontFamily: font.semibold }}>+ {t("goals.addSub")}</Text>
        </Pressable>
      </View>

      {/* Prognos och form */}
      {(prognos.prediction || prognos.form) && (
        <View style={{ gap: space.md }}>
          <SectionHead title={t("goals.prognosis")} />
          {prognos.prediction ? (
            <PredictionCard p={prognos.prediction} targetTimeS={raceKm && prognos.prediction.km === raceKm ? (goal?.target_time_s ?? null) : null} />
          ) : raceKm ? (
            <Card>
              <Text style={{ fontFamily: font.semibold }}>{t("goals.noPrediction")}</Text>
              <Text variant="small" muted>
                {t("goals.noPredictionText")}
              </Text>
            </Card>
          ) : null}
          {prognos.form && <FormCard f={prognos.form} />}
        </View>
      )}

      {/* Vägen mot målet */}
      {goal && g.milestones.length > 0 && (
        <View style={{ gap: space.md }}>
          <SectionHead title={goal.kind === "race" || goal.focus === "strength" ? t("goals.roadTo", { title: goal.title }) : t("goals.milestones")} />
          <Card style={{ gap: space.lg }}>
            <View style={{ gap: space.sm }}>
              <CardHead icon={FlagCheckered} color={colors.brand} title={t("goals.milestones")} right={days !== null && days > 0 ? `${days} ${t("goals.daysLeft")}` : undefined} />
              <Big value={String(doneCount)} unit={t("goals.ofTotal", { total: g.milestones.length })} />
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface2, overflow: "hidden" }}>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.primary, width: `${(doneCount / g.milestones.length) * 100}%` }} />
              </View>
            </View>
            <View style={{ gap: space.md }}>
              {g.milestones.map((m) => (
                <View key={m.key} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <Medal id={`m-${m.key}`} size={44} earned={!!m.day} next={m.key === nextKey} text={m.badge} />
                  <View style={{ flex: 1 }}>
                    <Text muted={!m.day && m.key !== nextKey} style={m.key === nextKey ? { fontFamily: font.semibold } : undefined}>
                      {m.label}
                    </Text>
                    <Text variant="small" muted style={{ fontSize: 12 }}>
                      {m.detail}
                    </Text>
                  </View>
                  {m.day ? (
                    <Text variant="small" muted style={{ fontSize: 12 }}>
                      {day(m.day)}
                    </Text>
                  ) : null}
                  {m.key === nextKey && <Pill label={t("goals.next")} />}
                </View>
              ))}
            </View>
            <Text variant="small" muted style={{ fontSize: 12 }}>
              {t("goals.countedFrom", { date: fmtDate(goal.start_date + "T12:00:00Z", { day: "numeric", month: "long" }) })}
              {goal.kind === "race" ? ` ${t("goals.paceGoalsNote")}` : ""}
            </Text>
          </Card>
        </View>
      )}

      {/* Veckosvit */}
      <View style={{ gap: space.md }}>
        <SectionHead title={t("goals.streakTitle")} />
        <Card style={{ gap: space.lg }}>
          {g.rings && <WeekRings rings={g.rings} />}
          <View style={[{ flexDirection: "row", alignItems: "center", gap: space.lg }, g.rings && { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.lg }]}>
            <Fire size={44} weight={g.streak.current > 0 ? "fill" : "duotone"} color={g.streak.current > 0 ? colors.streak : colors.muted} />
            <View style={{ gap: 2 }}>
              <Big value={String(g.streak.current)} unit={t(pl("goals.weeksInRow", g.streak.current))} />
              <Text variant="small" muted style={{ fontSize: 12 }}>
                {g.streak.current > 0 ? t(pl("goals.bestStreak", g.streak.best), { n: g.streak.best }) : t("home.streakStart")}
              </Text>
            </View>
          </View>
          {recent.length > 0 && (
            <View style={{ flexDirection: "row", gap: 6 }}>
              {recent.map((w) => {
                const ok = w.done / w.total >= STREAK_SHARE;
                return (
                  <View key={w.weekStart} style={{ flex: 1, gap: 4, alignItems: "center" }}>
                    <View style={{ height: 36, alignSelf: "stretch", borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: ok ? colors.brand + "33" : colors.surface2 }}>
                      <Text style={{ fontSize: 11, fontFamily: font.semibold, color: ok ? colors.brand : colors.muted, fontVariant: ["tabular-nums"] }}>{Math.round((w.done / w.total) * 100)}%</Text>
                    </View>
                    <Text muted style={{ fontSize: 10 }}>
                      {t("run.week", { n: weekNumber(w.weekStart) })}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
          <Text variant="small" muted style={{ fontSize: 12 }}>
            {t("goals.streakFoot")}
          </Text>
        </Card>
      </View>

      {g.history.length > 0 && (
        <View style={{ gap: space.md }}>
          <SectionHead title={t("goals.history")} />
          <Card style={{ paddingVertical: space.xs }}>
            {g.history.map((h, i) => (
              <Row key={h.id} last={i === g.history.length - 1}>
                {h.kind === "race" && h.distance_km ? <Medal id={`h-${h.id}`} size={44} text={raceBadge(h.distance_km)} /> : <IconBadge icon={Trophy} tone="gym" />}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: font.semibold }}>{h.title}</Text>
                  <Text variant="small" muted style={{ fontSize: 12 }}>
                    {[h.completed_at ? day(h.completed_at) : null, h.target_time_s ? t("goals.summaryTarget", { time: formatTime(h.target_time_s) }) : null].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                {h.result_time_s ? <Text style={{ fontFamily: font.bold, fontSize: 17, fontVariant: ["tabular-nums"] }}>{formatTime(h.result_time_s)}</Text> : null}
              </Row>
            ))}
          </Card>
        </View>
      )}

      <Records title={t("goals.recordsRun")} items={g.records.filter((r) => r.group === "run")} onOpen={(href) => router.push(href as `/lopning/${string}`)} />
      <Records title={t("goals.recordsGym")} items={g.records.filter((r) => r.group === "gym")} />
    </>
  );
}

function PredictionCard({ p, targetTimeS }: { p: NonNullable<Prognos["prediction"]>; targetTimeS: number | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const first = p.trend[0];
  const change = first && p.trend.length > 1 ? p.timeS - first.timeS : null;
  const gap = targetTimeS ? p.timeS - targetTimeS : null;
  const mins = (s: number) => Math.max(1, Math.round(Math.abs(s) / 60));
  const from = { day: day(p.from.day), km: fmtNum(p.from.km), time: formatTime(p.from.timeS) };
  return (
    <Card style={{ gap: space.md }}>
      <CardHead icon={ChartLineUp} color={colors.run} title={t("goals.prediction", { label: p.label })} right={t("goals.last8")} />
      <View style={{ gap: 2 }}>
        <Big value={formatTime(p.timeS)} />
        {gap !== null && (
          <Text variant="small" style={{ fontFamily: font.semibold, color: gap <= 0 ? colors.brand : colors.muted }}>
            {gap <= 0 ? t("goals.underTarget", { time: formatTime(targetTimeS!) }) : t("goals.fromTarget", { n: mins(gap), time: formatTime(targetTimeS!) })}
          </Text>
        )}
        {change !== null && Math.abs(change) >= 30 && (
          <Text variant="small" muted>
            {t(change < 0 ? "goals.faster" : "goals.slower", { n: mins(change), w: p.trend.length - 1 })}
          </Text>
        )}
      </View>
      {p.trend.length > 1 && <TrendLine id="prognos" values={p.trend.map((x) => x.timeS)} color={colors.run} format={formatTime} invert />}
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {p.others.map((o) => (
          <Fact key={o.label} value={o.timeS ? formatTime(o.timeS) : "–"} unit={o.label} small />
        ))}
      </View>
      <Text variant="small" muted style={{ fontSize: 12 }}>
        {p.from.label === "pass" ? t("goals.basedOnRun", from) : t("goals.basedOnBest", from)} {t("goals.predictionFoot")}
      </Text>
    </Card>
  );
}

const ZONES = [
  { key: "high", from: -45, to: -30, color: (c: Colors) => c.danger },
  { key: "building", from: -30, to: -10, color: (c: Colors) => c.gym },
  { key: "balance", from: -10, to: 5, color: (c: Colors) => c.run },
  { key: "fresh", from: 5, to: 25, color: (c: Colors) => c.brand },
] as const;
const ZONE_LABEL = { high: "zoneHigh", building: "zoneBuilding", balance: "zoneBalance", fresh: "zoneFresh" } as const;

function FormCard({ f }: { f: NonNullable<Prognos["form"]> }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const lo = ZONES[0].from;
  const hi = ZONES.at(-1)!.to;
  const pos = (Math.min(hi, Math.max(lo, f.form)) - lo) / (hi - lo);
  const change = Math.round(f.fitnessChange);
  const key = f.state.key;
  const stateColor = ZONES.find((z) => z.key === key)!.color(colors);
  return (
    <Card style={{ gap: space.md }}>
      <CardHead icon={Gauge} color={stateColor} title={t("goals.form")} right={t(`goals.formStates.${key}`)} />
      <View style={{ gap: 6 }}>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: 16, justifyContent: "center" }}>
          <View style={{ flexDirection: "row", height: 10, gap: 2, borderRadius: 5, overflow: "hidden" }}>
            {ZONES.map((z) => (
              <View key={z.key} style={{ flex: z.to - z.from, backgroundColor: z.color(colors), opacity: z.key === key ? 1 : 0.3 }} />
            ))}
          </View>
          {width > 0 && <View style={{ position: "absolute", left: pos * width - 8, width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.text }} />}
        </View>
        <View style={{ flexDirection: "row" }}>
          {ZONES.map((z) => (
            <Text key={z.key} muted={z.key !== key} style={{ flex: z.to - z.from, textAlign: "center", fontSize: 11, fontFamily: font.semibold }}>
              {t(`goals.formStates.${ZONE_LABEL[z.key]}`)}
            </Text>
          ))}
        </View>
      </View>
      <Text>{t(`goals.formStates.${key}Text`)}</Text>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Fact value={String(Math.round(f.fitness))} unit={change ? t("goals.fitnessChange", { n: `${change > 0 ? "+" : ""}${change}` }) : t("goals.fitness")} />
        <Fact value={String(Math.round(f.fatigue))} unit={t("goals.fatigue")} />
      </View>
      {f.trend.length > 1 && <TrendLine id="fitness" values={f.trend.map((x) => x.fitness)} color={colors.brand} format={(v) => String(Math.round(v))} height={90} />}
      <Text variant="small" muted style={{ fontSize: 12 }}>
        {t("goals.formFoot")}
      </Text>
    </Card>
  );
}

function Records({ title, items, onOpen }: { title: string; items: RecordItem[]; onOpen?: (href: string) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (!items.length) return null;
  return (
    <View style={{ gap: space.md }}>
      <SectionHead title={title} />
      <Card style={{ paddingVertical: space.xs }}>
        {items.map((r, i) => {
          const body = (
            <>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ flexShrink: 1 }}>{r.label}</Text>
                  {r.isNew && <Pill label={t("goals.newBadge")} color={colors.gym} />}
                </View>
                <Text variant="small" muted style={{ fontSize: 12 }}>
                  {day(r.day)}
                  {r.previous ? ` · ${t("goals.previously", { value: r.previous })}` : ""}
                </Text>
              </View>
              <Text style={{ fontFamily: font.semibold, fontVariant: ["tabular-nums"] }}>{r.value}</Text>
              {r.href && onOpen ? <CaretRight size={14} color={colors.muted} /> : null}
            </>
          );
          const last = i === items.length - 1;
          return r.href && onOpen ? (
            <Pressable key={r.key} onPress={() => onOpen(r.href!)} accessibilityRole="button">
              {({ pressed }) => (
                <Row last={last} style={{ opacity: pressed ? 0.6 : 1 }}>
                  {body}
                </Row>
              )}
            </Pressable>
          ) : (
            <Row key={r.key} last={last}>
              {body}
            </Row>
          );
        })}
      </Card>
    </View>
  );
}

function Row({ children, last, style }: { children: React.ReactNode; last?: boolean; style?: object }) {
  const { colors } = useTheme();
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line }, style]}>{children}</View>;
}

function Fact({ value, unit, small }: { value: string; unit: string; small?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, borderRadius: 16, backgroundColor: colors.surface2, paddingHorizontal: space.md, paddingVertical: 10 }}>
      <Text style={{ fontFamily: font.extrabold, fontSize: small ? 17 : 22, fontVariant: ["tabular-nums"] }}>{value}</Text>
      <Text muted style={{ fontSize: 12, fontFamily: font.semibold }} numberOfLines={2}>
        {unit}
      </Text>
    </View>
  );
}

function Pill({ label, color }: { label: string; color?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: color ?? colors.surface2 }}>
      <Text style={{ fontSize: 11, fontFamily: font.semibold, color: color ? "#1a1208" : colors.text }}>{label}</Text>
    </View>
  );
}

function CardHead({ icon: IconComponent, color, title, right }: { icon: typeof Gauge; color: string; title: string; right?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 }}>
        <IconComponent size={16} color={color} weight="fill" />
        <Text variant="label" style={{ color, flexShrink: 1 }} numberOfLines={1}>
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

function Big({ value, unit }: { value: string; unit?: string }) {
  return (
    <Text style={{ fontFamily: font.extrabold, fontSize: 34, lineHeight: 40, fontVariant: ["tabular-nums"] }}>
      {value}
      {unit ? (
        <Text variant="label" muted>
          {" "}
          {unit}
        </Text>
      ) : null}
    </Text>
  );
}
