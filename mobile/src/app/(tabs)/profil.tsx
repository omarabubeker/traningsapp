import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, Switch, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Heartbeat, MapPin, MoonStars, WarningCircle, X } from "phosphor-react-native";
import { ageFrom, isoDay } from "@shared/dates";
import { ramadanPeriod } from "@shared/ramadan";
import type { Profile, WeightEntry } from "@shared/types";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DateField } from "@/components/DateField";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { Segmented } from "@/components/Segmented";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";
import { TrendLine } from "@/components/TrendLine";
import { PlacePicker } from "@/components/WeatherCard";
import { savedLanguage, setLanguage } from "@/i18n";
import { api } from "@/lib/api";
import { signOut, useAuth } from "@/lib/auth";
import { fmtDate, fmtNum, fmtTime } from "@/lib/format";
import { healthAvailable } from "@/lib/health";
import { ramadanNow, saveRamadan } from "@/lib/ramadan";
import { supabase } from "@/lib/supabase";
import { pushState, registerPush, type PushState } from "@/lib/push";
import { useHealthSync } from "@/lib/useHealthSync";
import { useLoad } from "@/lib/useLoad";
import { font, space, useTheme } from "@/theme";

async function loadProfile() {
  const [{ data: profile, error }, { data: weights }, { data: sync }] = await Promise.all([
    supabase.from("profile").select("*").maybeSingle(),
    supabase.from("weight_entries").select("id, measured_on, weight_kg").order("measured_on", { ascending: false }).limit(60),
    supabase.from("sync_state").select("last_sync_at").eq("provider", "apple_health").maybeSingle(),
  ]);
  if (error) throw error;
  return {
    profile: profile as Profile | null,
    weights: (weights ?? []) as WeightEntry[],
    healthAt: (sync as { last_sync_at: string | null } | null)?.last_sync_at ?? null,
  };
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data, error, loading, refreshing, refresh, reload } = useLoad(loadProfile);

  return (
    <Screen title={t("profile.title")} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}>
      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("profile.loadError")} />}
      {data && (
        <>
          <WeightLog entries={data.weights} onChanged={reload} />
          {/* Formuläret byggs om när profilen hämtats på nytt, så att fälten visar det som är sparat. */}
          <AboutMe key={data.profile?.updated_at ?? "ny"} initial={data.profile} onSaved={reload} />
          <Settings place={data.profile?.weather_place ?? null} healthAt={data.healthAt} onChanged={reload} />
          <RamadanSettings key={`${data.profile?.ramadan_year}-${data.profile?.ramadan_offset}`} profile={data.profile} onChanged={reload} />
          <NotificationSettings weekly={data.profile?.notify_weekly ?? true} medals={data.profile?.notify_medals ?? true} />
        </>
      )}
      <Account />
    </Screen>
  );
}

function WeightLog({ entries, onChanged }: { entries: WeightEntry[]; onChanged: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [value, setValue] = useState("");
  const [date, setDate] = useState(isoDay());
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const latest = entries[0];
  const values = [...entries].reverse().slice(-30).map((w) => Number(w.weight_kg));

  async function add() {
    const kg = Number(value.replace(",", "."));
    if (!kg || kg < 20 || kg > 400) return Alert.alert(t("profile.weightError"));
    setBusy(true);
    const { error } = await supabase.from("weight_entries").upsert({ measured_on: date, weight_kg: kg }, { onConflict: "user_id,measured_on" });
    setBusy(false);
    if (error) return Alert.alert(t("profile.weightError"));
    setValue("");
    onChanged();
  }

  function remove(w: WeightEntry) {
    Alert.alert(t("profile.removeWeight"), `${fmtNum(Number(w.weight_kg))} kg`, [
      { text: t("profile.cancel"), style: "cancel" },
      {
        text: t("profile.remove"),
        style: "destructive",
        onPress: async () => {
          const { error } = await supabase.from("weight_entries").delete().eq("id", w.id);
          if (!error) onChanged();
        },
      },
    ]);
  }

  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
        <Text variant="section">{t("profile.weight")}</Text>
        {latest && (
          <Text style={{ fontFamily: font.bold, fontSize: 24 }}>
            {fmtNum(Number(latest.weight_kg))}
            <Text muted> kg</Text>
          </Text>
        )}
      </View>
      {values.length > 1 && <TrendLine id="vikt" values={values} color={colors.brand} format={(v) => fmtNum(v)} height={70} />}
      <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
        <View style={{ width: 90 }}>
          <TextField label={t("profile.kg")} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder="75,5" />
        </View>
        <DateField label={t("profile.date")} value={date} onChange={(v) => setDate(v && v <= isoDay() ? v : isoDay())} />
      </View>
      <Button title={t("profile.save")} onPress={add} loading={busy} disabled={!value.trim()} />
      {entries.length > 0 && (
        <View>
          {(showAll ? entries : entries.slice(0, 5)).map((w, i, list) => (
            <View key={w.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: i === list.length - 1 ? 0 : 1, borderBottomColor: colors.line }}>
              <Text variant="small" muted>
                {fmtDate(w.measured_on + "T12:00:00Z", { day: "numeric", month: "short", year: "numeric" })}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <Text variant="small">{fmtNum(Number(w.weight_kg))} kg</Text>
                <Pressable onPress={() => remove(w)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("profile.remove")}>
                  <X size={16} color={colors.muted} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      )}
      {entries.length > 5 && (
        <Pressable onPress={() => setShowAll((v) => !v)} accessibilityRole="button" style={{ alignItems: "center" }}>
          <Text variant="small" muted>
            {showAll ? t("profile.showFewer") : t("profile.showAll", { n: entries.length })}
          </Text>
        </Pressable>
      )}
    </Card>
  );
}

function AboutMe({ initial, onSaved }: { initial: Profile | null; onSaved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const userId = useAuth().session?.user.id;
  const [p, setP] = useState({
    display_name: initial?.display_name ?? "",
    height_cm: initial?.height_cm?.toString() ?? "",
    birth_date: initial?.birth_date ?? "",
    resting_hr: initial?.resting_hr?.toString() ?? "",
    max_hr: initial?.max_hr?.toString() ?? "",
    goals: initial?.goals ?? "",
    injuries: initial?.injuries ?? "",
  });
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const set = (k: keyof typeof p) => (v: string) => {
    setP((x) => ({ ...x, [k]: v }));
    setStatus("idle");
  };
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  const age = ageFrom(p.birth_date || null);

  async function save() {
    if (!userId) return;
    const values = [num(p.height_cm), num(p.resting_hr), num(p.max_hr)];
    if (values.some((v) => v !== null && !Number.isFinite(v))) return setStatus("error");
    setStatus("saving");
    const { error } = await supabase.from("profile").upsert({
      user_id: userId,
      display_name: p.display_name.trim() || null,
      height_cm: values[0],
      birth_date: p.birth_date || null,
      resting_hr: values[1],
      max_hr: values[2],
      goals: p.goals.trim() || null,
      injuries: p.injuries.trim() || null,
      updated_at: new Date().toISOString(),
    });
    setStatus(error ? "error" : "saved");
    if (!error) onSaved();
  }

  const multi = { multiline: true, style: { minHeight: 80, paddingTop: 12, textAlignVertical: "top" as const } };
  return (
    <Card style={{ gap: space.md }}>
      <Text variant="section">{t("profile.about")}</Text>
      <TextField label={t("profile.name")} value={p.display_name} onChangeText={set("display_name")} maxLength={40} autoComplete="given-name" textContentType="givenName" />
      <View style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          <TextField label={t("profile.height")} value={p.height_cm} onChangeText={set("height_cm")} keyboardType="decimal-pad" />
        </View>
        <DateField label={age !== null ? `${t("profile.born")} (${t("profile.age", { n: age })})` : t("profile.born")} value={p.birth_date} onChange={set("birth_date")} optional years />
      </View>
      <View style={{ flexDirection: "row", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <TextField label={t("profile.restingHr")} value={p.resting_hr} onChangeText={set("resting_hr")} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label={t("profile.maxHr")} value={p.max_hr} onChangeText={set("max_hr")} keyboardType="number-pad" />
        </View>
      </View>
      <TextField label={t("profile.goals")} value={p.goals} onChangeText={set("goals")} placeholder={t("profile.goalsPlaceholder")} maxLength={1000} {...multi} />
      <TextField label={t("profile.injuries")} value={p.injuries} onChangeText={set("injuries")} placeholder={t("profile.injuriesPlaceholder")} maxLength={1000} {...multi} />
      <Button title={status === "saving" ? t("profile.saving") : status === "saved" ? t("profile.saved") : t("profile.save")} loading={status === "saving"} onPress={save} />
      {status === "error" && (
        <Text variant="small" style={{ color: colors.danger }}>
          {t("profile.saveError")}
        </Text>
      )}
    </Card>
  );
}

function Settings({ place, healthAt, onChanged }: { place: string | null; healthAt: string | null; onChanged: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [picking, setPicking] = useState(false);
  const [lang, setLang] = useState<"auto" | "sv" | "en">(savedLanguage() ?? "auto");
  const health = useHealthSync(onChanged);

  return (
    <Card style={{ gap: space.lg }}>
      <Text variant="section">{t("profile.settings")}</Text>

      <View style={{ gap: space.sm }}>
        <Text variant="label" muted>
          {t("profile.language")}
        </Text>
        <Segmented
          value={lang}
          onChange={(v) => {
            setLang(v);
            setLanguage(v === "auto" ? null : v);
          }}
          options={[
            { value: "auto", label: t("profile.languageAuto") },
            { value: "sv", label: "Svenska" },
            { value: "en", label: "English" },
          ]}
        />
      </View>

      <Row icon={<MapPin size={22} color={colors.brand} weight="duotone" />} title={t("profile.weatherPlace")} sub={place ?? t("profile.noPlace")} action={place ? t("profile.change") : t("profile.pick")} onPress={() => setPicking(true)} />
      <PlacePicker open={picking} onClose={() => setPicking(false)} onSaved={onChanged} />

      {healthAvailable() && (
        <Row
          icon={<Heartbeat size={22} color={colors.heart} weight="duotone" />}
          title={t("profile.health")}
          sub={healthAt ? t("profile.healthLast", { date: `${fmtDate(healthAt, { day: "numeric", month: "short" })} ${fmtTime(healthAt)}` }) : t("profile.healthNever")}
          action={health.state === "syncing" ? t("profile.syncing") : t("profile.syncNow")}
          onPress={() => health.sync(true).then(onChanged)}
          busy={health.state === "syncing"}
        />
      )}
    </Card>
  );
}

/** Ramadan-läget: slås på av användaren för ett år i taget, med egen startdag (±1 dag). */
function RamadanSettings({ profile, onChanged }: { profile: Profile | null; onChanged: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const userId = useAuth().session?.user.id;
  const [offset, setOffset] = useState(profile?.ramadan_offset ?? 0);
  const period = ramadanPeriod(isoDay(new Date(ramadanNow())), offset);
  const [on, setOn] = useState(!!period && profile?.ramadan_year === period.year);
  if (!period || !userId) return null;
  const base = ramadanPeriod(isoDay(new Date(ramadanNow())), 0);
  const day = (iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => fmtDate(iso + "T12:00:00Z", opts);
  const shift = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

  async function save(patch: Parameters<typeof saveRamadan>[1], undo: () => void) {
    try {
      await saveRamadan(userId!, patch);
      onChanged();
    } catch {
      undo();
      Alert.alert(t("ramadan.saveError"));
    }
  }

  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <MoonStars size={22} color={colors.brand} weight="duotone" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.semibold }}>{t("ramadan.setting")}</Text>
          <Text variant="small" muted>
            {t(on ? "ramadan.settingOn" : "ramadan.settingOff", { start: day(period.start), end: day(period.end) })}
          </Text>
        </View>
        <Switch
          value={on}
          onValueChange={(v) => {
            setOn(v);
            save({ ramadan_year: v ? period.year : null, ramadan_asked: period.year }, () => setOn(!v));
          }}
          trackColor={{ true: colors.brand }}
          accessibilityLabel={t("ramadan.setting")}
        />
      </View>
      {on && base && (
        <View style={{ gap: space.sm }}>
          <Text variant="label" muted>
            {t("ramadan.startDay")}
          </Text>
          <Segmented
            value={String(offset) as "-1" | "0" | "1"}
            onChange={(v) => {
              const prev = offset;
              setOffset(Number(v));
              save({ ramadan_offset: Number(v) }, () => setOffset(prev));
            }}
            options={(["-1", "0", "1"] as const).map((v) => ({ value: v, label: day(shift(base.start, Number(v)), { weekday: "short", day: "numeric", month: "short" }) }))}
          />
          <Text variant="small" muted>
            {t("ramadan.startDayText")}
          </Text>
        </View>
      )}
      {on && (
        <Text variant="small" muted>
          {t("ramadan.health")}
        </Text>
      )}
    </Card>
  );
}

function NotificationSettings({ weekly, medals }: { weekly: boolean; medals: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const userId = useAuth().session?.user.id;
  const [prefs, setPrefs] = useState({ notify_weekly: weekly, notify_medals: medals });
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    pushState()
      .then(setState)
      .catch(() => setState("unavailable"));
  }, []);

  async function toggle(key: keyof typeof prefs, value: boolean) {
    if (!userId) return;
    setPrefs((p) => ({ ...p, [key]: value }));
    const { error } = await supabase.from("profile").upsert({ user_id: userId, [key]: value }, { onConflict: "user_id" });
    if (error) setPrefs((p) => ({ ...p, [key]: !value }));
  }

  async function enable() {
    setBusy(true);
    try {
      setState(await registerPush(true));
    } catch {
      Alert.alert(t("profile.pushError"));
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    const res = await api("/api/push/test", { method: "POST" }).catch(() => null);
    setBusy(false);
    Alert.alert(res?.ok ? t("profile.pushTestSent") : t("profile.pushTestError"));
  }

  const toggles = [
    { key: "notify_weekly" as const, title: t("profile.notifyWeekly"), sub: t("profile.notifyWeeklyText") },
    { key: "notify_medals" as const, title: t("profile.notifyMedals"), sub: t("profile.notifyMedalsText") },
  ];

  return (
    <Card style={{ gap: space.lg }}>
      <Text variant="section">{t("profile.notifications")}</Text>
      {toggles.map((x) => (
        <View key={x.key} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.semibold }}>{x.title}</Text>
            <Text variant="small" muted>
              {x.sub}
            </Text>
          </View>
          <Switch value={prefs[x.key]} onValueChange={(v) => toggle(x.key, v)} trackColor={{ true: colors.brand }} accessibilityLabel={x.title} />
        </View>
      ))}
      {state === "unavailable" && (
        <Text variant="small" muted>
          {t("profile.pushLater")}
        </Text>
      )}
      {state === "off" && <Button title={t("profile.pushEnable")} onPress={enable} loading={busy} />}
      {state === "denied" && (
        <View style={{ gap: space.sm }}>
          <Text variant="small" muted>
            {t("profile.pushDenied")}
          </Text>
          <Button variant="secondary" title={t("profile.openSettings")} onPress={() => Linking.openSettings()} />
        </View>
      )}
      {state === "on" && (
        <View style={{ gap: space.sm }}>
          <Text variant="small" style={{ color: colors.brand }}>
            {t("profile.pushOn")}
          </Text>
          <Button variant="secondary" title={t("profile.pushTest")} onPress={test} loading={busy} />
        </View>
      )}
    </Card>
  );
}

function Row({ icon, title, sub, action, onPress, busy }: { icon: React.ReactNode; title: string; sub: string; action: string; onPress: () => void; busy?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      {icon}
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.semibold }}>{title}</Text>
        <Text variant="small" muted>
          {sub}
        </Text>
      </View>
      <Pressable onPress={onPress} disabled={busy} hitSlop={10} accessibilityRole="button" style={{ opacity: busy ? 0.5 : 1 }}>
        <Text variant="small" style={{ color: colors.brand, fontFamily: font.semibold }}>
          {action}
        </Text>
      </Pressable>
    </View>
  );
}

function Account() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);

  function remove() {
    Alert.alert(t("profile.deleteTitle"), t("profile.deleteText"), [
      { text: t("profile.cancel"), style: "cancel" },
      {
        text: t("profile.deleteConfirm"),
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          const res = await api("/api/konto", { method: "DELETE" }).catch(() => null);
          if (!res?.ok) {
            setBusy(false);
            return Alert.alert(res?.status === 403 ? t("profile.deleteOwner") : t("profile.deleteError"));
          }
          // Kontot finns inte längre: logga ut lokalt (appen går då till inloggningen).
          await signOut();
        },
      },
    ]);
  }

  return (
    <View style={{ gap: space.md, alignItems: "center", paddingTop: space.sm }}>
      <Text variant="small" muted>
        {t("auth.signedInAs", { email: session?.user.email ?? "" })}
      </Text>
      <Button variant="secondary" title={t("auth.signOut")} onPress={signOut} style={{ alignSelf: "stretch" }} />
      <Pressable onPress={remove} disabled={busy} hitSlop={8} accessibilityRole="button" style={{ paddingVertical: space.sm, opacity: busy ? 0.5 : 1 }}>
        <Text variant="small" style={{ color: colors.danger }}>
          {busy ? t("profile.deleting") : t("profile.deleteAccount")}
        </Text>
      </Pressable>
    </View>
  );
}
