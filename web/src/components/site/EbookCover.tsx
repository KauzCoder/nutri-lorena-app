import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { resolveImage } from "@/lib/images";
import type { Ebook } from "@/lib/types";
import { colors, shadow, withAlpha } from "@/theme/tokens";
import { T } from "../ui/Typography";

type Props = {
  ebook: Ebook;
  /** largura (o site usava w-28, w-40...) */
  style?: StyleProp<ViewStyle>;
  /** miniatura: esconde a marca e reduz o título */
  compact?: boolean;
  /** carregamento prioritário (eager no site) */
  priority?: boolean;
  glow?: boolean;
};

/** Capa "livro" 3:4: foto + degradês + título. A sombra fica fora porque overflow:hidden a cortaria no iOS. */
export function EbookCover({ ebook, style, compact, priority, glow }: Props) {
  return (
    <View style={[styles.shadowBox, glow ? shadow.glow : shadow.soft, style]}>
      <View style={styles.cover}>
        <Image
          source={resolveImage(ebook.image)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          priority={priority ? "high" : "normal"}
          transition={150}
          accessible={false}
        />
        <LinearGradient colors={["transparent", withAlpha(colors.secondary, 0.92)]} locations={[0.3, 1]} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={[withAlpha(colors.secondary, 0.6), "transparent"]} style={styles.topFade} />
        <LinearGradient
          colors={[withAlpha(colors.secondary, 0.5), "transparent"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.spine}
        />
        {!compact && (
          <T size={9.5} weight="semibold" color={withAlpha(colors.primaryForeground, 0.9)} style={styles.brand}>
            NUTRI LORENA MENDES
          </T>
        )}
        <View style={[styles.bottom, { padding: compact ? 8 : 14 }]}>
          {!compact && (
            <T size={9.5} weight="semibold" color={colors.primaryOnDark} style={{ letterSpacing: 1.7, textTransform: "uppercase" }}>
              E-book · {ebook.category}
            </T>
          )}
          <T
            weight="bold"
            size={compact ? 10.5 : 17}
            color={colors.secondaryForeground}
            numberOfLines={compact ? 3 : 4}
            leading={1.2}
            style={{ marginTop: compact ? 0 : 4, letterSpacing: -0.3 }}
          >
            {ebook.title}
          </T>
        </View>
      </View>
    </View>
  );
}

const corners = { borderTopRightRadius: 16, borderBottomRightRadius: 16, borderTopLeftRadius: 6, borderBottomLeftRadius: 6 };

const styles = StyleSheet.create({
  shadowBox: { aspectRatio: 3 / 4, ...corners, backgroundColor: colors.secondary },
  cover: { flex: 1, overflow: "hidden", ...corners },
  topFade: { position: "absolute", top: 0, left: 0, right: 0, height: 80 },
  spine: { position: "absolute", top: 0, bottom: 0, left: 0, width: 12 },
  brand: { position: "absolute", top: 14, left: 14, letterSpacing: 2 },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
