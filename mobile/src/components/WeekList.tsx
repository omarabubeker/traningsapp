import { Barbell } from "phosphor-react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import type { WeekEntry } from "@shared/overview";
import { pl } from "@/lib/format";
import { space } from "@/theme";
import { ActivityItem, ListRow, shortWhen } from "./ActivityItem";
import { Card } from "./Card";

/** Veckans pass (aktiviteter och gympass) i tidsordning, nyast överst. Tryck för detaljer. */
export function WeekList({ entries }: { entries: WeekEntry[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const list = [...entries].reverse();
  return (
    <Card style={{ paddingVertical: space.xs }}>
      {list.map((e, i) => {
        const last = i === list.length - 1;
        if (e.gym) {
          const g = e.gym;
          const bits = [shortWhen(g.started_at), t("home.sets", { n: g.sets }), g.exercises ? t(pl("home.exercises", g.exercises), { n: g.exercises }) : null];
          const mins = g.ended_at ? Math.round((Date.parse(g.ended_at) - Date.parse(g.started_at)) / 60000) : null;
          return <ListRow key={`g${g.id}`} icon={Barbell} tone="gym" title={t("home.gymSession")} sub={bits.filter(Boolean).join(" · ")} value={mins ? String(mins) : undefined} unit="min" last={last} onPress={() => router.push(`/gym/${g.id}`)} />;
        }
        const a = e.activity!;
        return <ActivityItem key={a.id} a={a} last={last} onPress={() => router.push(`/lopning/${a.id}`)} />;
      })}
    </Card>
  );
}
