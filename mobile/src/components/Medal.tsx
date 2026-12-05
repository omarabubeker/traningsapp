import { PersonSimpleRun } from "phosphor-react-native";
import { View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";
import { font, useTheme } from "@/theme";

/**
 * Medalj för en milstolpe, som webben. Tagen: lime-gradient med text eller löparikon.
 * Inte tagen: streckad grå kontur (nästa milstolpe får grön kontur).
 */
export function Medal({ id, size = 44, earned = true, next = false, text }: { id: string; size?: number; earned?: boolean; next?: boolean; text?: string }) {
  const { colors } = useTheme();
  const fg = earned ? colors.onPrimary : next ? colors.brand : colors.muted;
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.primary} />
            <Stop offset="1" stopColor={colors.primary2} />
          </LinearGradient>
        </Defs>
        {earned ? (
          <>
            <Circle cx={32} cy={32} r={30} fill={`url(#${id})`} />
            <Circle cx={32} cy={32} r={24.5} fill="none" stroke={colors.onPrimary} strokeOpacity={0.28} strokeWidth={1.5} />
            <Path d="M14 22 A21 21 0 0 1 30 11" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" />
          </>
        ) : (
          <Circle cx={32} cy={32} r={29} fill={colors.surface2} stroke={next ? colors.brand : colors.line} strokeWidth={next ? 2.5 : 2} strokeDasharray={next ? undefined : "4 5"} />
        )}
        {text ? (
          <SvgText x={32} y={39.5} textAnchor="middle" fontSize={text.length > 2 ? 17 : 22} fontFamily={font.extrabold} fontWeight="800" fill={fg} letterSpacing={-0.6}>
            {text}
          </SvgText>
        ) : null}
      </Svg>
      {!text && (
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
          <PersonSimpleRun size={size * 0.44} color={fg} weight="fill" />
        </View>
      )}
    </View>
  );
}
