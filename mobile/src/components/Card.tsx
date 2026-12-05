import { View, type ViewProps } from "react-native";
import { radius, space, useTheme } from "@/theme";

/** Kort för listor och sektioner, som webbens `card`. */
export function Card({ style, ...rest }: ViewProps) {
  const { colors, isDark } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.card,
          borderCurve: "continuous",
          borderWidth: 1,
          borderColor: colors.line,
          padding: space.xl,
          gap: space.sm,
        },
        !isDark && { boxShadow: "0 1px 2px rgba(18, 20, 16, 0.05)" },
        style,
      ]}
    />
  );
}
