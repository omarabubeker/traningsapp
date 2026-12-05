import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { DotsThreeCircle, PersonSimpleRun, Timer, WarningCircle } from "phosphor-react-native";
import { applyOverride, formatDuration, formatPace, isRun } from "@shared/running";
import type { Activity } from "@shared/types";
import { useActivityName } from "@/components/ActivityItem";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { RouteMap } from "@/components/RouteMap";
import { Text } from "@/components/Text";
import { cap, fmtDate, fmtNum, fmtTime } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { useLoad } from "@/lib/useLoad";
import { font, radius, space, useTheme, type Colors } from "@/theme";

export default function ActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const name = useActivityName();

  const load = useCallback(async () => {
    const [a, p] = await Promise.all([supabase.from("activities").select("*").eq("id", id).maybeSingle(), supabase.from("profile").select("max_hr").maybeSingle()]);
    if (a.error) throw a.error;
    return { a: a.data ? applyOverride(a.data as Activity) : null, maxHr: (p.data as { max_hr: number | null } | null)?.max_hr ?? null };
  }, [id]);
  const { data, error, loading, refreshing, refresh, reload } = useLoad(load);
  const a = data?.a;

  function remove() {
    Alert.alert(t("run.detail.deleteTitle"), t("run.detail.deleteText"), [
      { text: t("run.detail.cancel"), style: "cancel" },
      {
        text: t("run.detail.deleteConfirm"),
        style: "destructive",
        onPress: async () => {
          const { error: e } = await supabase.from("activities").update({ deleted_at: new Date().toISOString() }).eq("id", id);
          if (e) return Alert.alert(t("run.detail.deleteError"));
          router.back();
        },
      },
    ]);
  }

  const header = (
    <Stack.Screen
      options={{
        title: a ? name(a) : "",
        headerRight: a
          ? () => (
              <Pressable
                onPress={() => Alert.alert(t("run.detail.more"), undefined, [{ text: t("run.detail.delete"), style: "destructive", onPress: remove }, { text: t("run.detail.cancel"), style: "cancel" }])}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("run.detail.more")}
              >
                <DotsThreeCircle size={26} color={colors.brand} />
              </Pressable>
            )
          : undefined,
      }}
    />
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: space.lg, gap: space.lg }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.muted} />}
    >
      {header}
      {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: space.xxl }} />}
      {error && !data && <EmptyState icon={WarningCircle} tone="streak" title={t("run.loadError")} />}
      {data && !a && <EmptyState icon={WarningCircle} tone="streak" title={t("run.detail.notFound")} />}
      {a && <Detail a={a} maxHr={data.maxHr} onSaved={reload} />}
    </ScrollView>
  );
}

type A = ReturnType<typeof applyOverride<Activity>>;

function Detail({ a, maxHr, onSaved }: { a: A; maxHr: number | null; onSaved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const run = isRun(a.sport_type);

  // Vid rättad distans skalas splitsen om proportionellt (ungefärligt).
  const factor = a.corrected && a.watch_distance_m ? Number(a.distance_m) / Number(a.watch_distance_m) : 1;
  const raw = a.splits ?? [];
  const ends = raw.map((_, i) => raw.slice(0, i + 1).reduce((s, x) => s + x.dist_m, 0));
  const splits = raw.map((s, i) => (factor === 1 ? { ...s, label: s.dist_m < 990 ? fmtNum(s.dist_m / 1000, 2) : String(s.km) } : { ...s, pace_s: Math.round(s.pace_s / factor), label: fmtNum((ends[i] * factor) / 1000, 2) }));
  const full = splits.filter((s) => s.dist_m >= 900);
  const paces = full.map((s) => s.pace_s);
  const [minP, maxP] = [Math.min(...paces), Math.max(...paces)];
  const barWidth = (p: number) => (maxP > minP ? 45 + (55 * (maxP - Math.min(p, maxP))) / (maxP - minP) : 80);
  const fastest = full.length > 1 && new Set(paces).size > 1 ? minP : null;
  const speed = a.distance_m && a.moving_time_s ? fmtNum((a.distance_m / a.moving_time_s) * 3.6) : "–";
  const source = { intervals: t("run.detail.sourceIntervals"), apple_health: t("run.detail.sourceApple"), file: t("run.detail.sourceFile") }[a.source];

  const extras = [
    a.max_hr ? [t("run.detail.maxHr"), String(a.max_hr)] : null,
    a.elevation_gain_m != null ? [t("run.detail.elevation"), `${Math.round(a.elevation_gain_m)} m`] : null,
    a.calories ? [t("run.detail.energy"), `${a.calories} kcal`] : null,
    a.moving_time_s && a.elapsed_time_s && a.elapsed_time_s - a.moving_time_s > 60 ? [t("run.detail.totalTime"), formatDuration(a.elapsed_time_s)] : null,
  ].filter((x): x is string[] => !!x);

  return (
    <>
      <Text variant="small" muted style={{ marginTop: -space.sm }}>
        {cap(fmtDate(a.start_time, { weekday: "long", day: "numeric", month: "long" }))} · {fmtTime(a.start_time)}
        {a.indoor ? ` · ${t("run.detail.indoor")}` : ""}
      </Text>

      <Card style={{ gap: space.lg }}>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <PersonSimpleRun size={16} color={colors.run} weight="fill" />
            <Text variant="label" style={{ color: colors.run }}>
              {t("run.detail.distance")}
            </Text>
          </View>
          <Text style={{ fontFamily: font.extrabold, fontSize: 44, lineHeight: 50 }}>
            {a.distance_m ? fmtNum(a.distance_m / 1000, 2) : "–"}
            <Text variant="label" muted>
              {" "}
              km
            </Text>
          </Text>
        </View>
        <View style={{ flexDirection: "row" }}>
          <Stat label={t("run.detail.time")} value={formatDuration(a.moving_time_s ?? a.elapsed_time_s)} first />
          <Stat label={run ? t("run.detail.pace") : t("run.detail.speed")} value={run ? formatPace(a.avg_pace_s_per_km) : speed} unit={run ? "/km" : "km/h"} />
          <Stat label={t("run.detail.avgHr")} value={a.avg_hr ? String(a.avg_hr) : "–"} unit={a.avg_hr ? "bpm" : undefined} />
        </View>
        {a.avg_hr && maxHr ? <HrZones avg={a.avg_hr} max={maxHr} /> : null}
        {extras.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md }}>
            {extras.map(([k, v]) => (
              <Text key={k} variant="small" muted>
                {k}{" "}
                <Text variant="small">{v}</Text>
              </Text>
            ))}
          </View>
        )}
      </Card>

      {a.route && a.route.length > 1 && (
        <Card style={{ padding: 6 }}>
          <RouteMap route={a.route} />
        </Card>
      )}

      {splits.length > 0 && (
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Timer size={16} color={colors.run} weight="fill" />
              <Text variant="label" style={{ color: colors.run }}>
                {factor === 1 ? t("run.detail.splitsKm") : t("run.detail.splitsSplit")}
              </Text>
            </View>
            <Text variant="label" muted style={{ fontSize: 12 }}>
              {t("run.detail.longerFaster")}
            </Text>
          </View>
          <View style={{ gap: 6 }}>
            {splits.map((s) => (
              <View key={s.km} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                <Text variant="small" muted style={{ width: 40 }}>
                  {s.label}
                </Text>
                <View style={{ flex: 1, height: 28, borderRadius: 6, backgroundColor: colors.surface2, overflow: "hidden", justifyContent: "center" }}>
                  <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${barWidth(s.pace_s)}%`, borderRadius: 6, backgroundColor: s.pace_s === fastest ? colors.brand : colors.run, opacity: s.pace_s === fastest ? 0.8 : 0.45 }} />
                  <Text variant="small" style={{ paddingHorizontal: 8, fontFamily: font.medium }}>
                    {formatPace(s.pace_s)}
                  </Text>
                </View>
                <Text variant="small" muted style={{ width: 32, textAlign: "right", fontSize: 12 }}>
                  {s.hr ?? "–"}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="small" muted style={{ textAlign: "right", fontSize: 12 }}>
            {factor === 1 ? t("run.detail.hrPerKm") : t("run.detail.hrPerSplit")}
          </Text>
        </Card>
      )}

      {run && <DistanceEditor id={a.id} watchDistance={a.watch_distance_m} override={a.corrected ? a.distance_m : null} onSaved={onSaved} />}

      <Text variant="small" muted style={{ textAlign: "center", fontSize: 12 }}>
        {t("run.detail.source", { source })}
        {a.corrected ? ` · ${t("run.detail.corrected", { km: fmtNum((a.watch_distance_m ?? 0) / 1000, 2) })}` : ""}
      </Text>
    </>
  );
}

function Stat({ label, value, unit, first }: { label: string; value: string; unit?: string; first?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, paddingLeft: first ? 0 : space.md, borderLeftWidth: first ? 0 : 1, borderLeftColor: colors.line, gap: 2 }}>
      <Text variant="label" muted>
        {label}
      </Text>
      <Text style={{ fontFamily: font.extrabold, fontSize: 22, lineHeight: 28 }}>
        {value}
        {unit ? (
          <Text variant="label" muted style={{ fontSize: 11 }}>
            {" "}
            {unit}
          </Text>
        ) : null}
      </Text>
    </View>
  );
}

// Pulszoner som andel av maxpuls (enkel femzonsmodell), som webben.
const ZONES = [
  { key: "1", to: 0.6, color: (c: Colors) => c.muted },
  { key: "2", to: 0.7, color: (c: Colors) => c.run },
  { key: "3", to: 0.8, color: (c: Colors) => c.brand },
  { key: "4", to: 0.9, color: (c: Colors) => c.gym },
  { key: "5", to: 1.0, color: (c: Colors) => c.danger },
] as const;
const ZONE_FROM = 0.5;

function HrZones({ avg, max }: { avg: number; max: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const share = avg / max;
  const zone = ZONES.find((z) => share < z.to) ?? ZONES[4];
  const pos = Math.max(0, Math.min(1, (share - ZONE_FROM) / (1 - ZONE_FROM))) * 100;
  return (
    <View style={{ gap: 8 }}>
      <Text variant="small">
        <Text variant="small" style={{ fontFamily: font.semibold }}>
          {t(`run.detail.zones.z${zone.key}`)}
        </Text>
        <Text variant="small" muted>
          {" · "}
          {t("run.detail.zoneText", { desc: t(`run.detail.zones.d${zone.key}`), pct: Math.round(share * 100), max })}
        </Text>
      </Text>
      <View style={{ height: 16, justifyContent: "center" }}>
        <View style={{ flexDirection: "row", height: 8, gap: 2, borderRadius: 4, overflow: "hidden" }}>
          {ZONES.map((z, i) => {
            const from = i === 0 ? ZONE_FROM : ZONES[i - 1].to;
            return <View key={z.key} style={{ flex: Math.round((z.to - from) * 100), backgroundColor: z.color(colors), opacity: z.key === zone.key ? 1 : 0.3 }} />;
          })}
        </View>
        <View style={{ position: "absolute", left: `${pos}%`, marginLeft: -8, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: colors.surface, backgroundColor: zone.color(colors) }} />
      </View>
    </View>
  );
}

function DistanceEditor({ id, watchDistance, override, onSaved }: { id: string; watchDistance: number | null; override: number | null; onSaved: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [km, setKm] = useState(fmtNum((override ?? watchDistance ?? 0) / 1000, 2));
  const [err, setErr] = useState<string | null>(null);

  async function save(value: number | null) {
    const { error } = await supabase.from("activities").update({ distance_override_m: value }).eq("id", id);
    if (error) return setErr(t("run.detail.saveError"));
    setOpen(false);
    onSaved();
  }

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={{ paddingVertical: space.sm, alignItems: "center" }}>
        <Text variant="small" style={{ color: colors.brand, fontFamily: font.semibold }}>
          {override ? t("run.detail.correctEdit") : t("run.detail.correct")}
        </Text>
      </Pressable>
    );
  }
  return (
    <Card style={{ gap: space.md }}>
      <Text variant="label" muted>
        {t("run.detail.realKm")}
      </Text>
      <TextInput
        value={km}
        onChangeText={setKm}
        keyboardType="decimal-pad"
        autoFocus
        selectTextOnFocus
        accessibilityLabel={t("run.detail.realKm")}
        style={{ minHeight: 50, borderRadius: radius.field, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, color: colors.text, paddingHorizontal: 14, fontFamily: font.semibold, fontSize: 20 }}
      />
      {watchDistance ? (
        <Text variant="small" muted style={{ fontSize: 12 }}>
          {t("run.detail.watchMeasured", { km: fmtNum(watchDistance / 1000, 2) })}
        </Text>
      ) : null}
      {err ? (
        <Text variant="small" style={{ color: colors.danger }}>
          {err}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Button
          title={t("run.detail.save")}
          style={{ flex: 1 }}
          onPress={() => {
            const n = Number(km.replace(",", "."));
            if (!n || n < 0.1 || n > 300) return setErr(t("run.detail.badKm"));
            save(Math.round(n * 1000));
          }}
        />
        {override ? <Button title={t("run.detail.reset")} variant="secondary" onPress={() => save(null)} /> : null}
        <Button title={t("run.detail.cancel")} variant="secondary" onPress={() => setOpen(false)} />
      </View>
    </Card>
  );
}
