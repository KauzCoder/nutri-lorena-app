import { useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { CheckCircle2, LayoutDashboard, LifeBuoy, LogOut, Mail, RefreshCw, Star, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { api, errorMessage, NeedsWebError, type LibraryItemDto } from "@/api";
import { auth } from "@/auth";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { ErrorState, Loading, Message } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { Eyebrow, Heading, T } from "@/components/ui/Typography";
import { queryKeys, useCatalog, useLibrary } from "@/hooks/queries";
import { useAuth } from "@/lib/auth-context";
import { dateTime, formatPrice } from "@/lib/content";
import { DELIVERY_LABEL, ORDER_LABEL, type DeliveryStatus } from "@/lib/delivery-rules";
import { resolveImage } from "@/lib/images";
import { openWeb } from "@/lib/web";
import { colors, radius, shadow, withAlpha } from "@/theme/tokens";

const STATUS_STYLE: Record<DeliveryStatus, { bg: string; fg: string }> = {
  pending: { bg: colors.muted, fg: colors.mutedForeground },
  sent: { bg: colors.secondary, fg: colors.secondaryForeground },
  failed: { bg: withAlpha(colors.destructive, 0.15), fg: colors.destructive },
  confirmed: { bg: withAlpha(colors.primary, 0.15), fg: colors.foreground },
};

const mailto = (to: string, subject: string, body?: string) =>
  `mailto:${to}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ""}`;

export default function AccountScreen() {
  const { session, ready, isAdmin, signOut } = useAuth();
  const library = useLibrary(!!session);
  const catalog = useCatalog();

  if (!ready) return <Loading />;
  if (!session)
    return (
      <Message
        image="breakfast"
        title="Entre para ver suas compras"
        text="Na sua conta ficam os e-books comprados e o status de entrega de cada um."
        action="Entrar ou criar conta"
        onAction={() => router.push("/auth")}
      />
    );
  if (library.isPending) return <Loading />;
  if (library.isError) return <ErrorState onRetry={() => library.refetch()} />;

  const support = catalog.data?.settings.supportEmail ?? "";
  const { items, orders, maxResends } = library.data;

  return (
    <Screen maxWidth={760} refreshing={library.isRefetching} onRefresh={() => library.refetch()}>
      <View style={{ paddingTop: 24 }}>
        <Eyebrow>Área do cliente</Eyebrow>
        <Heading size={32} style={{ marginTop: 6 }}>
          Minhas compras
        </Heading>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
          <Mail size={16} color={colors.mutedForeground} style={{ marginTop: 2 }} />
          <T size={14} color={colors.mutedForeground} leading={1.45} style={{ flex: 1 }}>
            Os PDFs são enviados somente por e-mail para{" "}
            <T size={14} weight="bold">
              {session.user.email}
            </T>
            .
          </T>
        </View>
      </View>

      {items.length === 0 ? (
        <View style={[styles.card, { marginTop: 28, padding: 32, alignItems: "center" }]}>
          <Heading size={20} align="center">
            Você ainda não tem e-books
          </Heading>
          <T size={14} color={colors.mutedForeground} align="center" style={{ marginTop: 8 }}>
            Depois da compra, eles aparecem aqui.
          </T>
          <Button size="lg" rounded style={{ marginTop: 20 }} onPress={() => router.navigate("/ebooks")}>
            Conhecer a loja
          </Button>
        </View>
      ) : (
        <View style={{ marginTop: 24, gap: 16 }}>
          {items.map((item) => (
            <PurchaseRow key={item.id} item={item} support={support} max={maxResends} />
          ))}
        </View>
      )}

      {orders.length > 0 && (
        <View style={{ marginTop: 40 }}>
          <Heading size={20}>Pedidos</Heading>
          <View style={[styles.card, { marginTop: 14, paddingHorizontal: 20 }]}>
            {orders.map((o, i) => (
              <View key={o.id} style={[styles.orderRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <T size={14} weight="semibold">
                    {o.title}
                  </T>
                  <T size={13} color={colors.mutedForeground}>
                    {dateTime(o.createdAt)}
                    {o.environment === "test" && " · pagamento de teste"}
                  </T>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <T size={14} weight="semibold">
                    {formatPrice(o.amount)}
                  </T>
                  <T size={13} color={colors.mutedForeground}>
                    {ORDER_LABEL[o.status] ?? o.status}
                  </T>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {!!support && (
        <View style={styles.support}>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
            <LifeBuoy size={20} color={colors.secondaryForeground} />
            <T size={14} color={colors.secondaryForeground} style={{ flex: 1 }} leading={1.4}>
              Algum problema com seu e-book? Nossa equipe resolve para você.
            </T>
          </View>
          <Button style={{ marginTop: 16, alignSelf: "flex-start" }} onPress={() => Linking.openURL(mailto(support, "Ajuda com meu e-book"))}>
            Falar com o suporte
          </Button>
        </View>
      )}

      <View style={{ marginTop: 28, gap: 10 }}>
        {isAdmin && (
          <Button variant="pill" icon={LayoutDashboard} onPress={() => openWeb("/admin")}>
            Abrir painel da loja (site)
          </Button>
        )}
        <Button variant="ghost" icon={LogOut} onPress={() => signOut()}>
          Sair da conta
        </Button>
      </View>

      {auth.deleteAccount && <DeleteAccount />}
    </Screen>
  );
}

/** Exclusão da conta dentro do app (exigida pela App Store e pelo Google Play). */
function DeleteAccount() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      await auth.deleteAccount!(password);
      toast.success("Sua conta foi excluída.");
    } catch (e) {
      toast.error(errorMessage(e, "Não foi possível excluir a conta agora."));
      setBusy(false);
    }
  }

  if (!open)
    return (
      <Button variant="ghost" size="sm" icon={Trash2} style={{ marginTop: 8, alignSelf: "center" }} onPress={() => setOpen(true)}>
        Excluir minha conta
      </Button>
    );

  return (
    <View style={[styles.card, { marginTop: 16, padding: 20, gap: 12 }]}>
      <Heading size={18}>Excluir minha conta</Heading>
      <T size={14} color={colors.mutedForeground} leading={1.45}>
        Seus dados pessoais são apagados e você perde o acesso aos e-books comprados por este app. Os registros de venda
        ficam guardados sem seu nome e e-mail, como exige a lei. Não é possível desfazer.
      </T>
      <Field
        label="Confirme sua senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button variant="destructive" size="sm" icon={Trash2} loading={busy} disabled={password.length < 8} onPress={confirm}>
          Excluir definitivamente
        </Button>
        <Button
          variant="pill"
          size="sm"
          disabled={busy}
          onPress={() => {
            setOpen(false);
            setPassword("");
          }}
        >
          Cancelar
        </Button>
      </View>
    </View>
  );
}

function PurchaseRow({ item, support, max }: { item: LibraryItemDto; support: string; max: number }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const title = item.ebook?.title ?? "E-book";
  const status = STATUS_STYLE[item.status];

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      if (e instanceof NeedsWebError) {
        toast(e.message);
        await openWeb(e.webPath);
      } else toast.error(errorMessage(e, "Não foi possível concluir agora."));
    } finally {
      setBusy(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.library });
    }
  }

  const onResend = () =>
    run(async () => {
      const res = await api.resendDelivery(item.id);
      if (res.sent) toast.success(`Enviamos o e-mail novamente para ${item.email}.`);
      else toast.error(res.error ?? "Não foi possível reenviar agora.");
    });

  const onConfirm = () =>
    run(async () => {
      await api.confirmReceived(item.id);
      toast.success("Obrigada! Entrega confirmada.");
    });

  const supportHref = mailto(
    support,
    `Problema na entrega: ${title}`,
    `Olá! Comprei o e-book "${title}" com o e-mail ${item.email} e não consegui recebê-lo.`,
  );

  return (
    <View style={[styles.card, { padding: 16 }]}>
      <View style={{ flexDirection: "row", gap: 14 }}>
        <Image source={resolveImage(item.ebook?.image)} style={styles.thumb} contentFit="cover" accessible={false} />
        <View style={{ flex: 1 }}>
          <T weight="bold">{title}</T>
          <View style={[styles.status, { backgroundColor: status.bg }]}>
            <T size={12} weight="semibold" color={status.fg}>
              {DELIVERY_LABEL[item.status]}
            </T>
          </View>
          <T size={12} color={colors.mutedForeground} style={{ marginTop: 6 }}>
            {item.status === "confirmed" && item.confirmedAt
              ? `Confirmado em ${dateTime(item.confirmedAt)}`
              : item.lastSentAt
                ? `Último envio em ${dateTime(item.lastSentAt)}`
                : `Comprado em ${dateTime(item.purchasedAt)}`}
          </T>
          {item.status === "failed" && item.error && (
            <T size={12} color={colors.destructive} style={{ marginTop: 4 }}>
              {item.error}
            </T>
          )}
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
        <Button variant="pill" size="sm" icon={RefreshCw} disabled={busy || item.resendsLeft === 0} onPress={onResend}>
          {`Reenviar e-mail (${item.resendsLeft}/${max} hoje)`}
        </Button>
        {item.status === "sent" && (
          <Button variant="pill" size="sm" icon={CheckCircle2} disabled={busy} onPress={onConfirm}>
            Já recebi
          </Button>
        )}
        {(item.status === "failed" || item.resendsLeft === 0) && !!support && (
          <Button size="sm" icon={LifeBuoy} onPress={() => Linking.openURL(supportHref)}>
            Falar com o suporte
          </Button>
        )}
      </View>
      {item.review ? (
        <T size={13} color={colors.mutedForeground} style={{ marginTop: 14 }}>
          {item.review.status === "pending"
            ? "Sua avaliação está aguardando aprovação."
            : item.review.status === "approved"
              ? "Obrigada por avaliar este e-book!"
              : "Sua avaliação não foi aprovada."}
        </T>
      ) : api.submitReview ? (
        <View style={{ marginTop: 16, gap: 10 }}>
          <T size={14} weight="semibold">Como foi sua experiência?</T>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {Array.from({ length: 5 }, (_, i) => {
              const rating = i + 1;
              return (
                <Pressable key={rating} onPress={() => setReviewRating(rating)} accessibilityRole="button" accessibilityLabel={`${rating} de 5 estrelas`}>
                  <Star size={24} color={colors.primary} fill={rating <= reviewRating ? colors.primary : "transparent"} />
                </Pressable>
              );
            })}
          </View>
          <Field
            label="Seu comentário"
            value={reviewComment}
            onChangeText={setReviewComment}
            placeholder="Conte o que achou do e-book"
            multiline
            maxLength={2000}
            textAlignVertical="top"
            style={{ height: 88, paddingTop: 12 }}
          />
          <Button
            size="sm"
            disabled={busy || !reviewComment.trim()}
            onPress={() => run(async () => {
              await api.submitReview!(item.id, { rating: reviewRating, comment: reviewComment.trim() });
              toast.success("Avaliação enviada para aprovação.");
            })}
          >
            Enviar avaliação
          </Button>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xxxl, backgroundColor: colors.card, ...shadow.soft },
  thumb: { width: 72, height: 96, borderRadius: radius.sm },
  status: { alignSelf: "flex-start", borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 2, marginTop: 6 },
  orderRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16 },
  support: { marginTop: 32, borderRadius: radius.xxxl, backgroundColor: colors.secondary, padding: 24 },
});
