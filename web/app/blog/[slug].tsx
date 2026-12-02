import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowRight, Clock } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { EbookCover } from "@/components/site/EbookCover";
import { PostBodyView } from "@/components/site/PostBodyView";
import { PostCard } from "@/components/site/PostCard";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, Loading, Message } from "@/components/ui/States";
import { Eyebrow, Heading, T } from "@/components/ui/Typography";
import { useCatalog, usePost, usePosts } from "@/hooks/queries";
import { useGrid } from "@/hooks/useGrid";
import { AUTHOR } from "@/lib/content";
import { resolveImage } from "@/lib/images";
import { colors, radius, shadow } from "@/theme/tokens";

export default function PostScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const post = usePost(slug);
  const posts = usePosts();
  const catalog = useCatalog();
  const grid = useGrid({ phone: 1, tablet: 2, wide: 3, gap: 20 });

  if (post.isPending) return <Loading />;
  if (post.isError) return <ErrorState onRetry={() => post.refetch()} />;
  if (!post.data) return <Message title="Artigo não encontrado" action="Voltar ao blog" onAction={() => router.navigate("/")} />;

  const p = post.data;
  const related = (posts.data ?? []).filter((x) => x.slug !== p.slug).slice(0, 3);
  const ebooks = catalog.data?.ebooks ?? [];
  const ebook = ebooks.find((e) => e.category === p.category) ?? ebooks[0];

  return (
    <Screen refreshing={post.isRefetching} onRefresh={() => post.refetch()}>
      <View style={styles.column}>
        <Eyebrow>{p.category}</Eyebrow>
        <Heading size={32} style={{ marginTop: 10 }}>
          {p.title}
        </Heading>
        <T size={17} color={colors.mutedForeground} leading={1.5} style={{ marginTop: 12 }}>
          {p.excerpt}
        </T>
        <View style={styles.authorRow}>
          <View style={styles.initials} accessible={false} importantForAccessibility="no-hide-descendants">
            <T size={12} weight="bold" color={colors.secondaryForeground}>
              LM
            </T>
          </View>
          <T size={14} color={colors.mutedForeground} style={{ flexShrink: 1 }}>
            <T size={14} weight="semibold">
              {AUTHOR}
            </T>{" "}
            · {p.date}
          </T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Clock size={14} color={colors.mutedForeground} />
            <T size={14} color={colors.mutedForeground}>
              {p.readMinutes} min
            </T>
          </View>
        </View>
      </View>

      <View style={styles.cover}>
        <Image source={resolveImage(p.image)} style={{ width: "100%", aspectRatio: 16 / 9 }} contentFit="cover" priority="high" accessibilityLabel={p.title} />
      </View>

      <View style={[styles.column, { marginTop: 32, gap: 20 }]}>
        <PostBodyView blocks={p.body} />
        <View style={styles.disclaimer}>
          <T size={14} color={colors.mutedForeground} leading={1.5}>
            Este conteúdo é educativo e não substitui uma avaliação individual com nutricionista.
          </T>
        </View>
      </View>

      {ebook && (
        <View style={styles.reco}>
          <Eyebrow>E-book recomendado</Eyebrow>
          <View style={{ flexDirection: "row", gap: 16, marginTop: 14 }}>
            <EbookCover ebook={ebook} style={{ width: 110 }} />
            <View style={{ flex: 1, justifyContent: "center" }}>
              <T weight="bold" leading={1.3}>
                {ebook.title}
              </T>
              <T size={14} color={colors.mutedForeground} leading={1.4} style={{ marginTop: 4 }}>
                {ebook.subtitle}
              </T>
            </View>
          </View>
          <Button
            iconRight={ArrowRight}
            fullWidth
            style={{ marginTop: 18 }}
            onPress={() => router.push({ pathname: "/ebooks/[slug]", params: { slug: ebook.slug } })}
          >
            Ver e-book
          </Button>
        </View>
      )}

      {related.length > 0 && (
        <View style={{ marginTop: 48 }}>
          <Heading size={24}>Continue lendo</Heading>
          <View style={{ marginTop: 18, flexDirection: "row", flexWrap: "wrap", gap: grid.gap }}>
            {related.map((r) => (
              <PostCard key={r.slug} post={r} style={{ width: grid.itemWidth }} />
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  column: { width: "100%", maxWidth: 768, alignSelf: "center", paddingTop: 8 },
  authorRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 18 },
  initials: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  cover: { width: "100%", maxWidth: 960, alignSelf: "center", marginTop: 28, borderRadius: radius.huge, overflow: "hidden", backgroundColor: colors.muted },
  disclaimer: { borderRadius: radius.xxl, backgroundColor: colors.muted, paddingHorizontal: 20, paddingVertical: 16 },
  reco: { width: "100%", maxWidth: 768, alignSelf: "center", marginTop: 40, borderRadius: radius.xxxl, backgroundColor: colors.card, padding: 20, ...shadow.soft },
});
