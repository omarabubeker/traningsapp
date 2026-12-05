import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Alert, Pressable, View } from "react-native";
import { CaretRight, ChatCircleDots, Info, MapPin, MoonStars, SunHorizon } from "phosphor-react-native";
import Svg, { Circle, Line } from "react-native-svg";
import { useTranslation } from "react-i18next";
import { fastTimes } from "@shared/ramadan";
import { Button } from "@/components/Button";
import { useAuth } from "@/lib/auth";
import { cap, fmtDate, fmtTime, pl } from "@/lib/format";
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
  const router = useRouter();
  const userId = useAuth().session?.user.id;
  const { data, reload } = useLoad(loadRamadan);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const now = useNow();

  if (data?.eid) {
    return (
      <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <IconBadge icon={MoonStars} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.semibold }}>{t("ramadan.eidTitle")}</Text>
          <Text variant="small" muted>
            {t("ramadan.eidText")}
          </Text>
        </View>
      </Card>
    );
  }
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

  // Hur långt dagens fasta har kommit (solen på bågen) och texten i mitten av bågen.
  let progress = 0;
  let night = false;
  let center: { main: string; under: string } | null = null;
  if (times && phase.kind === "before") {
    center = { main: cap(fmtDate(period.start + "T12:00:00Z", { weekday: "long", day: "numeric", month: "short" })), under: t("ramadan.firstDayLabel") };
  } else if (times) {
    const [dawn, sunset] = [times.dawn.getTime(), times.sunset.getTime()];
    if (now < dawn) {
      night = true;
      center = { main: left(dawn - now), under: t("ramadan.suhurIn") };
    }
    else if (now < sunset) {
      progress = (now - dawn) / (sunset - dawn);
      center = { main: left(sunset - now), under: t("ramadan.iftarIn") };
    } else {
      progress = 1;
      night = true;
      const tomorrow = today < period.end ? fastTimes(nextDay(today), lat, lon) : null;
      center = { main: t("ramadan.broken"), under: tomorrow ? t("ramadan.nextSuhur", { time: fmtTime(tomorrow.dawn) }) : t("ramadan.lastDone") };
    }
  }

  function explainTimes() {
    Alert.alert(t("ramadan.aboutTimes"), t("ramadan.aboutTimesText", { place: profile.weather_place ?? t("ramadan.yourPlace") }), [
      { text: t("ramadan.toProfile"), onPress: () => router.navigate("/profil") },
      { text: "OK", style: "cancel" },
    ]);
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text variant="label" muted style={{ fontSize: 12 }}>
            {phase.kind === "during" ? t("ramadan.dayOf", { day: phase.day, days: period.days }) : t(pl("ramadan.startsIn", phase.daysLeft), { n: phase.daysLeft })}
          </Text>
        </View>
      </View>

      {times && center ? (
        <View style={{ width: "100%", maxWidth: 290, alignSelf: "center" }}>
          <View
            accessible
            accessibilityLabel={[center.main, center.under, `${t("ramadan.suhur")} ${t("ramadan.approx")} ${fmtTime(times.dawn)}`, `${t("ramadan.iftar")} ${t("ramadan.approx")} ${fmtTime(times.sunset)}`].join(". ")}
            style={{ width: "100%", aspectRatio: DIAL.w / DIAL.h }}
          >
            <DayDial progress={progress} night={night} idle={phase.kind === "before"} />
            <View style={{ position: "absolute", left: "20%", right: "20%", bottom: "4%", alignItems: "center" }}>
              <Text style={{ fontFamily: font.extrabold, fontSize: 24, lineHeight: 30 }} numberOfLines={1} adjustsFontSizeToFit>
                {center.main}
              </Text>
              <Text variant="small" muted numberOfLines={1}>
                {center.under}
              </Text>
            </View>
          </View>
          {/* Tiderna står under urtavlans ändar: gryning till vänster, solnedgång till höger. */}
          <Pressable
            onPress={explainTimes}
            accessibilityRole="button"
            accessibilityHint={t("ramadan.aboutTimes")}
            hitSlop={8}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.sm, opacity: pressed ? 0.6 : 1 })}
          >
            {[
              { label: t("ramadan.suhur"), at: times.dawn, end: false },
              { label: t("ramadan.iftar"), at: times.sunset, end: true },
            ].flatMap((x) => [
              x.end ? <Info key="info" size={16} color={colors.muted} /> : null,
              <View key={x.label} style={{ flexDirection: x.end ? "row-reverse" : "row", alignItems: "center", gap: 5 }}>
                <SunHorizon size={18} color={colors.gym} weight="duotone" />
                <Text variant="small" muted>
                  {x.label} {t("ramadan.approx")} <Text style={{ fontFamily: font.semibold, color: colors.text }}>{fmtTime(x.at)}</Text>
                </Text>
              </View>,
            ])}
          </Pressable>
        </View>
      ) : hasPlace ? (
        <Text variant="small" muted>
          {t("ramadan.noTimes", { place: profile.weather_place ?? t("ramadan.yourPlace") })}
        </Text>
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

      <Pressable
        onPress={() => router.push({ pathname: "/chatt", params: { draft: t(phase.kind === "during" ? "ramadan.askCoachQ" : "ramadan.askCoachQBefore") } })}
        accessibilityRole="button"
        hitSlop={8}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.line, opacity: pressed ? 0.6 : 1 })}
      >
        <ChatCircleDots size={18} color={colors.brand} weight="fill" />
        <Text style={{ color: colors.brand, fontFamily: font.semibold, flex: 1 }}>{t(phase.kind === "during" ? "ramadan.askCoach" : "ramadan.askCoachBefore")}</Text>
        <CaretRight size={16} color={colors.brand} />
      </Pressable>
      {picker}
    </Card>
  );
}

// Urtavlan i SVG-koordinater: streck längs en halvcirkel från gryning (vänster) till solnedgång (höger).
const DIAL = { w: 300, h: 156, cx: 150, base: 152, r: 128, ticks: 48 };

/**
 * Fastedagen som en urtavla. Dagtid: strecken fram till solen är gröna och solen står där
 * dagen är nu. Natt (före gryning och efter iftar): strecken är dämpade och en månskära
 * står högst upp. Före Ramadan (idle): bara dämpade streck.
 */
function DayDial({ progress, night, idle }: { progress: number; night: boolean; idle?: boolean }) {
  const { colors } = useTheme();
  const { w, h, cx, base, r, ticks } = DIAL;
  const at = (q: number, radius: number) => [cx - radius * Math.cos(Math.PI * q), base - radius * Math.sin(Math.PI * q)];
  const [sx, sy] = at(progress, r + 12);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const q = i / ticks;
        const long = i % 4 === 0;
        const [x1, y1] = at(q, r);
        const [x2, y2] = at(q, r - (long ? 13 : 8));
        const done = !night && !idle && q <= progress;
        return (
          <Line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={done ? colors.brand : colors.muted}
            strokeOpacity={done ? 1 : night || idle ? 0.22 : 0.35}
            strokeWidth={long ? 2.5 : 2}
            strokeLinecap="round"
          />
        );
      })}
      {idle ? null : night ? (
        <>
          <Circle key="moon" cx={cx} cy={base - r - 12} r={9} fill={colors.brand} />
          <Circle key="moon-cut" cx={cx + 5} cy={base - r - 15} r={8} fill={colors.surface} />
        </>
      ) : (
        <>
          <Circle key="glow" cx={sx} cy={sy} r={11} fill={colors.gym} fillOpacity={0.18} />
          <Circle key="sun" cx={sx} cy={sy} r={6} fill={colors.gym} />
        </>
      )}
    </Svg>
  );
}
