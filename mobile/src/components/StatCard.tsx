import type { ReactNode } from "react";
import type { Icon } from "phosphor-react-native";
import { View } from "react-native";
import { useTheme } from "@/theme";
import { toneColor, type Tone } from "./IconBadge";
import { PressableCard } from "./PressableCard";
import { Text } from "./Text";

/** Litet kort med en siffra: rubrik med ikon, värde + enhet, valfri undertext eller graf. */
export function StatCard({ icon: IconComponent, tone, title, value, unit, sub, children, onPress }: { icon: Icon; tone: Tone; title: string; value: string | number; unit: string; sub?: string; children?: ReactNode; onPress?: () => void }) {
  const { colors } = useTheme();
  const color = toneColor(colors, tone);
  return (
    <PressableCard onPress={onPress} disabled={!onPress} style={{ flex: 1, minHeight: 132 }} accessibilityLabel={`${title}: ${value} ${unit}${sub ? `. ${sub}` : ""}`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <IconComponent size={16} color={color} weight="fill" />
        <Text variant="label" style={{ color }}>
          {title}
        </Text>
      </View>
      <Text variant="page" style={{ fontSize: 26, lineHeight: 30 }}>
        {value}
        <Text variant="label" muted>
          {" "}
          {unit}
        </Text>
      </Text>
      {sub ? (
        <Text variant="small" muted numberOfLines={2}>
          {sub}
        </Text>
      ) : null}
      {children}
    </PressableCard>
  );
}
