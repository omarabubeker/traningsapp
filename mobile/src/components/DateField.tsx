import { useState } from "react";
import { Pressable, View } from "react-native";
import { CaretDoubleLeft, CaretDoubleRight, CaretLeft, CaretRight, CalendarBlank } from "phosphor-react-native";
import { useTranslation } from "react-i18next";
import { cap, fmtDate } from "@/lib/format";
import { font, radius, space, useTheme } from "@/theme";
import { Text } from "./Text";

const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** Datumfält med en enkel månadskalender som fälls ut (inga extra native-paket). Värde: "YYYY-MM-DD" eller "". */
/** `years` visar även pilar som hoppar ett år (för t.ex. födelsedatum). */
export function DateField({ label, value, onChange, optional, years }: { label: string; value: string; onChange: (v: string) => void; optional?: boolean; years?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const base = value ? new Date(value + "T12:00:00Z") : new Date();
  const [ym, setYm] = useState({ y: base.getUTCFullYear(), m: base.getUTCMonth() });

  const first = new Date(Date.UTC(ym.y, ym.m, 1));
  const lead = (first.getUTCDay() + 6) % 7; // måndag först
  const daysInMonth = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const weekdays = Array.from({ length: 7 }, (_, i) => fmtDate(new Date(Date.UTC(2024, 0, 1 + i, 12)), { weekday: "narrow" }));
  const step = (d: number) => setYm(({ y, m }) => ({ y: y + Math.floor((m + d) / 12), m: (((m + d) % 12) + 12) % 12 }));

  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text variant="label" muted>
        {label}
      </Text>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || t("goals.editor.pickDate")}`}
        style={{ minHeight: 50, borderRadius: radius.field, borderWidth: 1, borderColor: open ? colors.brand : colors.line, backgroundColor: colors.surface, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 8 }}
      >
        <CalendarBlank size={18} color={colors.muted} />
        <Text style={{ color: value ? colors.text : colors.muted, flex: 1 }} numberOfLines={1}>
          {value ? fmtDate(value + "T12:00:00Z", { day: "numeric", month: "short", year: "numeric" }) : t("goals.editor.pickDate")}
        </Text>
      </Pressable>
      {open && (
        <View style={{ borderRadius: radius.field, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: space.sm, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row" }}>
              {years && (
                <Pressable onPress={() => step(-12)} hitSlop={6} accessibilityRole="button" style={{ padding: 8 }}>
                  <CaretDoubleLeft size={18} color={colors.text} />
                </Pressable>
              )}
              <Pressable onPress={() => step(-1)} hitSlop={6} accessibilityRole="button" style={{ padding: 8 }}>
                <CaretLeft size={18} color={colors.text} />
              </Pressable>
            </View>
            <Text style={{ fontFamily: font.semibold }}>{cap(fmtDate(first, { month: "long", year: "numeric" }))}</Text>
            <View style={{ flexDirection: "row" }}>
              <Pressable onPress={() => step(1)} hitSlop={6} accessibilityRole="button" style={{ padding: 8 }}>
                <CaretRight size={18} color={colors.text} />
              </Pressable>
              {years && (
                <Pressable onPress={() => step(12)} hitSlop={6} accessibilityRole="button" style={{ padding: 8 }}>
                  <CaretDoubleRight size={18} color={colors.text} />
                </Pressable>
              )}
            </View>
          </View>
          <View style={{ flexDirection: "row" }}>
            {weekdays.map((w, i) => (
              <Text key={i} variant="label" muted style={{ flex: 1, textAlign: "center", fontSize: 11 }}>
                {w}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {cells.map((d, i) => {
              const v = d ? iso(ym.y, ym.m, d) : "";
              const on = !!d && v === value;
              return (
                <Pressable
                  key={i}
                  disabled={!d}
                  onPress={() => {
                    onChange(v);
                    setOpen(false);
                  }}
                  style={{ width: `${100 / 7}%`, aspectRatio: 1.15, alignItems: "center", justifyContent: "center" }}
                >
                  {d ? (
                    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.primary : "transparent" }}>
                      <Text variant="small" style={{ color: on ? colors.onPrimary : colors.text, fontFamily: on ? font.bold : font.regular }}>
                        {d}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {optional && value ? (
            <Pressable
              onPress={() => {
                onChange("");
                setOpen(false);
              }}
              style={{ alignSelf: "center", padding: 8 }}
            >
              <Text variant="small" style={{ color: colors.brand, fontFamily: font.semibold }}>
                {t("goals.editor.clearDate")}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}
