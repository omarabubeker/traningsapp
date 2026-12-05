import { useTranslation } from "react-i18next";
import { User } from "phosphor-react-native";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Placeholder } from "@/components/Placeholder";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { signOut, useAuth } from "@/lib/auth";

export default function Profile() {
  const { t } = useTranslation();
  const { session } = useAuth();
  return (
    <Screen title={t("profile.title")}>
      <Placeholder icon={User} text={t("profile.intro")} />
      <Card>
        <Text variant="small" muted>
          {t("auth.signedInAs", { email: session?.user.email ?? "" })}
        </Text>
        <Button variant="secondary" title={t("auth.signOut")} onPress={signOut} />
      </Card>
    </Screen>
  );
}
