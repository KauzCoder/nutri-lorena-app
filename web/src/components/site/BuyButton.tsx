import * as Linking from "expo-linking";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState, type ComponentProps } from "react";
import { api, errorMessage, NeedsWebError, type CheckoutInput } from "@/api";
import { useAuth } from "@/lib/auth-context";
import { openWeb } from "@/lib/web";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";

type Props = Omit<ComponentProps<typeof Button>, "onPress" | "loading"> & {
  kind: "ebook" | "bundle";
  slug?: string;
  couponCode?: string;
};

/**
 * Inicia o checkout do Mercado Pago para um e-book ou o Kit Completo.
 * Abre o pagamento numa sessão de navegador e, ao fechar, leva para a tela de status do pedido.
 */
export function BuyButton({ kind, slug, couponCode, children, ...rest }: Props) {
  const { session } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);

  async function handlePress() {
    if (inFlight.current) return;
    if (!session) {
      toast("Entre na sua conta para comprar", {
        description: "Assim seus e-books ficam guardados na sua área do cliente.",
      });
      router.push({ pathname: "/auth", params: { redirect: kind === "ebook" && slug ? `/ebooks/${slug}` : "/ebooks" } });
      return;
    }

    inFlight.current = true;
    setLoading(true);
    try {
      const base = kind === "ebook" ? { kind, slug: slug! } : { kind };
      const code = couponCode?.trim();
      const input: CheckoutInput = code ? { ...base, couponCode: code } : base;
      const { url, orderId } = await api.startCheckout(input);
      const returnUrl = Linking.createURL("/checkout/retorno", { queryParams: { pedido: orderId } });
      await WebBrowser.openAuthSessionAsync(url, returnUrl);
      router.push({ pathname: "/checkout/retorno", params: { pedido: orderId } });
    } catch (e) {
      if (e instanceof NeedsWebError) {
        toast(e.message);
        await openWeb(e.webPath);
      } else {
        toast.error(errorMessage(e, "Não foi possível iniciar o pagamento. Tente novamente."));
      }
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return (
    <Button {...rest} loading={loading} onPress={handlePress}>
      {loading ? "Abrindo pagamento…" : children}
    </Button>
  );
}
