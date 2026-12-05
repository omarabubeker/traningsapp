import type { Icon } from "phosphor-react-native";
import { View } from "react-native";
import { Card } from "./Card";
import { IconBadge, type Tone } from "./IconBadge";
import { Text } from "./Text";

export function EmptyState({ icon, tone = "brand", title, text }: { icon: Icon; tone?: Tone; title: string; text?: string }) {
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <IconBadge icon={icon} tone={tone} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: "Inter_600SemiBold" }}>{title}</Text>
        {text ? (
          <Text variant="small" muted>
            {text}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
