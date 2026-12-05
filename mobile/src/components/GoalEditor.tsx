import { useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import type { Icon } from "phosphor-react-native";
import { Barbell, PersonSimpleRun, Target } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import { isoDay } from "@shared/dates";
import { DISTANCES, formatTime, goalPace, parseTime, type Goal } from "@shared/goalDef";
import { formatPace } from "@shared/running";
import { fmtNum } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { font, radius, space, useTheme } from "@/theme";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { DateField } from "./DateField";
import { IconBadge } from "./IconBadge";
import { Segmented } from "./Segmented";
import { Text } from "./Text";
import { TextField } from "./TextField";

export type GoalMode = { type: "edit"; goal: Goal } | { type: "new-primary"; replaces?: Goal | null } | { type: "new-sub" };
type Focus = "run" | "strength" | "general";

const DIST_KEYS = ["d5", "d10", "half", "full"] as const;
const LIFT_KEYS = ["squat", "deadlift", "bench"] as const;

/** Ark för att sätta eller ändra ett mål (lopp, styrka eller annat), som webbens GoalEditor. */
export function GoalEditor({ mode, open, onClose, onSaved }: { mode: GoalMode; open: boolean; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const heading = mode.type === "edit" ? t("goals.editor.editTitle") : mode.type === "new-sub" ? t("goals.editor.subTitle") : t("goals.editor.newTitle");
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: space.lg }}>
          <Text variant="section" accessibilityRole="header">
            {heading}
          </Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: colors.brand, fontFamily: font.semibold }}>{t("goals.editor.cancel")}</Text>
          </Pressable>
        </View>
        {/* Formuläret byggs om varje gång arket öppnas, så att det börjar från målets värden. */}
        {open && (
          <GoalForm
            mode={mode}
            onSaved={() => {
              onSaved();
              onClose();
            }}
          />
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function GoalForm({ mode, onSaved }: { mode: GoalMode; onSaved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const g = mode.type === "edit" ? mode.goal : null;
  const distLabel = (km: number) => {
    const i = DISTANCES.findIndex((d) => Math.abs(d.km - km) < 0.05);
    return i >= 0 ? t(`goals.editor.distances.${DIST_KEYS[i]}`) : `${fmtNum(km)} km`;
  };
  const lifts = LIFT_KEYS.map((k) => t(`goals.editor.lifts.${k}`));

  const [focus, setFocus] = useState<Focus | null>(mode.type === "new-sub" ? "general" : g ? (g.focus ?? (g.kind === "race" ? "run" : "general")) : null);
  const [km, setKm] = useState<number | null>(g?.distance_km ?? 42.195);
  const isCustom = !!g?.distance_km && !DISTANCES.some((d) => Math.abs(d.km - g.distance_km!) < 0.05);
  const [customKm, setCustomKm] = useState(isCustom ? fmtNum(g!.distance_km!, 3) : "");
  const [otherKm, setOtherKm] = useState(isCustom);
  const [title, setTitle] = useState(g?.title ?? "");
  const [date, setDate] = useState(g?.race_date ?? "");
  const [time, setTime] = useState(g?.target_time_s ? formatTime(g.target_time_s) : "");
  const [lift, setLift] = useState(g?.exercise && lifts.includes(g.exercise) ? g.exercise : lifts[0]);
  const [customLift, setCustomLift] = useState(g?.exercise && !lifts.includes(g.exercise) ? g.exercise : "");
  const [kg, setKg] = useState(g?.target_kg ? fmtNum(Number(g.target_kg), 2) : "");
  const [start, setStart] = useState(g?.start_date ?? isoDay());
  const [notes, setNotes] = useState(g?.notes ?? "");
  const [busy, setBusy] = useState(false);

  const distance = otherKm ? Number(customKm.replace(",", ".")) || null : km;
  const target = time.trim() ? parseTime(time) : null;
  const pace = focus === "run" && distance && target ? goalPace({ distance_km: distance, target_time_s: target }) : null;
  const exercise = (customLift.trim() || lift).trim();
  const targetKg = Number(kg.replace(",", ".")) || null;

  function pickFocus(f: Focus) {
    setFocus(f);
    if (!title && f === "run") setTitle(distLabel(km ?? 42.195));
  }
  function pickDistance(d: number) {
    setKm(d);
    setOtherKm(false);
    setCustomKm("");
    if (!title || DISTANCES.some((_, i) => t(`goals.editor.distances.${DIST_KEYS[i]}`) === title)) setTitle(distLabel(d));
  }

  async function save() {
    if (!focus) return;
    const fail = (msg: string) => Alert.alert(msg);
    const autoTitle = focus === "strength" ? `${exercise} ${kg.trim()} kg` : title.trim();
    if (focus === "strength" && (!exercise || !targetKg)) return fail(t("goals.editor.errLift"));
    if (!autoTitle.trim()) return fail(t("goals.editor.errName"));
    if (focus === "run" && !distance) return fail(otherKm ? t("goals.editor.errKm") : t("goals.editor.errDistance"));
    if (focus === "run" && !date) return fail(t("goals.editor.errDate"));
    if (focus === "run" && time.trim() && !target) return fail(t("goals.editor.errTime"));
    setBusy(true);
    const row = {
      kind: focus === "run" ? ("race" as const) : ("general" as const),
      focus,
      title: autoTitle.slice(0, 80),
      distance_km: focus === "run" ? distance : null,
      race_date: date || null,
      target_time_s: focus === "run" ? target : null,
      exercise: focus === "strength" ? exercise : null,
      target_kg: focus === "strength" ? targetKg : null,
      start_date: start,
      notes: focus === "general" ? notes.trim() || null : null,
    };
    let error;
    if (mode.type === "edit") {
      ({ error } = await supabase.from("goals").update(row).eq("id", mode.goal.id));
    } else if (mode.type === "new-primary") {
      // Det tidigare huvudmålet arkiveras (om det inte redan är avklarat).
      if (mode.replaces && mode.replaces.status === "active") {
        ({ error } = await supabase.from("goals").update({ status: "archived", is_primary: false }).eq("id", mode.replaces.id));
      }
      if (!error) ({ error } = await supabase.from("goals").insert({ ...row, is_primary: true }));
    } else {
      ({ error } = await supabase.from("goals").insert({ ...row, is_primary: false }));
    }
    setBusy(false);
    if (error) return fail(t("goals.editor.errSave"));
    onSaved();
  }

  // Första valet: vilken sorts mål
  if (!focus) {
    const opts: { v: Focus; label: string; hint: string; icon: Icon }[] = [
      { v: "run", label: t("goals.editor.focusRun"), hint: t("goals.editor.focusRunHint"), icon: PersonSimpleRun },
      { v: "strength", label: t("goals.editor.focusStrength"), hint: t("goals.editor.focusStrengthHint"), icon: Barbell },
      { v: "general", label: t("goals.editor.focusGeneral"), hint: t("goals.editor.focusGeneralHint"), icon: Target },
    ];
    return (
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md }}>
        {opts.map((o) => (
          <Pressable
            key={o.v}
            onPress={() => pickFocus(o.v)}
            accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.lg, padding: space.lg, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.surface })}
          >
            <IconBadge icon={o.icon} tone="brand" size={48} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 17 }}>{o.label}</Text>
              <Text variant="small" muted>
                {o.hint}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    );
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.lg, paddingBottom: space.xxl }}>
      {mode.type !== "new-sub" && (
        <Segmented
          value={focus}
          onChange={pickFocus}
          options={[
            { value: "run", label: t("goals.editor.tabRun") },
            { value: "strength", label: t("goals.editor.tabStrength") },
            { value: "general", label: t("goals.editor.tabGeneral") },
          ]}
        />
      )}

      {focus === "run" && (
        <>
          <View style={{ gap: 6 }}>
            <Text variant="label" muted>
              {t("goals.editor.distance")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {DISTANCES.map((d, i) => (
                <Chip key={d.km} label={t(`goals.editor.distances.${DIST_KEYS[i]}`)} on={!otherKm && km !== null && Math.abs(km - d.km) < 0.05} onPress={() => pickDistance(d.km)} />
              ))}
              <Chip label={t("goals.editor.other")} on={otherKm} onPress={() => setOtherKm(true)} />
            </View>
            {otherKm && <TextField label={t("goals.editor.otherKm")} value={customKm} onChangeText={setCustomKm} keyboardType="decimal-pad" autoFocus />}
          </View>
          <TextField label={t("goals.editor.raceName")} value={title} onChangeText={setTitle} maxLength={80} placeholder={t("goals.editor.raceNamePlaceholder")} />
          <View style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
            <DateField label={t("goals.editor.raceDate")} value={date} onChange={setDate} />
            <View style={{ flex: 1 }}>
              <TextField label={t("goals.editor.targetTime")} value={time} onChangeText={setTime} placeholder="3:59:59" keyboardType="numbers-and-punctuation" />
            </View>
          </View>
          {pace ? (
            <Text variant="small" muted style={{ marginTop: -space.sm }}>
              {t("goals.editor.paceHint", { pace: formatPace(pace) })}
            </Text>
          ) : null}
        </>
      )}

      {focus === "strength" && (
        <>
          <View style={{ gap: 6 }}>
            <Text variant="label" muted>
              {t("goals.editor.exercise")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {lifts.map((l) => (
                <Chip
                  key={l}
                  label={l}
                  on={!customLift && lift === l}
                  onPress={() => {
                    setLift(l);
                    setCustomLift("");
                  }}
                />
              ))}
            </View>
            <TextField label={t("goals.editor.otherExercise")} value={customLift} onChangeText={setCustomLift} maxLength={60} />
          </View>
          <View style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <TextField label={t("goals.editor.targetKg")} value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder="100" />
            </View>
            <DateField label={t("goals.editor.by")} value={date} onChange={setDate} optional />
          </View>
          <Text variant="small" muted style={{ fontSize: 12, marginTop: -space.sm }}>
            {t("goals.editor.oneRmNote")}
          </Text>
        </>
      )}

      {focus === "general" && (
        <>
          <TextField label={t("goals.editor.goal")} value={title} onChangeText={setTitle} maxLength={80} placeholder={t("goals.editor.goalPlaceholder")} />
          <TextField label={t("goals.editor.notes")} value={notes} onChangeText={setNotes} maxLength={500} multiline placeholder={t("goals.editor.notesPlaceholder")} style={{ minHeight: 80, paddingTop: 12, textAlignVertical: "top" }} />
          {mode.type !== "new-sub" && <DateField label={t("goals.editor.by")} value={date} onChange={setDate} optional />}
        </>
      )}

      {mode.type !== "new-sub" && (
        <View style={{ gap: 4 }}>
          <DateField label={t("goals.editor.start")} value={start} onChange={(v) => setStart(v || isoDay())} />
          <Text variant="small" muted style={{ fontSize: 12 }}>
            {t("goals.editor.startNote")}
          </Text>
        </View>
      )}

      <Button title={busy ? t("goals.editor.saving") : t("goals.editor.save")} loading={busy} onPress={save} />
    </ScrollView>
  );
}
