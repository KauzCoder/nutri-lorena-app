import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight, Search } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { EbookCover } from "@/components/site/EbookCover";
import { PostCard } from "@/components/site/PostCard";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, Loading, Message } from "@/components/ui/States";
import { Eyebrow, Heading, T } from "@/components/ui/Typography";
import { useCatalog, usePosts } from "@/hooks/queries";
import { useGrid } from "@/hooks/useGrid";
import { POST_CATEGORIES } from "@/lib/content";
import { resolveImage } from "@/lib/images";
import { colors, fonts, radius, shadow, withAlpha } from "@/theme/tokens";

const categories: string[] = ["Todos", ...POST_CATEGORIES];

export default function BlogScreen() {
  const posts = usePosts();
  const catalog = useCatalog();
  const [category, setCategory] = useState("Todos");
  const [query, setQuery] = useState("");
  const grid = useGrid({ phone: 1, tablet: 2, wide: 3, gap: 20 });

  const all = posts.data ?? [];
  const [featured, ...rest] = all;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (p) =>
        (category === "Todos" || p.category === category) &&
        (!q || p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q)),
    );
  }, [category, query, all]);

  if (posts.isPending) return <Loading />;
  if (posts.isError) return <ErrorState onRetry={() => posts.refetch()} />;
  if (all.length === 0)
    return <Message image="bowl" title="Novos artigos em breve" text="A nutricionista está preparando conteúdos sobre alimentação, receitas e bem-estar." />;

  const showFeatured = category === "Todos" && !query.trim();
  const list = showFeatured ? rest : filtered;
  const ebooks = catalog.data?.ebooks ?? [];

  return (
    <Screen
      refreshing={posts.isRefetching}
      onRefresh={() => {
        posts.refetch();
        catalog.refetch();
      }}
    >
      {/* Abertura */}
      <View style={{ paddingTop: 24, paddingBottom: 28 }}>
        <View style={styles.badge}>
          <View style={styles.dot} />
          <T size={12} weight="semibold">
            Blog
          </T>
        </View>
        <Heading size={38} style={{ marginTop: 18 }}>
          Comer bem, viver <Heading size={38} color={colors.highlight}>melhor.</Heading>
        </Heading>
        <T size={16} color={colors.mutedForeground} leading={1.5} style={{ marginTop: 14, maxWidth: 560 }}>
          Dicas práticas de alimentação, receitas e bem-estar, baseadas em ciência e pensadas para a sua rotina.
        </T>
      </View>

      {/* Destaque */}
      {showFeatured && featured && (
        <Pressable
          onPress={() => router.push({ pathname: "/blog/[slug]", params: { slug: featured.slug } })}
          accessibilityRole="link"
          accessibilityLabel={`Artigo em destaque: ${featured.title}. ${featured.readMinutes} minutos de leitura`}
          style={({ pressed }) => [styles.featured, pressed && { opacity: 0.93 }]}
        >
          <View style={{ borderRadius: radius.huge, overflow: "hidden", flexDirection: grid.columns > 1 ? "row" : "column" }}>
            <Image
              source={resolveImage(featured.image)}
              style={grid.columns > 1 ? { flex: 1, minHeight: 320 } : { width: "100%", aspectRatio: 4 / 3 }}
              contentFit="cover"
              priority="high"
              accessible={false}
            />
            <View style={{ flex: grid.columns > 1 ? 1 : undefined, padding: 24, justifyContent: "center" }}>
              <Eyebrow>Destaque · {featured.category}</Eyebrow>
              <Heading size={26} style={{ marginTop: 10 }}>
                {featured.title}
              </Heading>
              <T color={colors.mutedForeground} leading={1.5} style={{ marginTop: 10 }}>
                {featured.excerpt}
              </T>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 20 }}>
                <T size={14} weight="semibold" color={colors.highlight}>
                  Ler artigo
                </T>
                <ArrowRight size={16} color={colors.highlight} />
              </View>
            </View>
          </View>
        </Pressable>
      )}

      {/* Filtros */}
      <View style={{ marginTop: 40, gap: 14 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
          {categories.map((c) => (
            <Button key={c} size="sm" rounded variant={c === category ? "chipActive" : "chip"} onPress={() => setCategory(c)}>
              {c}
            </Button>
          ))}
        </ScrollView>
        <View style={styles.search}>
          <Search size={16} color={colors.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar artigos"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Buscar artigos"
            returnKeyType="search"
            style={styles.searchInput}
          />
        </View>
      </View>

      {list.length === 0 ? (
        <T color={colors.mutedForeground} align="center" style={{ marginTop: 40 }}>
          Nenhum artigo encontrado.
        </T>
      ) : (
        <View style={{ marginTop: 24, flexDirection: "row", flexWrap: "wrap", gap: grid.gap }}>
          {list.map((p) => (
            <PostCard key={p.slug} post={p} style={{ width: grid.itemWidth }} />
          ))}
        </View>
      )}

      {/* Chamada para a loja */}
      <View style={styles.store}>
        <Eyebrow>Loja de e-books</Eyebrow>
        <Heading size={30} color={colors.secondaryForeground} style={{ marginTop: 10 }}>
          Leve a nutrição para a sua cozinha.
        </Heading>
        <T color={withAlpha(colors.secondaryForeground, 0.75)} leading={1.5} style={{ marginTop: 10 }}>
          Receitas, guias de treino e bem-estar em e-books práticos para você aplicar no dia a dia.
        </T>
        <Button size="xl" iconRight={ArrowRight} style={{ marginTop: 22, alignSelf: "flex-start" }} onPress={() => router.navigate("/ebooks")}>
          Conhecer os e-books
        </Button>
        {ebooks.length > 0 && (
          <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "flex-end", gap: 12, marginTop: 28 }}>
            {ebooks.slice(0, 3).map((e, i) => (
              <EbookCover key={e.slug} ebook={e} compact style={i === 1 ? { width: 116, transform: [{ translateY: -14 }] } : { width: 96 }} />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", backgroundColor: colors.card, borderRadius: radius.full, paddingHorizontal: 12, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  featured: { borderRadius: radius.huge, backgroundColor: colors.card, ...shadow.soft },
  search: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 16 },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.foreground, paddingVertical: 10 },
  store: { marginTop: 56, borderRadius: radius.huge, backgroundColor: colors.secondary, padding: 28, overflow: "hidden" },
});
