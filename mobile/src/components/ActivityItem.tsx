import type { Icon } from "phosphor-react-native";
import { Barbell, Bicycle, CaretRight, Lightning, Mountains, PersonSimpleRun, PersonSimpleWalk, SwimmingPool } from "phosphor-react-native";
import { Pressable, View } from "react-native";
import { useTranslation } from "react-i18next";
import { formatDuration, formatPace, isRun } from "@shared/running";
import type { Activity } from "@shared/types";
import { cap, fmtDate, fmtNum, fmtTime } from "@/lib/format";
import { space, useTheme } from "@/theme";
import { IconBadge, type Tone } from "./IconBadge";
import { Text } from "./Text";

export function sportIcon(sport: string): { icon: Icon; tone: Tone } {
  if (isRun(sport)) return { icon: PersonSimpleRun, tone: "run" };
  if (sport === "Walk") return { icon: PersonSimpleWalk, tone: "run" };
  if (sport === "Hike") return { icon: Mountains, tone: "run" };
  if (/ride/i.test(sport)) return { icon: Bicycle, tone: "brand" };
  if (sport === "Swim") return { icon: SwimmingPool, tone: "run" };
  if (/strength|weight/i.test(sport)) return { icon: Barbell, tone: "gym" };
  return { icon: Lightning, tone: "brand" };
}

/** Passets namn: eget namn om det finns, annars passtypen (klockans "Run", "Indoor Run" … räknas som typ). */
export function useActivityName() {
  const { t } = useTranslation();
  return (a: Pick<Activity, "sport_type" | "name">) => {
    const label = (t(`sport.${a.sport_type}`, { defaultValue: "" }) as string) || a.sport_type;
    if (!a.name || /^(indoor |outdoor |morning |afternoon |evening |lunch )?(run|running|walk|walking|ride|cycling|workout)$/i.test(a.name.trim())) return label;
    return a.name;
  };
}

/** "Lör 08:12" */
export const shortWhen = (at: string) => `${cap(fmtDate(at, { weekday: "short" }))} ${fmtTime(at)}`;

export function ListRow({ icon, tone, title, sub, value, unit, last, onPress }: { icon: Icon; tone: Tone; title: string; sub: string; value?: string; unit?: string; last: boolean; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={[title, sub, value && `${value} ${unit ?? ""}`].filter(Boolean).join(", ")}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line, opacity: pressed ? 0.6 : 1 })}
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
      {onPress ? <CaretRight size={14} color={colors.muted} weight="bold" /> : null}
    </Pressable>
  );
}

type ActivityLike = Pick<Activity, "id" | "sport_type" | "name" | "start_time" | "distance_m" | "moving_time_s" | "elapsed_time_s" | "avg_hr">;

/** Ett pass i en lista: typ, tid, tempo/puls och distans (eller tid om distans saknas). */
export function ActivityItem({ a, last, onPress, withDate }: { a: ActivityLike; last: boolean; onPress?: () => void; withDate?: boolean }) {
  const name = useActivityName();
  const { icon, tone } = sportIcon(a.sport_type);
  const km = a.distance_m ? a.distance_m / 1000 : 0;
  const pace = km > 0.2 && isRun(a.sport_type) && a.moving_time_s ? `${formatPace(a.moving_time_s / km)} /km` : null;
  const when = withDate ? `${cap(fmtDate(a.start_time, { weekday: "short", day: "numeric", month: "short" }))}` : shortWhen(a.start_time);
  const sub = [when, pace, a.avg_hr ? `${Math.round(a.avg_hr)} bpm` : null].filter(Boolean).join(" · ");
  return km > 0.05 ? (
    <ListRow icon={icon} tone={tone} title={name(a)} sub={sub} value={fmtNum(km, 2)} unit="km" last={last} onPress={onPress} />
  ) : (
    <ListRow icon={icon} tone={tone} title={name(a)} sub={sub} value={formatDuration(a.moving_time_s ?? a.elapsed_time_s)} last={last} onPress={onPress} />
  );
}
