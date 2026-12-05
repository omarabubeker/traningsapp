import { useEffect, useState } from "react";
import { Modal, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Confetti } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import type { Celebration } from "@shared/overview";
import { formatTime } from "@shared/goalDef";
import { radius, space, useTheme } from "@/theme";
import { Button } from "./Button";
import { IconBadge } from "./IconBadge";
import { Text } from "./Text";

// Det som redan firats sparas på telefonen, så att varje sak bara firas en gång.
const STORE = "firat";

function seen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function markSeen(key: string) {
  localStorage.setItem(STORE, JSON.stringify([...seen(), key].slice(-200)));
}

function useText(c: Celebration) {
  const { t } = useTranslation();
  switch (c.kind) {
    case "milestone":
      return { title: t("home.celebrate.milestoneTitle"), text: t("home.celebrate.milestoneText", { label: c.label, done: c.done, total: c.total, goal: c.goal ?? t("home.celebrate.theGoal") }), badge: c.badge };
    case "race":
      return {
        title: t("home.celebrate.raceTitle", { title: c.title }),
        text: c.timeS ? (c.targetS ? t("home.celebrate.raceTimeTarget", { time: formatTime(c.timeS), target: formatTime(c.targetS) }) : t("home.celebrate.raceTime", { time: formatTime(c.timeS) })) : t("home.celebrate.raceNoTime"),
        badge: c.badge,
      };
    case "record":
      return { title: t("home.celebrate.recordTitle"), text: c.previous ? t("home.celebrate.recordPrevious", { label: c.label, value: c.value, previous: c.previous }) : t("home.celebrate.recordText", { label: c.label, value: c.value }) };
    case "rings":
      return { title: t("home.celebrate.ringsTitle"), text: t("home.celebrate.ringsText") };
  }
}

function Sheet({ c, onClose }: { c: Celebration; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { title, text, badge } = useText(c);
  return (
    <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", padding: space.xl }}>
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.card, borderCurve: "continuous", padding: space.xl, gap: space.lg, alignItems: "center" }}>
        {badge ? <Text style={{ fontSize: 56, lineHeight: 64 }}>{badge}</Text> : <IconBadge icon={Confetti} tone="streak" size={64} />}
        <View style={{ gap: space.sm, alignItems: "center" }}>
          <Text variant="section" style={{ textAlign: "center" }} accessibilityRole="header">
            {title}
          </Text>
          <Text muted style={{ textAlign: "center" }}>
            {text}
          </Text>
        </View>
        <Button title={t("home.celebrate.ok")} onPress={onClose} style={{ alignSelf: "stretch" }} />
      </View>
    </View>
  );
}

/** Visar det första som inte firats än, ett i taget. Varje sak firas bara en gång. */
export function Celebrate({ items }: { items: Celebration[] }) {
  // Läses en gång från telefonen; det som firas nu läggs till här och sparas.
  const [done, setDone] = useState(() => new Set(seen()));
  const current = items.find((c) => !done.has(c.key)) ?? null;

  useEffect(() => {
    if (current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [current?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!current) return null;
  const close = () => {
    markSeen(current.key);
    setDone((d) => new Set(d).add(current.key));
  };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <Sheet c={current} onClose={close} />
    </Modal>
  );
}
