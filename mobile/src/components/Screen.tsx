import type { ReactElement, ReactNode } from "react";
import { Platform, ScrollView, type RefreshControlProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space, useTheme } from "@/theme";
import { Text } from "./Text";

/** En flikskärm: rubrik överst och innehåll som skrollar bakom flikraden. */
export function Screen({ title, children, refreshControl }: { title: string; children: ReactNode; refreshControl?: ReactElement<RefreshControlProps> }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // iOS flyttar innehållet förbi statusraden och flikraden själv (contentInsetAdjustmentBehavior).
  const top = Platform.OS === "ios" ? space.sm : insets.top + space.lg;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={refreshControl}
      contentContainerStyle={{ paddingTop: top, paddingHorizontal: space.lg, paddingBottom: Platform.OS === "ios" ? space.xxl : insets.bottom + space.xxl, gap: space.lg }}
    >
      <Text variant="page" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </ScrollView>
  );
}
