import { View } from "react-native";
import { useTheme } from "@/theme";
import { Text } from "./Text";

/** Små staplar som i Hälsa: grå, den markerade (t.ex. idag) i färg. */
export function MiniBars({ values, highlight, color, labels }: { values: number[]; highlight: number; color: string; labels?: string[] }) {
  const { colors } = useTheme();
  const max = Math.max(...values, 0.0001);
  return (
    <View style={{ gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ height: 40, flexDirection: "row", alignItems: "flex-end", gap: 4 }}>
        {values.map((v, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              borderRadius: 3,
              height: v > 0 ? `${Math.max(12, (v / max) * 100)}%` : 3,
              backgroundColor: i === highlight ? color : colors.muted,
              opacity: i === highlight ? 1 : v > 0 ? 0.3 : 0.15,
            }}
          />
        ))}
      </View>
      {labels && (
        <View style={{ flexDirection: "row", gap: 4 }}>
          {labels.map((l, i) => (
            <Text key={i} variant="label" muted={i !== highlight} style={{ flex: 1, textAlign: "center", fontSize: 10, lineHeight: 12 }}>
              {l}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}
