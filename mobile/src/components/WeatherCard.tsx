import { useCallback, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { CaretRight, CloudSun, MapPin, Warning } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import { clothingKeys, weatherKind as weatherKindOf } from "@shared/clothing";
import { isoDay } from "@shared/dates";
import { roundCoord, runHour, searchPlaces, weatherAt, type Place } from "@shared/weather";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, radius, space, useTheme } from "@/theme";
import { Card } from "./Card";
import { PressableCard } from "./PressableCard";
import { Text } from "./Text";
import { TextField } from "./TextField";

const deg = (n: number) => `${Math.round(n)}°`;
const hh = (h: number) => String(h).padStart(2, "0");

async function loadWeather() {
  const [{ data: prof }, { data: runs }] = await Promise.all([
    supabase.from("profile").select("weather_place, weather_lat, weather_lon").maybeSingle(),
    supabase.from("activities").select("start_time").ilike("sport_type", "%run%").is("deleted_at", null).order("start_time", { ascending: false }).limit(10),
  ]);
  const p = prof as { weather_place: string | null; weather_lat: number | null; weather_lon: number | null } | null;
  if (p?.weather_lat == null || p?.weather_lon == null) return { place: null };
  const nowHour = Number(new Intl.DateTimeFormat("sv-SE", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Stockholm" }).format(new Date()));
  const { hour, usual } = runHour(((runs ?? []) as { start_time: string }[]).map((r) => r.start_time), nowHour);
  const w = await weatherAt(Number(p.weather_lat), Number(p.weather_lon), isoDay(), hour);
  return { place: p.weather_place, hour, usual, w };
}

/** Väder och klädtips inför dagens löppass (Open-Meteo, utan nyckel). */
export function WeatherCard({ km }: { km: number | null }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data, reload } = useLoad(loadWeather);
  const [picking, setPicking] = useState(false);

  const picker = <PlacePicker open={picking} onClose={() => setPicking(false)} onSaved={reload} />;
  if (!data) return null;

  if (!("w" in data)) {
    return (
      <>
        <PressableCard onPress={() => setPicking(true)} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.lg }}>
          <MapPin size={22} color={colors.brand} weight="duotone" />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.semibold }}>{t("weather.pickTitle")}</Text>
            <Text variant="small" muted>
              {t("weather.pickText")}
            </Text>
          </View>
          <CaretRight size={16} color={colors.muted} />
        </PressableCard>
        {picker}
      </>
    );
  }

  const { w, hour, usual } = data;
  if (!w) return null;
  const tip = clothingKeys(w, { longRun: (km ?? 0) >= 15 });
  const place = data.place ?? t("weather.myPlace");
  const facts = [t(`weather.kinds.${weatherKindOf(w.code)}`), t("weather.feels", { deg: deg(w.feels) }), t("weather.wind", { n: Math.round(w.wind) }), w.precipProb >= 20 ? t("weather.precip", { n: Math.round(w.precipProb) }) : null].filter(Boolean).join(" · ");

  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <CloudSun size={16} color={colors.run} weight="fill" />
          <Text variant="label" style={{ color: colors.run }}>
            {t("weather.title")}
          </Text>
        </View>
        <Text variant="label" muted style={{ fontSize: 12 }}>
          {t("weather.at", { hour: hh(hour) })}
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Text style={{ fontFamily: font.extrabold, fontSize: 40, lineHeight: 46 }}>{deg(w.temp)}</Text>
        <Text variant="small" muted style={{ flex: 1 }}>
          {facts}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {tip.items.map((i) => (
          <View key={i} style={{ borderRadius: radius.pill, backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text variant="small" style={{ fontFamily: font.medium }}>
              {cap1(t(`weather.items.${i}`))}
            </Text>
          </View>
        ))}
      </View>
      {tip.notes.map((n) => (
        <View key={n} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <Warning size={18} color={colors.gym} weight="duotone" />
          <Text variant="small" style={{ flex: 1 }}>
            {t(`weather.notes.${n}`)}
          </Text>
        </View>
      ))}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
        <Text variant="small" muted style={{ fontSize: 12, flex: 1 }}>
          {t(usual ? "weather.footUsual" : "weather.foot", { place, hour: hh(hour) })} · Open-Meteo
        </Text>
        <Pressable onPress={() => setPicking(true)} hitSlop={10} accessibilityRole="button">
          <Text variant="small" style={{ color: colors.brand, fontFamily: font.semibold, fontSize: 12 }}>
            {t("weather.changePlace")}
          </Text>
        </Pressable>
      </View>
      {picker}
    </Card>
  );
}

const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Sök och spara orten för väderprognosen (sparas avrundad i profilen). */
export function PlacePicker({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const userId = useAuth().session?.user.id;
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const search = useCallback(async () => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setErr(null);
    try {
      setHits(await searchPlaces(q, i18n.language.startsWith("en") ? "en" : "sv"));
    } catch {
      setErr(t("weather.searchError"));
    }
    setBusy(false);
  }, [q, i18n.language, t]);

  async function pick(p: Place) {
    if (!userId) return;
    setBusy(true);
    const { error } = await supabase
      .from("profile")
      .upsert({ user_id: userId, weather_place: p.name, weather_lat: roundCoord(p.latitude), weather_lon: roundCoord(p.longitude) }, { onConflict: "user_id" });
    setBusy(false);
    if (error) return setErr(t("weather.saveError"));
    setQ("");
    setHits(null);
    onSaved();
    onClose();
  }

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: space.lg }}>
          <Text variant="section" accessibilityRole="header">
            {t("weather.searchTitle")}
          </Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={{ color: colors.brand, fontFamily: font.semibold }}>{t("weather.close")}</Text>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md }}>
          <TextField label={t("weather.search")} value={q} onChangeText={setQ} onSubmitEditing={search} returnKeyType="search" autoFocus autoCorrect={false} />
          {busy && <ActivityIndicator color={colors.muted} />}
          {err && (
            <Text variant="small" style={{ color: colors.danger }}>
              {err}
            </Text>
          )}
          {hits && hits.length === 0 && (
            <Text variant="small" muted>
              {t("weather.noHits")}
            </Text>
          )}
          {hits && hits.length > 0 && (
            <Card style={{ paddingVertical: space.xs }}>
              {hits.map((p, i) => (
                <Pressable
                  key={`${p.latitude},${p.longitude}`}
                  onPress={() => pick(p)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ paddingVertical: space.md, borderBottomWidth: i === hits.length - 1 ? 0 : 1, borderBottomColor: colors.line, opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={{ fontFamily: font.semibold }}>{p.name}</Text>
                  <Text variant="small" muted>
                    {[p.admin1, p.country].filter(Boolean).join(", ")}
                  </Text>
                </Pressable>
              ))}
            </Card>
          )}
          <Text variant="small" muted style={{ fontSize: 12 }}>
            {t("weather.privacy")}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
