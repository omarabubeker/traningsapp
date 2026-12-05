import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { WarningCircle, X } from "phosphor-react-native";
import type { Memory } from "@shared/types";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";
import { fmtDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { space, useTheme } from "@/theme";

const COLS = "id, kind, content, importance, valid_until, archived, created_at";
const KINDS: Memory["kind"][] = ["preference", "goal", "injury_note", "feedback", "advice", "plan_decision"];

async function loadMemory() {
  const { data, error } = await supabase.from("coach_memory").select(COLS).eq("archived", false).order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return (data ?? []) as Memory[];
}

/** Det coachen kommer ihåg: ta bort det som inte stämmer eller lägg till något. */
export default function MemoryScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data, error, loading, refreshing, refresh, reload } = useLoad(loadMemory);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<Memory["kind"]>("preference");
  const [busy, setBusy] = useState(false);
  const day = (d: string) => fmtDate(d, { day: "numeric", month: "short" });

  async function add() {
    if (!text.trim()) return;
    setBusy(true);
    const { error: e } = await supabase.from("coach_memory").insert({ kind, content: text.trim(), importance: kind === "injury_note" || kind === "goal" ? 3 : 2 });
    setBusy(false);
    if (e) return Alert.alert(t("coach.memoryScreen.error"));
    setText("");
    reload();
  }

  function remove(m: Memory) {
    Alert.alert(t("coach.memoryScreen.removeTitle"), m.content, [
      { text: t("coach.cancel"), style: "cancel" },
      {
        text: t("coach.memoryScreen.remove"),
        style: "destructive",
        onPress: async () => {
          const { error: e } = await supabase.from("coach_memory").update({ archived: true }).eq("id", m.id);
          if (e) return Alert.alert(t("coach.memoryScreen.error"));
          reload();
        },
      },
    ]);
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl * 2 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}
    >
      <Stack.Screen options={{ title: t("coach.memory") }} />
      <Text variant="small" muted>
        {t("coach.memoryScreen.intro")}
      </Text>

      <Card style={{ gap: space.md }}>
        <TextField label={t("coach.memoryScreen.add")} value={text} onChangeText={setText} placeholder={t("coach.memoryScreen.placeholder")} multiline maxLength={500} style={{ minHeight: 72, paddingTop: 12, textAlignVertical: "top" }} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {KINDS.map((k) => (
            <Chip key={k} label={t(`coach.memoryScreen.kinds.${k}`)} on={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
        <Button title={t("coach.memoryScreen.add")} onPress={add} loading={busy} disabled={!text.trim()} />
      </Card>

      {loading && <ActivityIndicator color={colors.muted} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("coach.loadError")} />}
      {data && data.length === 0 && (
        <Text variant="small" muted>
          {t("coach.memoryScreen.empty")}
        </Text>
      )}
      {data?.map((m) => (
        <Card key={m.id} style={{ flexDirection: "row", alignItems: "flex-start", gap: space.md }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text muted style={{ fontSize: 12 }}>
              {[t(`coach.memoryScreen.kinds.${m.kind}`), day(m.created_at), m.valid_until ? t("coach.memoryScreen.validUntil", { date: day(m.valid_until + "T12:00:00Z") }) : null].filter(Boolean).join(" · ")}
            </Text>
            <Text>{m.content}</Text>
          </View>
          <Pressable onPress={() => remove(m)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("coach.memoryScreen.remove")}>
            <X size={18} color={colors.muted} />
          </Pressable>
        </Card>
      ))}
    </ScrollView>
  );
}
