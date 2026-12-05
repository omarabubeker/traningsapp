import type { Icon } from "phosphor-react-native";
import { Barbell, Bicycle, Lightning, Mountains, PersonSimpleRun, PersonSimpleWalk, SwimmingPool } from "phosphor-react-native";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import type { WeekEntry } from "@shared/overview";
import { formatDuration, formatPace, isRun } from "@shared/running";
import { cap, fmtDate, fmtNum, fmtTime, pl } from "@/lib/format";
import { space, useTheme } from "@/theme";
import { Card } from "./Card";
import { IconBadge, type Tone } from "./IconBadge";
import { Text } from "./Text";

function sportIcon(sport: string): { icon: Icon; tone: Tone } {
  if (isRun(sport)) return { icon: PersonSimpleRun, tone: "run" };
  if (sport === "Walk") return { icon: PersonSimpleWalk, tone: "run" };
  if (sport === "Hike") return { icon: Mountains, tone: "run" };
  if (/ride/i.test(sport)) return { icon: Bicycle, tone: "brand" };
  if (sport === "Swim") return { icon: SwimmingPool, tone: "run" };
  if (/strength|weight/i.test(sport)) return { icon: Barbell, tone: "gym" };
  return { icon: Lightning, tone: "brand" };
}

const when = (at: string) => `${cap(fmtDate(at, { weekday: "short" }))} ${fmtTime(at)}`;

function Row({ icon, tone, title, sub, value, unit, last }: { icon: Icon; tone: Tone; title: string; sub: string; value?: string; unit?: string; last: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={[title, sub, value && `${value} ${unit ?? ""}`].filter(Boolean).join(", ")}
      style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line }}
    >
      <IconBadge icon={icon} tone={tone} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: "Inter_600SemiBold" }} numberOfLines={1}>
          {title}
        </Text>
        <Text variant="small" muted numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {value ? (
        <Text style={{ fontFamily: "Inter_700Bold", fontSize: 17 }}>
          {value}
          {unit ? (
            <Text variant="label" muted>
              {" "}
              {unit}
            </Text>
          ) : null}
        </Text>
      ) : null}
    </View>
  );
}

/** Veckans pass (aktiviteter och gympass) i tidsordning, nyast överst. */
export function WeekList({ entries }: { entries: WeekEntry[] }) {
  const { t } = useTranslation();
  const list = [...entries].reverse();
  return (
    <Card style={{ paddingVertical: space.xs }}>
      {list.map((e, i) => {
        const last = i === list.length - 1;
        if (e.gym) {
          const g = e.gym;
          const bits = [when(g.started_at), t("home.sets", { n: g.sets }), g.exercises ? t(pl("home.exercises", g.exercises), { n: g.exercises }) : null];
          const mins = g.ended_at ? Math.round((Date.parse(g.ended_at) - Date.parse(g.started_at)) / 60000) : null;
          return <Row key={`g${g.id}`} icon={Barbell} tone="gym" title={t("home.gymSession")} sub={bits.filter(Boolean).join(" · ")} value={mins ? String(mins) : undefined} unit="min" last={last} />;
        }
        const a = e.activity!;
        const { icon, tone } = sportIcon(a.sport_type);
        const label = (t(`sport.${a.sport_type}`, { defaultValue: "" }) as string) || a.name || a.sport_type;
        const km = a.distance_m ? a.distance_m / 1000 : 0;
        const pace = km > 0.2 && isRun(a.sport_type) && a.moving_time_s ? `${formatPace(a.moving_time_s / km)} /km` : null;
        const sub = [when(a.start_time), pace, a.avg_hr ? `${Math.round(a.avg_hr)} bpm` : null].filter(Boolean).join(" · ");
        return km > 0.05 ? (
          <Row key={a.id} icon={icon} tone={tone} title={label} sub={sub} value={fmtNum(km, 2)} unit="km" last={last} />
        ) : (
          <Row key={a.id} icon={icon} tone={tone} title={label} sub={sub} value={formatDuration(a.moving_time_s ?? a.elapsed_time_s)} last={last} />
        );
      })}
    </Card>
  );
}
