import type { Icon } from "phosphor-react-native";
import { View } from "react-native";
import { useTheme, type Colors } from "@/theme";

export type Tone = "brand" | "run" | "gym" | "streak" | "heart";

/** Färgen för en ton (brand, run, gym …). */
export const toneColor = (colors: Colors, tone: Tone) => colors[tone];

/** Rund ikon i en färgad, svag bakgrund (som webbens IconBadge). */
export function IconBadge({ icon: IconComponent, tone = "brand", size = 40 }: { icon: Icon; tone?: Tone; size?: number }) {
  const { colors } = useTheme();
  const color = toneColor(colors, tone);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + "26", alignItems: "center", justifyContent: "center" }}>
      <IconComponent size={size * 0.55} color={color} weight="fill" />
    </View>
  );
}
