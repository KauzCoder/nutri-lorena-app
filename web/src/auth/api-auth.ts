import { request } from "@/api/request";
import type { AuthClient } from "./contract";
import type { SessionUser, TokenPair } from "./session";
import { session } from "./session-instance";

const toSession = (user: SessionUser | null) => (user ? { user: { id: user.id, email: user.email } } : null);

/** Login pela API NestJS. As mensagens de erro já vêm prontas do servidor. */
export const apiAuth: AuthClient = {
  getSession: async () => toSession(await session.getUser()),
  onChange: (listener) => session.subscribe((user) => listener(toSession(user))),

  async isAdmin() {
    const me = await session.authorized((token) => request<SessionUser>("GET", "/auth/me", { token }));
    return me.role === "admin";
  },

  async signIn(email, password) {
    const { user, ...tokens } = await request<TokenPair & { user: SessionUser }>("POST", "/auth/login", { body: { email, password } });
    await session.start(tokens, user);
  },

  async signInWithGoogleToken(idToken) {
    const { user, ...tokens } = await request<TokenPair & { user: SessionUser }>("POST", "/auth/google", { body: { idToken } });
    await session.start(tokens, user);
  },

  async signUp({ email, password, name }) {
    return (await request<{ message: string }>("POST", "/auth/register", { body: { email, password, fullName: name } })).message;
  },

  async resendConfirmation(email) {
    return (await request<{ message: string }>("POST", "/auth/resend-verification", { body: { email } })).message;
  },

  async forgotPassword(email) {
    return (await request<{ message: string }>("POST", "/auth/forgot-password", { body: { email } })).message;
  },

  async deleteAccount(currentPassword) {
    await session.authorized((token) => request("DELETE", "/auth/me", { body: { currentPassword }, token }));
    // O servidor já apagou as sessões: só falta limpar o aparelho.
    await session.end();
  },

  async signOut() {
    const refreshToken = await session.end();
    // Sem internet a saída vale no aparelho mesmo assim; a sessão vence sozinha no servidor.
    if (refreshToken) await request("POST", "/auth/logout", { body: { refreshToken } }).catch(() => undefined);
  },
};
