import { forwardRef, type ReactNode } from "react";
import { RefreshControl, ScrollView, View, type ScrollViewInstance, type ScrollViewProps } from "react-native";
import { colors } from "@/theme/tokens";

type Props = ScrollViewProps & {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  background?: string;
  /** padding lateral (px-5 = 20) */
  padded?: boolean;
  /** Largura máxima do conteúdo (padrão 1152, como o max-w-6xl do site). */
  maxWidth?: number;
};

/** Tela rolável com "puxar para atualizar" e largura máxima centralizada em tablets (max-w-6xl). */
export const Screen = forwardRef<ScrollViewInstance, Props>(function Screen(
  { children, refreshing = false, onRefresh, background = colors.background, padded = true, maxWidth = 1152, contentContainerStyle, ...rest },
  ref,
) {
  return (
    <ScrollView
      ref={ref}
      style={{ flex: 1, backgroundColor: background }}
      contentContainerStyle={[{ paddingBottom: 48 }, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined
      }
      {...rest}
    >
      <View style={{ width: "100%", maxWidth, alignSelf: "center", paddingHorizontal: padded ? 20 : 0 }}>{children}</View>
    </ScrollView>
  );
});
