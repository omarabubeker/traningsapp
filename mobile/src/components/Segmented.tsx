import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import { font, radius, useTheme } from "@/theme";
import { Text } from "./Text";

/** Två eller fler flikar i en rad (som iOS segmented control). */
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: colors.surface2, borderRadius: radius.field, padding: 3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on) return;
              Haptics.selectionAsync().catch(() => {});
              onChange(o.value);
            }}
            style={{ flex: 1, minHeight: 36, alignItems: "center", justifyContent: "center", borderRadius: radius.field - 3, backgroundColor: on ? colors.surface : "transparent", boxShadow: on ? "0 1px 3px rgba(0,0,0,0.12)" : undefined }}
          >
            <Text variant="label" style={{ fontFamily: on ? font.semibold : font.medium, color: on ? colors.text : colors.muted }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
