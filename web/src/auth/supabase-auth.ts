import type { Session } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { ApiError } from "@/api/errors";
import { env } from "@/lib/env";
import { supabase } from "@/lib/supabase";
import type { AuthClient } from "./contract";

const toSession = (s: Session | null) => (s ? { user: { id: s.user.id, email: s.user.email ?? "" } } : null);

/** Login antigo, usado só com EXPO_PUBLIC_API_MODE=supabase. Pode sair junto com src/api/supabase.ts. */
export const supabaseAuth: AuthClient = {
  async getSession() {
    const { data } = await supabase.auth.getSession();
    return toSession(data.session);
  },

  onChange(listener) {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => listener(toSession(next)));
    return () => data.subscription.unsubscribe();
  },

  async isAdmin(userId) {
    const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    return data === true;
  },

  async signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) return;
    if (error.message.includes("Email not confirmed")) throw new ApiError(403, "Confirme seu e-mail pelo link que enviamos antes de entrar.");
    throw new ApiError(401, "E-mail ou senha incorretos.");
  },

  async signUp({ email, password, name }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      // O link de confirmação abre o site; depois é só entrar no app.
      options: { emailRedirectTo: `${env.webUrl}/auth`, data: { full_name: name } },
    });
    if (error) throw new ApiError(400, error.message.includes("registered") ? "Este e-mail já tem conta. Entre com ele." : error.message);
    return data.session ? null : "Conta criada! Confira seu e-mail para confirmar o cadastro.";
  },

  async resendConfirmation(email) {
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${env.webUrl}/auth` } });
    if (error) throw new ApiError(400, "Não foi possível enviar o e-mail agora.");
    return "Enviamos um novo link de confirmação.";
  },

  async forgotPassword(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${env.webUrl}/redefinir-senha` });
    if (error) throw new ApiError(400, "Não foi possível enviar o e-mail agora.");
    return "Enviamos um link para você criar uma nova senha.";
  },

  async signOut() {
    await supabase.auth.signOut();
  },

  /** OAuth (PKCE). Exige o redirect "nutrilorena://auth" liberado no Supabase. */
  async signInWithGoogle() {
    const redirectTo = Linking.createURL("/auth");
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo, skipBrowserRedirect: true } });
    if (error || !data.url) throw error ?? new Error("Sem URL de login");
    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== "success") return;
    const code = new URL(res.url).searchParams.get("code");
    if (!code) return;
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) throw exchangeError;
  },
};
