import { Platform, type ViewStyle } from "react-native";

/** Cores do styles.css do site (oklch convertido para hex, que o React Native entende). */
export const colors = {
  background: "#edeee5",
  foreground: "#153223",
  card: "#fdfaf4",
  /** Laranja da marca: ícones, anéis, brilho e detalhes (não usar como fundo de texto). */
  primary: "#e66720",
  /** Fundo de botão com texto claro: contraste 4,7:1. */
  primaryStrong: "#bf5016",
  /** Laranja como texto sobre o verde-escuro (ink, inkCard, secondary): contraste ≥ 4,9:1. */
  primaryOnDark: "#f2863f",
  primaryForeground: "#fdfcf8",
  secondary: "#153b29",
  secondaryForeground: "#f9f5ec",
  muted: "#e4e4d8",
  mutedForeground: "#4c5d4f",
  accent: "#cadec6",
  /** Destaques e links sobre fundo claro: contraste ≥ 4,7:1. */
  highlight: "#ad4b12",
  cream: "#fcf4e8",
  ink: "#0d251b",
  inkCard: "#163226",
  inkForeground: "#f5f1e9",
  inkMuted: "#a4b7a7",
  inkBorder: "#284438",
  tag: "#bddbb6",
  tagForeground: "#0d2b1c",
  destructive: "#e7000b",
  border: "#d1d2c4",
  input: "#cbccbd",
} as const;

/** Mínimo recomendado para áreas de toque (Android 48dp, iOS 44pt). */
export const TOUCH_MIN = 44;

/** Títulos encolhem em telas estreitas e crescem um pouco em tablets. */
export function responsiveSize(size: number, screenWidth: number) {
  if (size < 20) return size;
  if (screenWidth < 360) return Math.round(size * 0.82);
  if (screenWidth < 400) return Math.round(size * 0.9);
  if (screenWidth >= 900) return Math.round(size * 1.12);
  return size;
}

/** --radius: 1rem = 16px, com as mesmas variações do Tailwind. */
export const radius = { sm: 12, md: 14, lg: 16, xl: 20, xxl: 24, xxxl: 28, huge: 32, full: 999 } as const;

export const fonts = {
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semibold: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
} as const;

/** "#rrggbb" + opacidade -> "rgba(...)" (equivale ao bg-secondary/60 do Tailwind). */
export function withAlpha(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function makeShadow(color: string, opacity: number, radiusPx: number, offsetY: number, elevation: number): ViewStyle {
  return (
    Platform.select<ViewStyle>({
      ios: { shadowColor: color, shadowOpacity: opacity, shadowRadius: radiusPx, shadowOffset: { width: 0, height: offsetY } },
      android: { elevation, shadowColor: color },
      default: {},
    }) ?? {}
  );
}

export const shadow = {
  soft: makeShadow(colors.foreground, 0.16, 20, 12, 5),
  glow: makeShadow(colors.primary, 0.45, 18, 10, 10),
} as const;
