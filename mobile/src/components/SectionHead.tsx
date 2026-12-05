import { Pressable, View } from "react-native";
import { CaretRight } from "phosphor-react-native";
import { useTheme } from "@/theme";
import { Text } from "./Text";

/** Rubrik för en sektion, med valfri länk till höger. */
export function SectionHead({ title, link, onPress }: { title: string; link?: string; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
      <Text variant="section" accessibilityRole="header">
        {title}
      </Text>
      {link && onPress && (
        <Pressable onPress={onPress} hitSlop={10} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
          <Text variant="label" style={{ color: colors.brand }}>
            {link}
          </Text>
          <CaretRight size={14} color={colors.brand} weight="bold" />
        </Pressable>
      )}
    </View>
  );
}
