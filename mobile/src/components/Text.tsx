import { StyleSheet, Text as RNText, type TextProps } from "react-native";
import { font, useTheme } from "@/theme";

type Variant = "page" | "section" | "body" | "small" | "label";

const VARIANTS = {
  page: { fontFamily: font.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.56 },
  section: { fontFamily: font.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: font.semibold, fontSize: 13, lineHeight: 17 },
} as const;

/** Text med appens typsnitt och typskala. `muted` ger den gråa sekundärfärgen. */
export function Text({ variant = "body", muted, style, ...rest }: TextProps & { variant?: Variant; muted?: boolean }) {
  const { colors } = useTheme();
  // Större text än varianten utan egen radhöjd skulle klippas upptill: ge den en radhöjd som passar.
  const own = StyleSheet.flatten(style);
  const fit = own?.fontSize && !own.lineHeight && own.fontSize * 1.2 > VARIANTS[variant].lineHeight ? { lineHeight: Math.round(own.fontSize * 1.25) } : null;
  return <RNText {...rest} style={[VARIANTS[variant], { color: muted ? colors.muted : colors.text, fontVariant: ["tabular-nums"] }, style, fit]} />;
}
