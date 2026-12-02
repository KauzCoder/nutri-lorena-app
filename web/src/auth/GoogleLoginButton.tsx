import * as Google from "expo-auth-session/providers/google";
import { useEffect, useRef, useState } from "react";
import { ApiError, errorMessage } from "@/api";
import { auth } from "@/auth";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { env } from "@/lib/env";

type Props = { disabled: boolean; onBusyChange: (busy: boolean) => void };

export function GoogleLoginButton({ disabled, onBusyChange }: Props) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    androidClientId: env.googleAndroidClientId,
    iosClientId: env.googleIosClientId,
    webClientId: env.googleWebClientId,
    selectAccount: true,
    language: "pt-BR",
  });
  const handledResponse = useRef<typeof response>(null);

  useEffect(() => {
    if (response?.type !== "success" || handledResponse.current === response) return;
    handledResponse.current = response;
    const idToken = response.params.id_token;
    void (async () => {
      try {
        if (!idToken) throw new ApiError(401, "O Google não retornou um token de acesso.");
        if (!auth.signInWithGoogleToken) throw new Error("Login com Google indisponível.");
        await auth.signInWithGoogleToken(idToken);
      } catch (error) {
        toast.error(errorMessage(error, "Não foi possível entrar com Google. Tente novamente."));
      } finally {
        setBusy(false);
        onBusyChange(false);
      }
    })();
  }, [response, toast, onBusyChange]);

  async function signIn() {
    if (disabled || busy || !request) return;
    setBusy(true);
    onBusyChange(true);
    try {
      const result = await promptAsync();
      if (result.type === "cancel" || result.type === "dismiss") {
        setBusy(false);
        onBusyChange(false);
      } else if (result.type === "error") {
        toast.error(errorMessage(result.error, "Não foi possível entrar com Google. Tente novamente."));
        setBusy(false);
        onBusyChange(false);
      }
    } catch (error) {
      toast.error(errorMessage(error, "Não foi possível abrir o Google. Tente novamente."));
      setBusy(false);
      onBusyChange(false);
    }
  }

  return (
    <Button variant="pill" size="lg" loading={busy} disabled={disabled || busy || !request} onPress={signIn}>
      {busy ? "Conectando ao Google…" : "Continuar com Google"}
    </Button>
  );
}
