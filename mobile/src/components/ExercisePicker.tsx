import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, TextInput, View } from "react-native";
import { MagnifyingGlass, Plus } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import type { Exercise } from "@shared/types";
import { font, radius, space, useTheme } from "@/theme";
import { Text } from "./Text";

/** Ark för att välja eller skapa övning (iOS: dras ner för att stänga). */
export function ExercisePicker({ open, exercises, onPick, onCreate, onClose }: { open: boolean; exercises: Exercise[]; onPick: (id: string) => void; onCreate: (name: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [q, setQ] = useState("");
  const query = q.trim();
  const filtered = useMemo(() => {
    const s = query.toLowerCase();
    return s ? exercises.filter((e) => e.name.toLowerCase().includes(s)) : exercises;
  }, [query, exercises]);
  const exact = exercises.some((e) => e.name.toLowerCase() === query.toLowerCase());
  const close = () => {
    setQ("");
    onClose();
  };

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg, paddingBottom: space.md }}>
          <Text variant="section" accessibilityRole="header">
            {t("gym.picker.title")}
          </Text>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: colors.brand, fontFamily: font.semibold }}>{t("gym.picker.close")}</Text>
          </Pressable>
        </View>
        <View style={{ marginHorizontal: space.lg, marginBottom: space.sm, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: radius.field, backgroundColor: colors.surface2, paddingHorizontal: 12 }}>
          <MagnifyingGlass size={18} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={t("gym.picker.search")}
            placeholderTextColor={colors.muted}
            autoCorrect={false}
            returnKeyType={query && !exact ? "done" : "search"}
            onSubmitEditing={() => query && !exact && (onCreate(query), setQ(""))}
            accessibilityLabel={t("gym.picker.search")}
            style={{ flex: 1, minHeight: 46, color: colors.text, fontFamily: font.regular, fontSize: 17 }}
          />
        </View>
        <FlatList
          data={filtered}
          keyExtractor={(e) => e.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: space.sm, paddingBottom: space.xxl }}
          ListHeaderComponent={
            query && !exact ? (
              <Pressable
                onPress={() => {
                  onCreate(query);
                  setQ("");
                }}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, padding: space.md, paddingVertical: 16, borderRadius: radius.field, backgroundColor: pressed ? colors.surface2 : "transparent" })}
              >
                <Plus size={18} color={colors.brand} weight="bold" />
                <Text style={{ color: colors.brand, fontFamily: font.semibold }}>{t("gym.picker.create", { name: query })}</Text>
              </Pressable>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                onPick(item.id);
                setQ("");
              }}
              accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.md, padding: space.md, paddingVertical: 16, borderRadius: radius.field, backgroundColor: pressed ? colors.surface2 : "transparent" })}
            >
              <Text style={{ flexShrink: 1 }}>{item.name}</Text>
              {item.muscle_group ? (
                <Text variant="small" muted>
                  {item.muscle_group}
                </Text>
              ) : null}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}
