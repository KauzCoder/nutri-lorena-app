import { Image } from "expo-image";
import { router } from "expo-router";
import { Clock } from "lucide-react-native";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { resolveImage } from "@/lib/images";
import type { Post } from "@/lib/types";
import { colors, radius, shadow } from "@/theme/tokens";
import { Eyebrow, T } from "../ui/Typography";

export function PostCard({ post, style }: { post: Post; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/blog/[slug]", params: { slug: post.slug } })}
      accessibilityRole="link"
      accessibilityLabel={`${post.title}. ${post.readMinutes} minutos de leitura`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }, style]}
    >
      <View style={styles.inner}>
        <Image source={resolveImage(post.image)} style={styles.image} contentFit="cover" transition={150} accessible={false} />
        <View style={styles.body}>
          <Eyebrow>{post.category}</Eyebrow>
          <T size={18} weight="bold" leading={1.3} style={{ marginTop: 8 }}>
            {post.title}
          </T>
          <T size={14} color={colors.mutedForeground} numberOfLines={2} leading={1.45} style={{ marginTop: 8 }}>
            {post.excerpt}
          </T>
          <View style={styles.meta}>
            <Clock size={14} color={colors.mutedForeground} />
            <T size={12} color={colors.mutedForeground}>
              {post.readMinutes} min de leitura · {post.date}
            </T>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xxl, backgroundColor: colors.card, ...shadow.soft },
  inner: { borderRadius: radius.xxl, overflow: "hidden" },
  image: { width: "100%", aspectRatio: 4 / 3 },
  body: { padding: 20 },
  meta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 16 },
});
