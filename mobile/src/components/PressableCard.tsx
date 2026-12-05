import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { radius, space, useTheme } from "@/theme";

/** Kort som går att trycka på (blir lite mörkare när det trycks). */
export function PressableCard({ style, children, ...rest }: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> }) {
  const { colors, isDark } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [
        {
          backgroundColor: pressed ? colors.surface2 : colors.surface,
          borderRadius: radius.card,
          borderCurve: "continuous",
          borderWidth: 1,
          borderColor: colors.line,
          padding: space.lg,
          gap: space.sm,
        },
        !isDark && { boxShadow: "0 1px 2px rgba(18, 20, 16, 0.05)" },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}
