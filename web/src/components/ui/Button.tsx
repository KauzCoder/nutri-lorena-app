import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radius, shadow, TOUCH_MIN } from "@/theme/tokens";
import { T } from "./Typography";

export type ButtonVariant = "hero" | "pill" | "chip" | "chipActive" | "inkOutline" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg" | "xl" | "icon";

type Props = {
  children?: ReactNode;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  /** força cantos totalmente arredondados (className="rounded-full" no site) */
  rounded?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Filtro/aba ativo. As variantes chip/chipActive já informam isso sozinhas. */
  selected?: boolean;
};

// Mesmas variantes do button.tsx (cva) do site.
const VARIANT: Record<ButtonVariant, { box: ViewStyle; text: string }> = {
  hero: { box: { backgroundColor: colors.primaryStrong, ...shadow.glow }, text: colors.primaryForeground },
  pill: { box: { borderWidth: 1, borderColor: "rgba(21, 50, 35, 0.2)" }, text: colors.foreground },
  inkOutline: { box: { borderWidth: 1, borderColor: colors.inkBorder }, text: colors.inkForeground },
  chip: { box: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card }, text: colors.foreground },
  chipActive: { box: { borderWidth: 1, borderColor: colors.secondary, backgroundColor: colors.secondary }, text: colors.secondaryForeground },
  secondary: { box: { backgroundColor: colors.secondary }, text: colors.secondaryForeground },
  ghost: { box: {}, text: colors.foreground },
  destructive: { box: { backgroundColor: colors.destructive }, text: colors.primaryForeground },
};

const SIZE: Record<ButtonSize, { height: number; px: number; font: number; icon: number; radius: number }> = {
  sm: { height: 34, px: 14, font: 13, icon: 15, radius: radius.md },
  md: { height: 40, px: 16, font: 14, icon: 16, radius: radius.full },
  lg: { height: 46, px: 28, font: 15, icon: 17, radius: radius.md },
  xl: { height: 52, px: 28, font: 16, icon: 18, radius: radius.full },
  icon: { height: 40, px: 0, font: 14, icon: 18, radius: radius.full },
};

export function Button({
  children,
  icon: Icon,
  iconRight: IconRight,
  onPress,
  variant = "hero",
  size = "md",
  disabled,
  loading,
  fullWidth,
  rounded,
  style,
  accessibilityLabel,
  accessibilityHint,
  selected,
}: Props) {
  const v = VARIANT[variant];
  const s = SIZE[size];
  const isDisabled = disabled || loading;
  const isChip = variant === "chip" || variant === "chipActive";
  // Botões pequenos continuam pequenos na tela, mas o toque vale numa área de pelo menos 44 px.
  const slop = Math.max(0, Math.ceil((TOUCH_MIN - s.height) / 2));

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading, selected: selected ?? (isChip ? variant === "chipActive" : undefined) }}
      hitSlop={slop}
      style={({ pressed }) => [
        styles.base,
        { minHeight: s.height, paddingHorizontal: s.px, paddingVertical: 6, borderRadius: rounded ? radius.full : s.radius },
        size === "icon" && { width: s.height, height: s.height, paddingVertical: 0 },
        fullWidth && { alignSelf: "stretch" },
        v.box,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={v.text} /> : Icon && <Icon size={s.icon} color={v.text} />}
      {typeof children === "string" ? (
        <T size={s.font} weight={isChip ? "medium" : "semibold"} color={v.text} numberOfLines={isChip ? 1 : 2} align="center" style={{ flexShrink: 1 }}>
          {children}
        </T>
      ) : (
        children != null && <View>{children}</View>
      )}
      {IconRight && !loading && <IconRight size={s.icon} color={v.text} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
});
