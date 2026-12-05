import { useState } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, View } from "react-native";
import type { Icon } from "phosphor-react-native";
import { Barbell, CalendarDots, ChatCircleText, Check, Gauge, Lightning, Moon, PersonSimpleRun, Watch } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import { addDaysIso, type ItemStatus } from "@shared/plan";
import { mondayOf } from "@shared/planData";
import { formatPace } from "@shared/running";
import type { PlanItem } from "@shared/types";
import { api } from "@/lib/api";
import { cap, fmtDate, fmtNum, pl } from "@/lib/format";
import { font, radius, space, useTheme } from "@/theme";
import { Card } from "./Card";
import { IconBadge, type Tone } from "./IconBadge";
import { Text } from "./Text";

type Target = {
  distance_km?: number | null;
  duration_min?: number | null;
  intensity?: string | null;
  exercises?: { name: string; sets: number; reps: string; weight_kg: number | null }[];
};

const KIND: Record<Exclude<PlanItem["kind"], "rest">, { icon: Icon; tone: Tone }> = {
  run: { icon: PersonSimpleRun, tone: "run" },
  gym: { icon: Barbell, tone: "gym" },
  other: { icon: Lightning, tone: "streak" },
};

const dayName = (d: string, opts: Intl.DateTimeFormatOptions) => cap(fmtDate(d + "T12:00:00Z", opts));

/** Ett pass i veckoplanen, som webbens PlanItemCard: mål, övningar, coachens kommentar och Flytta. */
export function PlanItemCard({ item, status, doneDay, doneKm, doneTimeS, today, onMoved }: { item: PlanItem; status: ItemStatus; doneDay?: string; doneKm?: number | null; doneTimeS?: number | null; today: string; onMoved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [moving, setMoving] = useState(false);
  const tg = (item.target ?? {}) as Target;

  if (item.kind === "rest") {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.card, borderWidth: 1, borderStyle: "dashed", borderColor: colors.line, paddingHorizontal: space.lg, paddingVertical: 14 }}>
        <Moon size={22} color={colors.muted} weight="duotone" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.semibold }}>{item.title}</Text>
          {item.description ? (
            <Text variant="small" muted numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  const { icon, tone } = KIND[item.kind];
  const moved = status === "done" && doneDay && doneDay !== item.date ? fmtDate(doneDay + "T12:00:00Z", { weekday: "short" }) : undefined;
  const nEx = tg.exercises?.length ?? 0;
  const stats = [
    tg.distance_km ? { v: fmtNum(tg.distance_km), u: "km" } : null,
    tg.duration_min ? { v: String(tg.duration_min), u: "min" } : null,
    nEx ? { v: String(nEx), u: t(pl("coach.planScreen.exercises", nEx)) } : null,
  ].filter((x): x is { v: string; u: string } => !!x);
  const moveDays = Array.from({ length: 7 }, (_, i) => addDaysIso(mondayOf(item.date), i)).filter((d) => d >= today && d !== item.date);
  const canMove = status !== "done" && moveDays.length > 0;

  async function moveTo(to: string) {
    setMoving(true);
    const res = await api("/api/plan/flytta", { method: "POST", body: JSON.stringify({ id: item.id, date: to }) }).catch(() => null);
    setMoving(false);
    if (!res?.ok) return Alert.alert(t("coach.planScreen.moveError"));
    onMoved();
  }

  function pickDay() {
    const labels = moveDays.map((d) => (d === today ? t("coach.planScreen.today") : dayName(d, { weekday: "long", day: "numeric", month: "short" })));
    const title = t("coach.planScreen.moveTitle", { title: item.title });
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions({ title, message: t("coach.planScreen.moveText"), options: [...labels, t("coach.cancel")], cancelButtonIndex: labels.length }, (i) => {
        if (i < labels.length) moveTo(moveDays[i]);
      });
    } else {
      Alert.alert(title, t("coach.planScreen.moveText"), [...labels.slice(0, 2).map((l, i) => ({ text: l, onPress: () => moveTo(moveDays[i]) })), { text: t("coach.cancel"), style: "cancel" as const }]);
    }
  }

  const borderColor = status === "today" ? colors.brand : status === "done" ? colors.brand + "55" : colors.line;
  return (
    <Card style={{ gap: space.md, borderColor }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
        <IconBadge icon={icon} tone={tone} />
        <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 17, lineHeight: 22 }}>{item.title}</Text>
        <StatusPill status={status} moved={moved} />
      </View>

      {stats.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.xl }}>
          {stats.map((s) => (
            <Text key={s.u} style={{ fontFamily: font.extrabold, fontSize: 22 }}>
              {s.v}
              <Text variant="label" muted>
                {" "}
                {s.u.toUpperCase()}
              </Text>
            </Text>
          ))}
        </View>
      )}

      {status === "done" && doneKm ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 16, backgroundColor: colors.brand + "1a", paddingHorizontal: space.md, paddingVertical: space.sm }}>
          <Check size={16} color={colors.brand} weight="bold" />
          <Text variant="small" style={{ color: colors.brand, fontFamily: font.semibold }}>
            {t("coach.planScreen.did", { km: fmtNum(doneKm, 2) })}
            {doneTimeS ? ` · ${formatPace(doneTimeS / doneKm)}/km` : ""}
          </Text>
        </View>
      ) : null}

      {tg.intensity ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Gauge size={18} color={colors.muted} weight="duotone" />
          <Text variant="small" style={{ flex: 1 }}>
            {tg.intensity}
          </Text>
        </View>
      ) : null}

      {nEx > 0 && (
        <View style={{ borderRadius: 16, backgroundColor: colors.surface2 }}>
          {tg.exercises!.map((e, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.md, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.gym + "26", alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 12, fontFamily: font.bold, color: colors.gym }}>{i + 1}</Text>
              </View>
              <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 15 }}>{e.name}</Text>
              <View style={{ alignItems: "flex-end" }}>
                <Text variant="small" style={{ fontFamily: font.bold }}>
                  {e.sets} × {e.reps}
                </Text>
                {e.weight_kg ? (
                  <Text muted style={{ fontSize: 12 }}>
                    {fmtNum(e.weight_kg)} kg
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}

      {item.description ? (
        <View style={{ flexDirection: "row", gap: 10, borderRadius: 16, backgroundColor: colors.surface2, padding: space.md }}>
          <ChatCircleText size={18} color={colors.brand} weight="duotone" />
          <Text variant="small" muted style={{ flex: 1 }}>
            {item.description}
          </Text>
        </View>
      ) : null}

      {(item.watch_event_id || canMove) && (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {item.watch_event_id ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Watch size={18} color={colors.muted} weight="duotone" />
              <Text variant="small" muted>
                {t("coach.planScreen.watch")}
              </Text>
            </View>
          ) : (
            <View />
          )}
          {canMove && (
            <Pressable onPress={pickDay} disabled={moving} hitSlop={8} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 6, opacity: moving ? 0.5 : 1 }}>
              <CalendarDots size={18} color={colors.brand} weight="duotone" />
              <Text variant="small" style={{ color: colors.brand, fontFamily: font.semibold }}>
                {t("coach.planScreen.move")}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </Card>
  );
}

function StatusPill({ status, moved }: { status: ItemStatus; moved?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (status === "upcoming" || status === "rest") return null;
  const style = {
    done: { bg: colors.brand + "26", fg: colors.brand },
    today: { bg: colors.primary, fg: colors.onPrimary },
    pending: { bg: colors.gym + "26", fg: colors.gym },
    missed: { bg: colors.danger + "26", fg: colors.danger },
  }[status];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.pill, backgroundColor: style.bg, paddingHorizontal: 10, paddingVertical: 4 }}>
      {status === "done" && <Check size={12} color={style.fg} weight="bold" />}
      <Text style={{ fontSize: 12, fontFamily: font.bold, color: style.fg }}>
        {t(`coach.planScreen.${status}`)}
        {moved ? ` ${moved}` : ""}
      </Text>
    </View>
  );
}
