import type { Icon } from "phosphor-react-native";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { radius, useTheme } from "@/theme";
import { Card } from "./Card";
import { Text } from "./Text";

/** Tillfälligt kort för skärmar som byggs i senare steg. */
export function Placeholder({ icon: IconComponent, text, tint }: { icon: Icon; text: string; tint?: string }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const color = tint ?? colors.brand;
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View style={{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.surface2, alignItems: "center", justifyContent: "center" }}>
        <IconComponent size={24} color={color} weight="fill" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" style={{ color }}>
          {t("common.comingSoon")}
        </Text>
        <Text variant="small" muted>
          {text}
        </Text>
      </View>
    </Card>
  );
}
