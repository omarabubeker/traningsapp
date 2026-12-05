import { TextInput, View, type TextInputProps } from "react-native";
import { font, radius, useTheme } from "@/theme";
import { Text } from "./Text";

/** Textfält med etikett ovanför. */
export function TextField({ label, style, ...rest }: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" muted>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        {...rest}
        style={[
          {
            minHeight: 50,
            borderRadius: radius.field,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surface,
            color: colors.text,
            paddingHorizontal: 14,
            fontFamily: font.regular,
            fontSize: 17,
          },
          style,
        ]}
      />
    </View>
  );
}
