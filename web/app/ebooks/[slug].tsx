import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Bookmark, BookmarkCheck, Check, FileText, ListChecks, Share2, Star, Utensils, type LucideIcon } from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View, type ScrollViewInstance, type StyleProp, type ViewStyle } from "react-native";
import { api, type EbookReviewsDto } from "@/api";
import { BuyButton } from "@/components/site/BuyButton";
import { DiscountRing } from "@/components/site/DiscountRing";
import { EbookCover } from "@/components/site/EbookCover";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, Loading, Message } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { Heading, T } from "@/components/ui/Typography";
import { useCatalog, useEbookReviews } from "@/hooks/queries";
import { AUTHOR, dateTime, formatPrice } from "@/lib/content";
import { env, SCHEDULE_URL } from "@/lib/env";
import { useSaved } from "@/lib/saved";
import { openWeb } from "@/lib/web";
import { colors, radius, withAlpha } from "@/theme/tokens";

const INK_TEXT = withAlpha(colors.inkForeground, 0.85);

export default function EbookScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const catalog = useCatalog();
  const reviews = useEbookReviews(slug);
  const { saved, toggle } = useSaved(slug);
  const toast = useToast();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const contentY = useRef(0);
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [couponCode, setCouponCode] = useState("");

  if (catalog.isPending) return <Loading dark />;
  if (catalog.isError) return <ErrorState onRetry={() => catalog.refetch()} />;

  const { ebooks, settings } = catalog.data;
  const ebook = ebooks.find((e) => e.slug === slug);
  if (!ebook) return <Message title="E-book não encontrado" action="Ver todos os e-books" onAction={() => router.navigate("/ebooks")} />;

  const others = ebooks.filter((e) => e.slug !== ebook.slug);
  const similar = [...others].sort((a, b) => Number(b.category === ebook.category) - Number(a.category === ebook.category)).slice(0, 3);
  const discount = ebook.oldPrice ? Math.round((1 - ebook.price / ebook.oldPrice) * 100) : null;
  const tags = [ebook.category, `${ebook.pages} páginas`, ebook.recipes ? `${ebook.recipes} receitas` : null, ebook.badge].filter(
    (t): t is string => !!t,
  );
  const open = (s: string) => router.push({ pathname: "/ebooks/[slug]", params: { slug: s } });

  async function onToggleSaved() {
    const isSaved = await toggle();
    toast(isSaved ? "E-book salvo na sua lista." : "Removido da sua lista.");
  }

  async function onShare() {
    const url = `${env.webUrl}/ebooks/${ebook!.slug}`;
    try {
      await Share.share({ title: ebook!.title, message: `${ebook!.title} — ${url}`, url });
    } catch {
      /* usuário fechou o compartilhamento */
    }
  }

  return (
    <Screen ref={scrollRef} background={colors.ink} refreshing={catalog.isRefetching} onRefresh={() => catalog.refetch()}>
      <StatusBar style="light" />

      {/* Capa + cartão de informações com barra de ações */}
      <View style={wide ? { flexDirection: "row", alignItems: "flex-start", gap: 40, paddingTop: 24 } : undefined}>
      <View style={{ alignItems: "center", paddingTop: 8 }}>
        <EbookCover ebook={ebook} priority glow style={{ width: wide ? 300 : 220 }} />
      </View>

      <View style={[styles.infoCard, wide && { flex: 1, marginTop: 0 }]}>
        <View style={{ flexDirection: "row", gap: 16, padding: 22 }}>
          <View style={{ flex: 1 }}>
            <Heading size={26} color={colors.inkForeground}>
              {ebook.title}
            </Heading>
            <T size={14} color={colors.inkMuted} style={{ marginTop: 4 }}>
              Por {AUTHOR}  |  E-book em PDF
            </T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
              {tags.map((t) => (
                <View key={t} style={styles.tag}>
                  <T size={12} weight="semibold" color={colors.tagForeground}>
                    {t}
                  </T>
                </View>
              ))}
            </View>
            <T color={INK_TEXT} leading={1.6} style={{ marginTop: 16 }}>
              {ebook.subtitle}
            </T>
            <T size={14} weight="semibold" color={colors.inkMuted} style={{ marginTop: 12 }}>
              — {AUTHOR}, nutricionista
            </T>
          </View>
          {discount !== null && discount > 0 && <DiscountRing value={discount} />}
        </View>
        {env.apiMode === "nest" && (
          <View style={{ paddingHorizontal: 22, paddingBottom: 16 }}>
            <Field
              label="Cupom de desconto (opcional)"
              value={couponCode}
              onChangeText={setCouponCode}
              placeholder="Digite seu cupom"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={32}
            />
          </View>
        )}
        <View style={styles.actions}>
          <ActionButton icon={saved ? BookmarkCheck : Bookmark} label={saved ? "Salvo" : "Salvar"} active={saved} onPress={onToggleSaved} />
          <ActionButton icon={Share2} label="Compartilhar" onPress={onShare} />
          <ActionButton icon={ListChecks} label="Conteúdo" onPress={() => scrollRef.current?.scrollTo({ y: contentY.current - 12, animated: true })} />
          <View style={styles.actionCell}>
            <BuyButton kind="ebook" slug={ebook.slug} couponCode={couponCode} disabled={!ebook.available} style={{ minHeight: 56, borderRadius: 0, alignSelf: "stretch" }}>
              {ebook.available ? "Comprar" : "Indisponível"}
            </BuyButton>
          </View>
        </View>
      </View>
      </View>

      {api.listEbookReviews && <EbookReviewsSection reviews={reviews.data} loading={reviews.isPending} failed={reviews.isError} />}

      {/* Sobre a autora */}
      <View style={[styles.panel, { marginTop: 32 }]}>
        <T size={14} weight="semibold" color={colors.inkForeground}>
          Sobre a autora
        </T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 }}>
          <View style={styles.avatar}>
            <T size={18} weight="bold" color={colors.primaryForeground}>
              LM
            </T>
          </View>
          <View>
            <T weight="semibold" color={colors.inkForeground}>
              {AUTHOR}
            </T>
            <T size={12} color={colors.inkMuted}>
              Nutricionista · CRN 76457
            </T>
          </View>
        </View>
        <T size={14} color={colors.inkMuted} leading={1.6} style={{ marginTop: 14 }}>
          Lorena Mendes é nutricionista e cria conteúdos sobre saúde, alimentação e bem-estar com ciência e propósito, para
          quem quer comer melhor sem dietas radicais.
        </T>
        {others.length > 0 && (
          <>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 22 }}>
              <T size={14} weight="semibold" color={colors.inkForeground}>
                Outros e-books
              </T>
              <Pressable onPress={() => router.navigate("/ebooks")} accessibilityRole="link" hitSlop={12}>
                <T size={14} color={colors.inkMuted} style={{ textDecorationLine: "underline" }}>
                  Ver todos
                </T>
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              {others.slice(0, 4).map((e) => (
                <Pressable key={e.slug} style={{ flex: 1 }} onPress={() => open(e.slug)} accessibilityRole="link" accessibilityLabel={e.title}>
                  <EbookCover ebook={e} compact />
                </Pressable>
              ))}
            </View>
          </>
        )}
      </View>

      {/* Descrição longa */}
      <View style={{ marginTop: 32, maxWidth: 760 }} onLayout={(e) => (contentY.current = e.nativeEvent.layout.y)}>
        <T color={INK_TEXT} leading={1.65}>
          {ebook.description}
        </T>

        {ebook.includes.length > 0 && (
          <>
            <Heading size={18} color={colors.inkForeground} style={{ marginTop: 28 }}>
              O que você vai encontrar
            </Heading>
            <View style={{ gap: 12, marginTop: 14 }}>
              {ebook.includes.map((it) => (
                <View key={it} style={{ flexDirection: "row", gap: 12 }}>
                  <View style={styles.check}>
                    <Check size={12} color={colors.primaryForeground} strokeWidth={3} />
                  </View>
                  <T size={14} color={INK_TEXT} leading={1.45} style={{ flex: 1 }}>
                    {it}
                  </T>
                </View>
              ))}
            </View>
          </>
        )}

        {ebook.forWho.length > 0 && (
          <>
            <Heading size={18} color={colors.inkForeground} style={{ marginTop: 28 }}>
              Para quem é
            </Heading>
            <View style={{ gap: 10, marginTop: 14 }}>
              {ebook.forWho.map((it) => (
                <View key={it} style={{ flexDirection: "row", gap: 12 }}>
                  <View style={styles.bullet} />
                  <T size={14} color={INK_TEXT} leading={1.45} style={{ flex: 1 }}>
                    {it}
                  </T>
                </View>
              ))}
            </View>
          </>
        )}
      </View>

      {/* Formatos */}
      <View style={{ marginTop: 40, gap: 16, flexDirection: wide ? "row" : "column" }}>
        <FormatCard
          style={wide ? { flex: 1 } : undefined}
          cover={<EbookCover ebook={ebook} compact style={{ width: 96 }} />}
          title="E-book em PDF"
          price={formatPrice(ebook.price)}
          text={`Ou 3x de ${formatPrice(ebook.price / 3)}. Enviado para o seu e-mail logo após o pagamento.`}
          action={
            <BuyButton kind="ebook" slug={ebook.slug} couponCode={couponCode} disabled={!ebook.available} size="sm">
              {ebook.available ? "Comprar" : "Indisponível"}
            </BuyButton>
          }
        />
        {settings.bundleAvailable && (
          <FormatCard
          style={wide ? { flex: 1 } : undefined}
            cover={
              <View style={{ flexDirection: "row" }}>
                {ebooks.slice(0, 3).map((e, i) => (
                  <View key={e.slug} style={{ marginLeft: i === 0 ? 0 : -22, borderWidth: 2, borderColor: colors.inkCard, borderRadius: 8 }}>
                    <EbookCover ebook={e} compact style={{ width: 80 }} />
                  </View>
                ))}
              </View>
            }
            title={settings.bundleTitle}
            price={formatPrice(settings.bundlePrice)}
            text={`Todos os ${ebooks.length} e-books em um pacote, com acesso pelo seu e-mail.`}
            action={
              <BuyButton kind="bundle" couponCode={couponCode} size="sm">
                Comprar
              </BuyButton>
            }
          />
        )}
        <FormatCard
          style={wide ? { flex: 1 } : undefined}
          cover={
            <View style={styles.lmBox}>
              <T size={24} weight="bold" color={colors.tagForeground}>
                LM
              </T>
            </View>
          }
          title="Consulta individual"
          price="Plano sob medida"
          text="Quer um acompanhamento só seu? Agende uma consulta com a nutricionista."
          action={
            <Button variant="inkOutline" size="sm" onPress={() => openWeb(SCHEDULE_URL)}>
              Agendar
            </Button>
          }
        />
      </View>

      {/* Semelhantes */}
      {similar.length > 0 && (
        <View style={{ marginTop: 40 }}>
          <Heading size={18} color={colors.inkForeground}>
            E-books semelhantes
          </Heading>
          <View style={{ gap: 20, marginTop: 18 }}>
            {similar.map((e) => (
              <Pressable key={e.slug} onPress={() => open(e.slug)} accessibilityRole="link" style={{ flexDirection: "row", gap: 16 }}>
                <EbookCover ebook={e} compact style={{ width: 80 }} />
                <View style={{ flex: 1, paddingTop: 4 }}>
                  <T weight="semibold" color={colors.inkForeground} leading={1.3}>
                    {e.title}
                  </T>
                  <T size={12} color={colors.inkMuted} style={{ marginTop: 4 }}>
                    Por {AUTHOR}  |  {e.category}
                  </T>
                  <T size={14} weight="bold" color={colors.primaryOnDark} style={{ marginTop: 8 }}>
                    {formatPrice(e.price)}
                  </T>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                    {e.recipes ? <Utensils size={12} color={colors.inkMuted} /> : <FileText size={12} color={colors.inkMuted} />}
                    <T size={12} color={colors.inkMuted}>
                      {e.recipes ? `${e.recipes} receitas` : `${e.pages} páginas`}
                    </T>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}

function EbookReviewsSection({ reviews, loading, failed }: { reviews?: EbookReviewsDto; loading: boolean; failed: boolean }) {
  return (
    <View style={[styles.panel, { marginTop: 32 }]}>
      <Heading size={20} color={colors.inkForeground}>
        Avaliações de quem comprou
      </Heading>
      {loading ? (
        <T size={14} color={colors.inkMuted} style={{ marginTop: 10 }}>Carregando avaliações…</T>
      ) : failed ? (
        <T size={14} color={colors.inkMuted} style={{ marginTop: 10 }}>Não foi possível carregar as avaliações agora.</T>
      ) : !reviews || reviews.total === 0 ? (
        <T size={14} color={colors.inkMuted} style={{ marginTop: 10 }}>Este e-book ainda não tem avaliações aprovadas.</T>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
            <Star size={16} color={colors.primary} fill={colors.primary} />
            <T size={14} weight="semibold" color={colors.inkForeground}>
              {reviews.averageRating?.toFixed(1)} de 5 · {reviews.total} {reviews.total === 1 ? "avaliação" : "avaliações"}
            </T>
          </View>
          <View style={{ gap: 14, marginTop: 16 }}>
            {reviews.items.slice(0, 5).map((review) => (
              <View key={review.id} style={{ borderTopWidth: 1, borderTopColor: colors.inkBorder, paddingTop: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} size={14} color={colors.primary} fill={i < review.rating ? colors.primary : "transparent"} />
                  ))}
                  <T size={12} color={colors.inkMuted} style={{ marginLeft: 6 }}>{dateTime(review.createdAt)}</T>
                </View>
                <T size={14} color={colors.inkForeground} leading={1.5} style={{ marginTop: 6 }}>{review.comment}</T>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

function ActionButton({ icon: Icon, label, onPress, active }: { icon: LucideIcon; label: string; onPress: () => void; active?: boolean }) {
  const color = active ? colors.primary : colors.inkMuted;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={active === undefined ? undefined : { selected: active }} style={({ pressed }) => [styles.actionCell, styles.action, pressed && { backgroundColor: colors.ink }]}>
      <Icon size={16} color={color} />
      <T size={14} weight="semibold" color={color}>
        {label}
      </T>
    </Pressable>
  );
}

function FormatCard({
  cover,
  title,
  price,
  text,
  action,
  style,
}: {
  cover: ReactNode;
  title: string;
  price: string;
  text: string;
  action: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.format, style]}>
      <View style={styles.formatTop}>{cover}</View>
      <View style={{ padding: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T weight="semibold" color={colors.inkForeground}>
              {title}
            </T>
            <T size={14} weight="bold" color={colors.primaryOnDark} style={{ marginTop: 2 }}>
              {price}
            </T>
          </View>
          {action}
        </View>
        <T size={12} color={colors.inkMuted} leading={1.55} style={{ marginTop: 12 }}>
          {text}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  infoCard: { marginTop: 28, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.inkBorder, backgroundColor: colors.inkCard, overflow: "hidden" },
  tag: { borderRadius: radius.full, backgroundColor: colors.tag, paddingHorizontal: 12, paddingVertical: 4 },
  actions: { flexDirection: "row", flexWrap: "wrap", borderTopWidth: 1, borderTopColor: colors.inkBorder },
  actionCell: { width: "50%", minHeight: 56, borderColor: colors.inkBorder, borderRightWidth: 1, borderBottomWidth: 1 },
  action: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  panel: { borderRadius: radius.xxl, backgroundColor: colors.inkCard, padding: 22 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  check: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 8 },
  format: { borderRadius: radius.xxl, backgroundColor: colors.inkCard, overflow: "hidden" },
  formatTop: { height: 176, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(colors.ink, 0.4) },
  lmBox: { width: 96, height: 96, borderRadius: radius.xxl, backgroundColor: colors.tag, alignItems: "center", justifyContent: "center" },
});
