import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Flag } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import { parseTime, type Goal } from "@shared/goalDef";
import { supabase } from "@/lib/supabase";
import { space, useTheme } from "@/theme";
import { Button } from "./Button";
import { Card } from "./Card";
import { Text } from "./Text";
import { TextField } from "./TextField";

/** Efter loppdagen: fyll i sluttiden (eller markera att loppet inte blev av). */
export function RaceResult({ goal, onSaved }: { goal: Goal; onSaved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(skip = false) {
    const sec = parseTime(time);
    if (!skip && !sec) return Alert.alert(t("goals.result.badTime"));
    setBusy(true);
    const { error } = await supabase
      .from("goals")
      .update(skip ? { status: "archived" } : { status: "completed", result_time_s: sec, completed_at: goal.race_date })
      .eq("id", goal.id);
    setBusy(false);
    if (error) return Alert.alert(t("goals.result.error"));
    onSaved();
  }

  return (
    <Card style={{ gap: space.md, borderColor: colors.brand }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Flag size={16} color={colors.brand} weight="fill" />
        <Text variant="label" style={{ color: colors.brand, flexShrink: 1 }}>
          {t("goals.result.title", { title: goal.title })}
        </Text>
      </View>
      <Text variant="small" muted>
        {t("goals.result.text")}
      </Text>
      <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <TextField label={t("goals.result.label")} value={time} onChangeText={setTime} placeholder={t("goals.result.placeholder")} keyboardType="numbers-and-punctuation" />
        </View>
        <Button title={t("goals.result.save")} onPress={() => save()} loading={busy} style={{ minHeight: 50, paddingHorizontal: 20 }} />
      </View>
      <Pressable onPress={() => save(true)} disabled={busy} accessibilityRole="button" hitSlop={8}>
        <Text variant="small" muted>
          {t("goals.result.skip")}
        </Text>
      </Pressable>
    </Card>
  );
}
