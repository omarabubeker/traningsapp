import { useTranslation } from "react-i18next";
import { Barbell } from "phosphor-react-native";
import { Placeholder } from "@/components/Placeholder";
import { Screen } from "@/components/Screen";
import { useTheme } from "@/theme";

export default function Gym() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Screen title={t("gym.title")}>
      <Placeholder icon={Barbell} text={t("gym.intro")} tint={colors.gym} />
    </Screen>
  );
}
