import type { Icon } from "phosphor-react-native";
import { Barbell, ListChecks, PersonSimpleRun } from "phosphor-react-native";
import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useTranslation } from "react-i18next";
import type { WeekRings as Rings } from "@shared/goals";
import { fmtNum } from "@/lib/format";
import { useTheme } from "@/theme";
import { Text } from "./Text";

const SIZE = 84;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
// Mellanrum mellan segmenten. Rundade ändar sticker ut STROKE/2 åt varje håll, så de räknas in.
const GAP_DEG = 12 + ((STROKE / R) * 180) / Math.PI;

/** Båge från vinkel a till b (grader, 0 = rakt upp, medurs). */
function arc(a: number, b: number) {
  const rad = (d: number) => ((d - 90) * Math.PI) / 180;
  const [x1, y1] = [SIZE / 2 + R * Math.cos(rad(a)), SIZE / 2 + R * Math.sin(rad(a))];
  const [x2, y2] = [SIZE / 2 + R * Math.cos(rad(b)), SIZE / 2 + R * Math.sin(rad(b))];
  return `M${x1.toFixed(2)},${y1.toFixed(2)} A${R},${R} 0 ${b - a > 180 ? 1 : 0} 1 ${x2.toFixed(2)},${y2.toFixed(2)}`;
}

/**
 * En ring per mål, som i webben. Pass (gym, planen) visas som segment – ett per planerat pass,
 * fyllt när det är gjort. Kilometer visas som en sammanhängande båge.
 */
function Ring({ color, done, total, segmented, icon: IconComponent }: { color: string; done: number; total: number; segmented: boolean; icon: Icon }) {
  const share = total > 0 ? Math.min(1, done / total) : done > 0 ? 1 : 0;
  const n = segmented ? Math.max(total, 1) : 1;
  const c = 2 * Math.PI * R;
  return (
    <View style={{ width: SIZE, height: SIZE }}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {segmented ? (
          Array.from({ length: n }, (_, i) => {
            const span = 360 / n;
            const a = i * span + (n > 1 ? GAP_DEG / 2 : 0);
            const b = (i + 1) * span - (n > 1 ? GAP_DEG / 2 : 0.01);
            return <Path key={i} d={arc(a, b)} fill="none" stroke={color} strokeOpacity={i < done ? 1 : 0.18} strokeWidth={STROKE} strokeLinecap="round" />;
          })
        ) : (
          <>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={color} strokeOpacity={0.18} strokeWidth={STROKE} />
            {share > 0 && (
              <Circle
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                stroke={color}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={`${c * share} ${c}`}
                transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              />
            )}
          </>
        )}
      </Svg>
      <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
        <IconComponent size={26} color={color} weight={share >= 1 ? "fill" : "duotone"} />
      </View>
    </View>
  );
}

/** Veckans mål som tre ringar bredvid varandra. */
export function WeekRings({ rings }: { rings: Rings }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const items = [
    { key: "run", label: t("home.ringRun"), color: colors.run, icon: PersonSimpleRun, done: rings.km.done, total: rings.km.target, segmented: false, value: rings.km.target ? `${fmtNum(rings.km.done)}/${fmtNum(rings.km.target)}` : fmtNum(rings.km.done), unit: "km" },
    { key: "gym", label: t("home.ringGym"), color: colors.gym, icon: Barbell, done: rings.gym.done, total: rings.gym.target, segmented: true, value: `${rings.gym.done}/${rings.gym.target}`, unit: "" },
    { key: "plan", label: t("home.ringPlan"), color: colors.brand, icon: ListChecks, done: rings.plan.done, total: rings.plan.total, segmented: true, value: `${rings.plan.done}/${rings.plan.total}`, unit: "" },
  ];
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {items.map((it) => (
        <View key={it.key} style={{ flex: 1, alignItems: "center", gap: 8 }} accessible accessibilityLabel={`${it.label}: ${it.value} ${it.unit}`}>
          <Ring color={it.color} done={it.done} total={it.total} segmented={it.segmented} icon={it.icon} />
          <View style={{ alignItems: "center" }}>
            <Text variant="section" style={{ fontSize: 18 }}>
              {it.value}
              {it.unit ? (
                <Text variant="label" muted>
                  {" "}
                  {it.unit.toUpperCase()}
                </Text>
              ) : null}
            </Text>
            <Text variant="label" style={{ color: it.color }}>
              {it.label}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
