import { useState } from "react";
import { View } from "react-native";
import { Sparkline } from "./Sparkline";
import { Text } from "./Text";

/**
 * Kurva över hela kortets bredd med lägsta och högsta värde i kanten.
 * `invert` vänder skalan (för tempo: snabbare = högre upp).
 */
export function TrendLine({ id, values, color, format, invert = false, height = 110 }: { id: string; values: number[]; color: string; format: (v: number) => string; invert?: boolean; height?: number }) {
  const [width, setWidth] = useState(0);
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 && <Sparkline id={id} values={invert ? values.map((v) => -v) : values} color={color} width={width} height={height} />}
        </View>
        <View style={{ justifyContent: "space-between", paddingVertical: 2 }}>
          <Text variant="label" muted style={{ fontSize: 11 }}>
            {format(invert ? lo : hi)}
          </Text>
          <Text variant="label" muted style={{ fontSize: 11 }}>
            {format(invert ? hi : lo)}
          </Text>
        </View>
      </View>
    </View>
  );
}
