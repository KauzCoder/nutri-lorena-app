import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors } from "@/theme/tokens";
import { T } from "../ui/Typography";

/** Anel com a porcentagem de desconto (mesmo SVG do site). */
export function DiscountRing({ value }: { value: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: 64, height: 64 }} accessibilityLabel={`${value}% de desconto`}>
      <Svg viewBox="0 0 52 52" width={64} height={64} style={{ transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={26} cy={26} r={r} fill="none" strokeWidth={4} stroke={colors.inkBorder} />
        <Circle cx={26} cy={26} r={r} fill="none" strokeWidth={4} strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c}`} stroke={colors.primary} />
      </Svg>
      <View style={{ ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" }}>
        <T size={12} weight="bold" color={colors.primary}>
          -{value}%
        </T>
      </View>
    </View>
  );
}
