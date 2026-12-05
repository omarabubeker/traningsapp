import { useTranslation } from "react-i18next";
import { User } from "phosphor-react-native";
import { Placeholder } from "@/components/Placeholder";
import { Screen } from "@/components/Screen";

export default function Profile() {
  const { t } = useTranslation();
  return (
    <Screen title={t("profile.title")}>
      <Placeholder icon={User} text={t("profile.intro")} />
    </Screen>
  );
}
