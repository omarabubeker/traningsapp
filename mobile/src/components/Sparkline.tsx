import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { monotonePath } from "@shared/svgPath";
import { useTheme } from "@/theme";

/** Trendkurva: mjuk linje, gradientyta, senaste punkten markerad. Samma som webbens. */
export function Sparkline({ values, id, color, width = 72, height = 32 }: { values: number[]; id: string; color: string; width?: number; height?: number }) {
  const { colors } = useTheme();
  if (values.length < 2) return null;
  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => [pad + (i * (width - 2 * pad)) / (values.length - 1), max > min ? height - pad - ((v - min) * (height - 2 * pad)) / (max - min) : height / 2] as [number, number]);
  const line = monotonePath(pts);
  const [lx, ly] = pts.at(-1)!;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible" }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.3} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={`${line} L${lx},${height} L${pts[0][0]},${height} Z`} fill={`url(#${id})`} />
      <Path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={lx} cy={ly} r={3.5} fill={color} stroke={colors.surface} strokeWidth={1.5} />
    </Svg>
  );
}
