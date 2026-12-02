import { Text, useWindowDimensions, type TextProps, type TextStyle } from "react-native";
import { colors, fonts, responsiveSize } from "@/theme/tokens";

type Weight = keyof typeof fonts;

export type TProps = TextProps & {
  size?: number;
  weight?: Weight;
  color?: string;
  /** line-height relativo (1.5 = leading-relaxed) */
  leading?: number;
  align?: TextStyle["textAlign"];
};

/** Texto base com DM Sans (no Android, fontWeight não troca de arquivo de fonte: usamos a família certa). */
/** Acompanha o tamanho de fonte do sistema (acessibilidade) até 2x, sem desmontar o layout. */
export function T({ size = 15, weight = "regular", color = colors.foreground, leading, align, style, maxFontSizeMultiplier = 2, ...rest }: TProps) {
  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      {...rest}
      style={[
        { fontFamily: fonts[weight], fontSize: size, color, textAlign: align },
        leading ? { lineHeight: Math.round(size * leading) } : null,
        style,
      ]}
    />
  );
}

/** Títulos com o letter-spacing -0.035em do site. */
export function Heading({ size: base = 30, color = colors.foreground, style, ...rest }: TProps) {
  const { width } = useWindowDimensions();
  const size = responsiveSize(base, width);
  return (
    <T
      weight="bold"
      size={size}
      maxFontSizeMultiplier={1.5}
      color={color}
      leading={1.1}
      style={[{ letterSpacing: -0.035 * size }, style]}
      accessibilityRole="header"
      {...rest}
    />
  );
}

/** Utilitário .eyebrow do site: 12px, semibold, caixa alta, espaçado, cor highlight. */
export function Eyebrow({ color = colors.highlight, style, children, ...rest }: TProps) {
  return (
    <T size={12} weight="semibold" color={color} style={[{ letterSpacing: 2.2, textTransform: "uppercase" }, style]} {...rest}>
      {children}
    </T>
  );
}
