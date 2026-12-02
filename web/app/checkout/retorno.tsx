import { router, useLocalSearchParams } from "expo-router";
import { CheckCircle2, Clock, XCircle, type LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Button } from "@/components/ui/Button";
import { Heading, T } from "@/components/ui/Typography";
import { useOrderStatus } from "@/hooks/queries";
import { colors } from "@/theme/tokens";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Status do pagamento. Abre depois do Mercado Pago ou pelo link nutrilorena://checkout/retorno?pedido=<id>. */
export default function ReturnScreen() {
  const params = useLocalSearchParams<{ pedido?: string }>();
  const pedido = params.pedido && UUID.test(params.pedido) ? params.pedido : undefined;
  const { data, isPending } = useOrderStatus(pedido);
  const status = !pedido ? "not_found" : isPending ? "loading" : (data?.status ?? "not_found");

  const goAccount = () => router.replace("/conta");
  const goStore = () => router.replace("/ebooks");

  if (status === "approved")
    return (
      <Result icon={CheckCircle2} iconColor={colors.primaryStrong} title="Pagamento aprovado!" action="Ver minhas compras" onAction={goAccount}>
        Obrigada pela compra de{" "}
        <T weight="bold" color={colors.foreground}>
          {data?.title}
        </T>
        . O link do PDF vai para o seu e-mail, e você acompanha a entrega em Minhas compras.
      </Result>
    );

  if (status === "pending" || status === "loading")
    return (
      <Result icon={Clock} iconColor={colors.highlight} title="Confirmando seu pagamento…" action="Ir para minhas compras" actionVariant="pill" onAction={goAccount}>
        Isso costuma levar alguns segundos. Pagamentos por boleto podem levar até 2 dias úteis — avisamos por e-mail assim que for
        aprovado.
      </Result>
    );

  if (status === "not_found")
    return (
      <Result icon={XCircle} iconColor={colors.mutedForeground} title="Pedido não encontrado" action="Voltar para a loja" onAction={goStore}>
        Confira suas compras ou volte para a loja.
      </Result>
    );

  return (
    <Result icon={XCircle} iconColor={colors.destructive} title="Pagamento não aprovado" action="Tentar novamente" onAction={goStore}>
      Nenhuma cobrança foi feita. Você pode tentar de novo com outra forma de pagamento.
    </Result>
  );
}

function Result({
  icon: Icon,
  iconColor,
  title,
  children,
  action,
  actionVariant = "hero",
  onAction,
}: {
  icon: LucideIcon;
  iconColor: string;
  title: string;
  children: ReactNode;
  action: string;
  actionVariant?: "hero" | "pill";
  onAction: () => void;
}) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 28, backgroundColor: colors.background }}>
      <Icon size={56} color={iconColor} />
      <Heading size={28} align="center" style={{ marginTop: 20 }}>
        {title}
      </Heading>
      <T color={colors.mutedForeground} align="center" leading={1.55} style={{ marginTop: 12, maxWidth: 420 }}>
        {children}
      </T>
      <Button size="xl" variant={actionVariant} style={{ marginTop: 26 }} onPress={onAction}>
        {action}
      </Button>
    </View>
  );
}
