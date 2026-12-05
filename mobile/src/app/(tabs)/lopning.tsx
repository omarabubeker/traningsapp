import { useTranslation } from "react-i18next";
import { PersonSimpleRun } from "phosphor-react-native";
import { Placeholder } from "@/components/Placeholder";
import { Screen } from "@/components/Screen";
import { useTheme } from "@/theme";

export default function Running() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Screen title={t("run.title")}>
      <Placeholder icon={PersonSimpleRun} text={t("run.intro")} tint={colors.run} />
    </Screen>
  );
}
