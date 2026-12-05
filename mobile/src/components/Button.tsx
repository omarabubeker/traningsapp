import { ActivityIndicator, Pressable, type PressableProps } from "react-native";
import { font, radius, useTheme } from "@/theme";
import { Text } from "./Text";

type Variant = "primary" | "secondary" | "plain";

/** Knapp i appens stil: lime (primary), grå (secondary) eller bara text (plain). */
export function Button({ title, variant = "primary", loading, disabled, style, ...rest }: PressableProps & { title: string; variant?: Variant; loading?: boolean }) {
  const { colors } = useTheme();
  const off = disabled || loading;
  const bg = variant === "primary" ? colors.primary : variant === "secondary" ? colors.surface2 : "transparent";
  const fg = variant === "primary" ? colors.onPrimary : variant === "secondary" ? colors.text : colors.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      {...rest}
      style={(state) => [
        {
          minHeight: 50,
          borderRadius: radius.pill,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 8,
          paddingHorizontal: 20,
          opacity: off ? 0.5 : state.pressed ? 0.8 : 1,
        },
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {loading && <ActivityIndicator color={fg} />}
      <Text style={{ color: fg, fontFamily: font.semibold, fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}
