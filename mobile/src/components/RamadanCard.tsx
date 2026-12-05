import { useEffect, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { CaretRight, MapPin, MoonStars } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import { fastTimes } from "@shared/ramadan";
import { Button } from "@/components/Button";
import { useAuth } from "@/lib/auth";
import { fmtDate, fmtTime, pl } from "@/lib/format";
import { loadRamadan, ramadanNow, saveRamadan } from "@/lib/ramadan";
import { useLoad } from "@/lib/useLoad";
import { font, space, useTheme } from "@/theme";
import { Card } from "./Card";
import { IconBadge } from "./IconBadge";
import { Text } from "./Text";
import { PlacePicker } from "./WeatherCard";

const DAY = 864e5;
const nextDay = (iso: string) => new Date(Date.parse(iso + "T00:00:00Z") + DAY).toISOString().slice(0, 10);

/** Klockan just nu, uppdaterad varje halvminut (för nedräkningen till iftar). */
function useNow() {
  const [now, setNow] = useState(() => ramadanNow());
  useEffect(() => {
    const id = setInterval(() => setNow(ramadanNow()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * Ramadan på Översikten. Med läget på: dagens tider för suhur och iftar och nedräkning.
 * Med läget av: en fråga en gång per år, från två veckor före start (aldrig automatiskt på).
 */
export function RamadanCard() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const userId = useAuth().session?.user.id;
  const { data, reload } = useLoad(loadRamadan);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const now = useNow();

  if (!data || data.phase.kind === "none" || !userId) return null;
  const { profile, phase, today } = data;
  const { period } = phase;

  async function answer(on: boolean) {
    setBusy(true);
    try {
      await saveRamadan(userId!, on ? { ramadan_year: period.year, ramadan_asked: period.year } : { ramadan_asked: period.year });
      reload();
    } catch {
      Alert.alert(t("ramadan.saveError"));
    } finally {
      setBusy(false);
    }
  }

  if (profile.ramadan_year !== period.year) {
    if (profile.ramadan_asked === period.year) return null;
    return (
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <IconBadge icon={MoonStars} />
          <Text style={{ fontFamily: font.semibold, flex: 1 }}>{phase.kind === "during" ? t("ramadan.askTitleDuring") : t("ramadan.askTitleBefore")}</Text>
        </View>
        <Text variant="small" muted>
          {t("ramadan.askText")}
        </Text>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button title={t("ramadan.askNo")} variant="secondary" onPress={() => answer(false)} disabled={busy} style={{ flex: 1 }} />
          <Button title={t("ramadan.askYes")} onPress={() => answer(true)} loading={busy} style={{ flex: 1 }} />
        </View>
      </Card>
    );
  }

  const hasPlace = profile.weather_lat != null && profile.weather_lon != null;
  const lat = Number(profile.weather_lat);
  const lon = Number(profile.weather_lon);
  const day = phase.kind === "during" ? today : period.start;
  const times = hasPlace ? fastTimes(day, lat, lon) : null;

  const left = (ms: number) => {
    const min = Math.max(1, Math.ceil(ms / 60_000));
    return min >= 60 ? t("ramadan.hours", { h: Math.floor(min / 60), m: min % 60 }) : t("ramadan.minutes", { m: min });
  };
  let status: string | null = null;
  if (phase.kind === "during" && times) {
    if (now < times.dawn.getTime()) status = t("ramadan.untilSuhur", { time: left(times.dawn.getTime() - now) });
    else if (now < times.sunset.getTime()) status = t("ramadan.untilIftar", { time: left(times.sunset.getTime() - now) });
    else if (today < period.end) {
      const tomorrow = fastTimes(nextDay(today), lat, lon);
      if (tomorrow) status = t("ramadan.fastBroken", { time: fmtTime(tomorrow.dawn) });
    }
  }

  const picker = <PlacePicker open={picking} onClose={() => setPicking(false)} onSaved={reload} />;

  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <MoonStars size={16} color={colors.brand} weight="fill" />
          <Text variant="label" style={{ color: colors.brand }}>
            {t("ramadan.title")}
          </Text>
        </View>
        <Text variant="label" muted style={{ fontSize: 12 }}>
          {phase.kind === "during" ? t("ramadan.dayOf", { day: phase.day, days: period.days }) : t(pl("ramadan.startsIn", phase.daysLeft), { n: phase.daysLeft })}
        </Text>
      </View>

      {times ? (
        <>
          <View style={{ flexDirection: "row", gap: space.md }}>
            {[
              { label: t("ramadan.suhur"), at: times.dawn },
              { label: t("ramadan.iftar"), at: times.sunset },
            ].map((x) => (
              <View key={x.label} style={{ flex: 1 }}>
                <Text variant="small" muted>
                  {x.label}
                </Text>
                <Text style={{ fontFamily: font.extrabold, fontSize: 32, lineHeight: 38 }}>{fmtTime(x.at)}</Text>
              </View>
            ))}
          </View>
          {phase.kind === "before" && (
            <Text variant="small" muted>
              {t("ramadan.firstDay", { date: fmtDate(period.start + "T12:00:00Z", { weekday: "long", day: "numeric", month: "long" }) })}
            </Text>
          )}
          {status && <Text style={{ fontFamily: font.semibold }}>{status}</Text>}
        </>
      ) : (
        <Pressable onPress={() => setPicking(true)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, opacity: pressed ? 0.6 : 1 })}>
          <MapPin size={22} color={colors.brand} weight="duotone" />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.semibold }}>{t("ramadan.pickTitle")}</Text>
            <Text variant="small" muted>
              {t("ramadan.pickText")}
            </Text>
          </View>
          <CaretRight size={16} color={colors.muted} />
        </Pressable>
      )}

      <Text variant="small" muted>
        {t("ramadan.coachNote")}
      </Text>
      {times && (
        <Text variant="small" muted style={{ fontSize: 12 }}>
          {t("ramadan.approx", { place: profile.weather_place ?? t("ramadan.myPlace") })}
        </Text>
      )}
      {picker}
    </Card>
  );
}
