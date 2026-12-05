import { useTranslation } from "react-i18next";
import { ChatCircleDots } from "phosphor-react-native";
import { Placeholder } from "@/components/Placeholder";
import { Screen } from "@/components/Screen";

export default function Coach() {
  const { t } = useTranslation();
  return (
    <Screen title={t("coach.title")}>
      <Placeholder icon={ChatCircleDots} text={t("coach.intro")} />
    </Screen>
  );
}
