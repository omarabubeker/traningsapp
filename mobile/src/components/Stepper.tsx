import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { fmtNum } from "@/lib/format";
import { font, radius, useTheme } from "@/theme";
import { Text } from "./Text";

/** − värde + med stora tryckytor. Värdet går också att skriva in. */
export function Stepper({ label, value, step, min = 0, decimals = false, onChange }: { label: string; value: number; step: number; min?: number; decimals?: boolean; onChange: (n: number) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // Text som skrivs just nu; null = visa aktuellt värde.
  const [text, setText] = useState<string | null>(null);

  const commit = (raw: string) => {
    setText(null);
    const n = Number(raw.replace(",", ".").replace(/[^\d.]/g, ""));
    if (raw.trim() !== "" && Number.isFinite(n)) onChange(Math.max(min, decimals ? Math.round(n * 4) / 4 : Math.round(n)));
  };
  const bump = (d: number) => {
    Haptics.selectionAsync().catch(() => {});
    onChange(Math.max(min, Math.round((value + d) * 100) / 100));
  };

  const btn = (sign: "−" | "+", d: number, a11y: string) => (
    <Pressable onPress={() => bump(d)} accessibilityRole="button" accessibilityLabel={a11y} hitSlop={4} style={({ pressed }) => ({ width: 52, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colors.line : "transparent" })}>
      <Text style={{ fontSize: 26, lineHeight: 30, color: colors.muted }}>{sign}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text variant="label" muted style={{ textAlign: "center", fontSize: 12 }}>
        {label}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "stretch", borderRadius: radius.field, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, overflow: "hidden", minHeight: 56 }}>
        {btn("−", -step, t("gym.session.decrease", { label }))}
        <TextInput
          value={text ?? fmtNum(value, 2)}
          onChangeText={setText}
          onFocus={() => setText(fmtNum(value, 2))}
          onEndEditing={(e) => commit(e.nativeEvent.text)}
          selectTextOnFocus
          keyboardType={decimals ? "decimal-pad" : "number-pad"}
          returnKeyType="done"
          accessibilityLabel={label}
          style={{ flex: 1, minWidth: 0, textAlign: "center", fontFamily: font.semibold, fontSize: 24, color: colors.text, fontVariant: ["tabular-nums"] }}
        />
        {btn("+", step, t("gym.session.increase", { label }))}
      </View>
    </View>
  );
}
