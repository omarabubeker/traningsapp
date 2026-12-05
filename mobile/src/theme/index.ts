import { useColorScheme } from "react-native";
import { dark, light, type Colors } from "./colors";

export type { Colors };

/** Typskala, samma steg som webben (h-page, h-section …). */
export const font = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  extrabold: "Inter_800ExtraBold",
};

export const radius = { card: 22, pill: 999, field: 12 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

/**
 * Appens färger efter telefonens läge (ljust/mörkt). Eget val under Profil kommer senare;
 * då läggs det till här så att resten av appen inte behöver ändras.
 */
export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  return { colors: isDark ? dark : light, isDark };
}
