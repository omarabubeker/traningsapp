import { Pressable } from "react-native";
import { font, radius, useTheme } from "@/theme";
import { Text } from "./Text";

/** Valbar knapp i en rad (distans, övning …). */
export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={({ pressed }) => ({ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? "transparent" : colors.line, backgroundColor: on ? colors.primary : pressed ? colors.surface2 : "transparent", paddingHorizontal: 14, paddingVertical: 9 })}
    >
      <Text variant="small" style={{ fontFamily: font.semibold, color: on ? colors.onPrimary : colors.muted }}>
        {label}
      </Text>
    </Pressable>
  );
}
