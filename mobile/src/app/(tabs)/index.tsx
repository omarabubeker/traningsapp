import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Fire } from "phosphor-react-native";
import { formatPace } from "@shared/running";
import { Card } from "@/components/Card";
import { Placeholder } from "@/components/Placeholder";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { radius, space, useTheme } from "@/theme";

export default function Home() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Screen title={t("home.title")}>
      <View
        style={{
          borderRadius: radius.card,
          borderCurve: "continuous",
          padding: space.xl,
          gap: space.sm,
          experimental_backgroundImage: `linear-gradient(135deg, ${colors.primary}, ${colors.primary2})`,
          backgroundColor: colors.primary,
        }}
      >
        <Text variant="section" style={{ color: colors.onPrimary }}>
          {t("home.hello")}
        </Text>
        <Text style={{ color: colors.onPrimary }}>{t("home.intro")}</Text>
      </View>
      <Placeholder icon={Fire} text={t("home.intro")} tint={colors.streak} />
      {/* Visar att logiken i ../shared fungerar i appen: 27:30 på 5 km = 5:30/km. */}
      <Card>
        <Text variant="label" muted>
          {t("home.sharedDemo")}
        </Text>
        <Text variant="section">{formatPace((27 * 60 + 30) / 5)} /km</Text>
      </Card>
    </Screen>
  );
}
