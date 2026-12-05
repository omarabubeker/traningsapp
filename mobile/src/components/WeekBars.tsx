import { View } from "react-native";
import { useTheme } from "@/theme";
import { Text } from "./Text";

export type WeekBar = { label: string; km: number; current: boolean };

/** Km per vecka som staplar; innevarande vecka i färg, etikett var fjärde vecka. */
export function WeekBars({ data, color }: { data: WeekBar[]; color: string }) {
  const { colors } = useTheme();
  const max = Math.max(...data.map((d) => d.km), 1);
  return (
    <View style={{ gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ height: 120, flexDirection: "row", alignItems: "flex-end", gap: 4 }}>
        {data.map((d, i) => (
          <View key={i} style={{ flex: 1, height: d.km > 0 ? `${Math.max(4, (d.km / max) * 100)}%` : 2, borderRadius: 3, backgroundColor: d.current ? color : colors.muted, opacity: d.current ? 1 : d.km > 0 ? 0.35 : 0.15 }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 4 }}>
        {data.map((d, i) => (
          <Text key={i} variant="label" muted numberOfLines={1} style={{ flex: 1, fontSize: 10, lineHeight: 12, textAlign: "center", opacity: (data.length - 1 - i) % 4 === 0 ? 1 : 0 }}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
