import type { Icon } from "phosphor-react-native";
import { Barbell, CaretRight, CheckCircle, Lightning, Moon, PersonSimpleRun } from "phosphor-react-native";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { PlanItemWithStatus } from "@shared/planData";
import { formatPace } from "@shared/running";
import { fmtNum, pl } from "@/lib/format";
import { font, radius, space, useTheme } from "@/theme";
import { Text } from "./Text";

type Target = { distance_km?: number | null; duration_min?: number | null; intensity?: string | null; exercises?: unknown[] };

const KIND_ICON: Record<PlanItemWithStatus["kind"], Icon> = { run: PersonSimpleRun, gym: Barbell, other: Lightning, rest: Moon };

/** Gjort löppass: det som faktiskt sprangs. Annars det planerade. */
function useFacts(it: PlanItemWithStatus) {
  const { t } = useTranslation();
  const tg = (it.target ?? {}) as Target;
  if (it.status === "done" && it.doneKm) {
    return [{ v: fmtNum(it.doneKm, 2), u: "km" }, ...(it.doneTimeS ? [{ v: formatPace(it.doneTimeS / it.doneKm), u: "min/km" }] : [])];
  }
  const ex = tg.exercises?.length ?? 0;
  return [
    tg.distance_km ? { v: fmtNum(tg.distance_km), u: "km" } : null,
    tg.duration_min ? { v: String(tg.duration_min), u: "min" } : null,
    // "3 övningar": siffran stor, ordet som enhet
    ex ? { v: String(ex), u: t(pl("home.exercises", ex), { n: "" }).trim() } : null,
  ].filter((x): x is { v: string; u: string } => !!x);
}

/** Dagens pass som hjältekort i lime (vilodag som vanligt kort), som webbens TodayHero. */
export function TodayCard({ item, order, onPress }: { item: PlanItemWithStatus; order?: { n: number; of: number }; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const facts = useFacts(item);
  const rest = item.kind === "rest";
  const done = item.status === "done";
  const tg = (item.target ?? {}) as Target;
  const fg = rest ? colors.text : colors.onPrimary;
  const IconComponent = KIND_ICON[item.kind];
  const extra = done && item.doneKm ? (tg.distance_km ? t("home.plannedKm", { km: fmtNum(tg.distance_km) }) : null) : (tg.intensity ?? null);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        { borderRadius: radius.card, borderCurve: "continuous", padding: space.xl, gap: space.md, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] },
        rest
          ? { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }
          : { backgroundColor: colors.primary, experimental_backgroundImage: `linear-gradient(135deg, ${colors.primary}, ${colors.primary2})` },
      ]}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", opacity: 0.8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <IconComponent size={16} color={fg} weight="bold" />
          <Text variant="label" style={{ color: fg, textTransform: "uppercase", letterSpacing: 0.8, fontFamily: font.bold }}>
            {rest ? t("home.restDay") : t("home.today")}
          </Text>
        </View>
        {done ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <CheckCircle size={16} color={fg} weight="fill" />
            <Text variant="label" style={{ color: fg, textTransform: "uppercase", letterSpacing: 0.8, fontFamily: font.bold }}>
              {t("home.done")}
            </Text>
          </View>
        ) : order ? (
          <Text variant="label" style={{ color: fg, textTransform: "uppercase", letterSpacing: 0.8, fontFamily: font.bold }}>
            {t("home.order", { n: order.n, of: order.of })}
          </Text>
        ) : null}
      </View>
      <Text variant="page" style={{ color: fg, fontSize: 26, lineHeight: 31 }}>
        {item.title}
      </Text>
      {!rest && (facts.length > 0 || extra) ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", columnGap: 24, rowGap: 8, paddingRight: 24 }}>
          {facts.map((f) => (
            <Text key={f.u} style={{ color: fg, fontFamily: font.extrabold, fontSize: 24, lineHeight: 28 }}>
              {f.v}
              <Text variant="label" style={{ color: fg, opacity: 0.7, fontFamily: font.bold, fontSize: 12 }}>
                {" "}
                {f.u.toUpperCase()}
              </Text>
            </Text>
          ))}
          {extra ? (
            <Text variant="small" numberOfLines={1} style={{ color: fg, opacity: 0.8, fontFamily: font.semibold, flexShrink: 1 }}>
              {extra}
            </Text>
          ) : null}
        </View>
      ) : null}
      {rest && item.description ? (
        <Text variant="small" muted>
          {item.description}
        </Text>
      ) : null}
      <View style={{ position: "absolute", right: space.xl, bottom: space.xl, opacity: 0.6 }}>
        <CaretRight size={16} color={fg} weight="bold" />
      </View>
    </Pressable>
  );
}
