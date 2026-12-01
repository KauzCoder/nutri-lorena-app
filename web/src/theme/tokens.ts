import { Platform, type ViewStyle } from "react-native";

/** Cores do styles.css do site (oklch convertido para hex, que o React Native entende). */
export const colors = {
  background: "#edeee5",
  foreground: "#153223",
  card: "#fdfaf4",
  primary: "#e66720",
  primaryForeground: "#fdfcf8",
  secondary: "#153b29",
  secondaryForeground: "#f9f5ec",
  muted: "#e4e4d8",
  mutedForeground: "#4c5d4f",
  accent: "#cadec6",
  highlight: "#b95115",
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
