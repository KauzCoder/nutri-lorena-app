import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, shadow } from "@/theme/tokens";
import { T } from "./Typography";

type Kind = "default" | "success" | "error";
type ToastItem = { id: number; kind: Kind; title: string; description?: string };
type ToastFn = (title: string, opts?: { description?: string }) => void;
type ToastApi = ToastFn & { success: ToastFn; error: ToastFn };

const ToastContext = createContext<ToastApi | null>(null);

/** Substitui o "sonner" do site: um aviso por vez, no rodapé, some sozinho. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<ToastItem | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const show = useCallback(
    (kind: Kind): ToastFn =>
      (title, opts) => {
        if (timer.current) clearTimeout(timer.current);
        setItem({ id: Date.now(), kind, title, description: opts?.description });
      },
    [],
  );

  useEffect(() => {
    if (!item) return;
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility([item.title, item.description].filter(Boolean).join(". "));
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setItem(null));
    }, 3200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [item, opacity]);

  const api = useRef<ToastApi | null>(null);
  if (!api.current) {
    const fn = show("default") as ToastApi;
    fn.success = show("success");
    fn.error = show("error");
    api.current = fn;
  }

  const accent = item?.kind === "error" ? colors.destructive : item?.kind === "success" ? colors.primaryStrong : colors.secondary;

  return (
    <ToastContext.Provider value={api.current}>
      {children}
      {item && (
        <View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 72 }]}>
          <Animated.View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, { opacity, borderLeftColor: accent }]}>
            <T weight="semibold" size={14}>
              {item.title}
            </T>
            {item.description && (
              <T size={13} color={colors.mutedForeground} style={{ marginTop: 2 }}>
                {item.description}
              </T>
            )}
          </Animated.View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast precisa estar dentro de <ToastProvider>");
  return ctx;
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  toast: {
    maxWidth: 480,
    width: "100%",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderLeftWidth: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
    ...shadow.soft,
  },
});
