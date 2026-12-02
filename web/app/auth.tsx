import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { ApiError, errorMessage } from "@/api";
import { auth } from "@/auth";
import { GoogleLoginButton } from "@/auth/GoogleLoginButton";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { Eyebrow, Heading, T } from "@/components/ui/Typography";
import { useAuth } from "@/lib/auth-context";
import { env } from "@/lib/env";
import { safeRedirect } from "@/lib/web";
import { colors, radius, shadow } from "@/theme/tokens";

WebBrowser.maybeCompleteAuthSession();

type Mode = "entrar" | "criar";

export default function AuthScreen() {
  const params = useLocalSearchParams<{ redirect?: string }>();
  const redirect = safeRedirect(params.redirect);
  const { session, ready } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  // Conta criada, mas ainda sem confirmar o e-mail: mostra o reenvio do link.
  const [unconfirmed, setUnconfirmed] = useState(false);

  // Logou: volta para a tela de onde veio (ex.: o e-book que ia comprar) ou para Minha conta.
  useEffect(() => {
    if (!ready || !session) return;
    if (router.canGoBack()) router.back();
    else router.replace((redirect ?? "/conta") as never);
  }, [ready, session, redirect]);

  /** Executa uma ação de login mostrando o erro que vier dela. */
  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) setUnconfirmed(true);
      toast.error(errorMessage(e, fallback));
    } finally {
      setBusy(false);
    }
  }

  const signIn = () =>
    run(async () => {
      setUnconfirmed(false);
      await auth.signIn(email.trim(), password);
    }, "Não foi possível entrar agora. Tente novamente.");

  function signUp() {
    if (password.length < 8) {
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    run(async () => {
      const message = await auth.signUp({ email: email.trim(), password, name: name.trim() });
      if (!message) return;
      toast.success(message);
      setMode("entrar");
      setUnconfirmed(true);
    }, "Não foi possível criar sua conta agora.");
  }

  function forgot() {
    if (!email.trim()) {
      toast("Digite seu e-mail no campo acima primeiro.");
      return;
    }
    run(async () => toast.success(await auth.forgotPassword(email.trim())), "Não foi possível enviar o e-mail agora.");
  }

  const resend = () => run(async () => toast.success(await auth.resendConfirmation(email.trim())), "Não foi possível enviar o e-mail agora.");
  const platformGoogleClientId = Platform.OS === "web"
    ? env.googleWebClientId
    : Platform.OS === "ios"
      ? env.googleIosClientId
      : env.googleAndroidClientId;
  const showGoogle = env.googleAuth && (
    env.apiMode === "nest"
      ? Boolean(auth.signInWithGoogleToken && platformGoogleClientId)
      : Boolean(auth.signInWithGoogle)
  );

  async function google() {
    setBusy(true);
    try {
      await auth.signInWithGoogle?.();
    } catch {
      toast.error("Não foi possível entrar agora. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "center" }}>
          <Eyebrow>Sua conta</Eyebrow>
          <Heading size={30} align="center" style={{ marginTop: 8 }}>
            {mode === "entrar" ? "Que bom te ver de novo" : "Crie sua conta"}
          </Heading>
          <T size={14} color={colors.mutedForeground} align="center" style={{ marginTop: 8 }}>
            Compre e acompanhe a entrega dos seus e-books em um só lugar.
          </T>
        </View>

        <View style={styles.card}>
          {showGoogle && (
            <>
              {env.apiMode === "nest" ? (
                <GoogleLoginButton disabled={busy} onBusyChange={setBusy} />
              ) : (
                <Button variant="pill" size="lg" disabled={busy} onPress={google}>
                  Continuar com Google
                </Button>
              )}
              <View style={styles.divider}>
                <View style={styles.line} />
                <T size={12} color={colors.mutedForeground}>
                  ou com e-mail
                </T>
                <View style={styles.line} />
              </View>
            </>
          )}

          <View style={styles.segment} accessibilityRole="tablist">
            {(["entrar", "criar"] as Mode[]).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
                style={[styles.segmentItem, mode === m && styles.segmentActive]}
              >
                <T size={14} weight="semibold" color={mode === m ? colors.foreground : colors.mutedForeground}>
                  {m === "entrar" ? "Entrar" : "Criar conta"}
                </T>
              </Pressable>
            ))}
          </View>

          <View style={{ gap: 16, marginTop: 18 }}>
            {mode === "criar" && <Field label="Seu nome" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />}
            <Field
              label="E-mail"
              value={email}
              onChangeText={setEmail}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Field
              label={mode === "entrar" ? "Senha" : "Senha (mínimo 8 caracteres)"}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === "entrar" ? "current-password" : "new-password"}
              textContentType={mode === "entrar" ? "password" : "newPassword"}
              onSubmitEditing={mode === "entrar" ? signIn : signUp}
            />
            {mode === "entrar" ? (
              <>
                <Button size="lg" rounded loading={busy} disabled={!email || !password} onPress={signIn}>
                  {busy ? "Entrando…" : "Entrar"}
                </Button>
                <T size={14} weight="medium" color={colors.highlight} align="center" onPress={forgot} accessibilityRole="button">
                  Esqueci minha senha
                </T>
                {unconfirmed && (
                  <View style={styles.notice}>
                    <T size={14} weight="semibold">
                      Confirme seu e-mail para entrar
                    </T>
                    <T size={13} color={colors.mutedForeground} leading={1.45}>
                      Enviamos um link para {email.trim() || "o seu e-mail"}. Abra o link, toque em "Confirmar e-mail" e depois entre aqui com
                      a sua senha. Não chegou? Confira a caixa de spam ou peça outro link.
                    </T>
                    <Button variant="pill" size="sm" disabled={busy || !email.trim()} onPress={resend} style={{ alignSelf: "flex-start" }}>
                      Reenviar e-mail de confirmação
                    </Button>
                  </View>
                )}
              </>
            ) : (
              <Button size="lg" rounded loading={busy} disabled={!email || !password || !name} onPress={signUp}>
                {busy ? "Criando…" : "Criar conta"}
              </Button>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingTop: 32, paddingBottom: 48, gap: 24, width: "100%", maxWidth: 480, alignSelf: "center" },
  card: { borderRadius: radius.xxxl, backgroundColor: colors.card, padding: 22, ...shadow.soft },
  divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 20 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  notice: { gap: 8, borderRadius: radius.lg, backgroundColor: colors.muted, padding: 14 },
  segment: { flexDirection: "row", backgroundColor: colors.muted, borderRadius: radius.full, padding: 4 },
  segmentItem: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.full },
  segmentActive: { backgroundColor: colors.card, ...shadow.soft },
});
