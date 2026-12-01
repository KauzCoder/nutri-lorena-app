import { ApiError } from "../api/errors";

export type SessionUser = { id: string; email: string; fullName: string; role: "customer" | "admin" };
export type TokenPair = { accessToken: string; refreshToken: string; expiresIn: number };
export type SessionStorage = { get(): Promise<string | null>; set(value: string): Promise<void>; remove(): Promise<void> };

type State = { accessToken: string; refreshToken: string; expiresAt: number; user: SessionUser };

/** Renova um pouco antes de vencer, para a chamada não chegar com o token no limite. */
const MARGIN_MS = 30_000;

/**
 * Sessão da API: guarda os tokens e renova o access token sozinha.
 *
 * - Uma renovação por vez: cada refresh token vale uma troca só, então chamadas simultâneas
 *   esperam a mesma renovação.
 * - Só um 401 da renovação encerra a sessão. Falta de internet ou erro do servidor, não.
 * - Sair (ou entrar em outra conta) durante uma renovação descarta o resultado dela.
 */
export function createSession(storage: SessionStorage, refresh: (refreshToken: string) => Promise<TokenPair>) {
  let state: State | null = null;
  let loading: Promise<void> | null = null;
  let renewing: { of: string; result: Promise<string | null> } | null = null;
  let writes: Promise<unknown> = Promise.resolve();
  const listeners = new Set<(user: SessionUser | null) => void>();

  const toState = (pair: TokenPair, user: SessionUser): State => ({
    accessToken: pair.accessToken,
    refreshToken: pair.refreshToken,
    expiresAt: Date.now() + pair.expiresIn * 1000,
    user,
  });

  /** Atualiza na memória e grava em ordem (uma gravação antiga nunca sobrescreve uma nova). */
  function commit(next: State | null): Promise<void> {
    const changed = state?.user.id !== next?.user.id || state?.user.email !== next?.user.email;
    state = next;
    const write = writes.then(() => (next ? storage.set(JSON.stringify(next)) : storage.remove()));
    writes = write.catch(() => undefined);
    if (changed) for (const listener of listeners) listener(next?.user ?? null);
    return write.catch(() => console.warn("Não foi possível gravar a sessão neste aparelho."));
  }

  function load() {
    loading ??= (async () => {
      const raw = await storage.get().catch(() => null);
      // Se a pessoa entrou enquanto a leitura acontecia, vale o login novo.
      if (state || !raw) return;
      try {
        const saved = JSON.parse(raw) as State;
        if (saved.refreshToken && saved.user?.id) state = saved;
      } catch {
        /* conteúdo inválido: trata como deslogada */
      }
    })();
    return loading;
  }

  function renew(): Promise<string | null> {
    if (!state) return Promise.resolve(null);
    const { refreshToken } = state;
    if (renewing?.of === refreshToken) return renewing.result;
    const result = run(refreshToken).finally(() => {
      if (renewing?.of === refreshToken) renewing = null;
    });
    renewing = { of: refreshToken, result };
    return result;
  }

  async function run(refreshToken: string): Promise<string | null> {
    const stillCurrent = () => state?.refreshToken === refreshToken;
    try {
      const pair = await refresh(refreshToken);
      // Grava o refresh token novo antes de liberar o access token novo.
      if (stillCurrent()) await commit(toState(pair, state!.user));
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) throw e;
      if (stillCurrent()) await commit(null);
    }
    return state?.accessToken ?? null;
  }

  async function getAccessToken() {
    await load();
    if (!state) return null;
    return state.expiresAt - MARGIN_MS > Date.now() ? state.accessToken : renew();
  }

  return {
    async getUser() {
      await load();
      return state?.user ?? null;
    },

    subscribe(listener: (user: SessionUser | null) => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    async start(pair: TokenPair, user: SessionUser) {
      await load();
      await commit(toState(pair, user));
    },

    /** Apaga a sessão do aparelho e devolve o refresh token, para avisar o servidor. */
    async end() {
      await load();
      const refreshToken = state?.refreshToken ?? null;
      await commit(null);
      return refreshToken;
    },

    /** Executa uma chamada com login, renovando o token e repetindo uma vez se a API responder 401. */
    async authorized<T>(call: (token: string | null) => Promise<T>): Promise<T> {
      const token = await getAccessToken();
      const userId = state?.user.id;
      try {
        return await call(token);
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 401 || !token) throw e;
        // Trocou de conta no meio do caminho: não repete a ação em nome de outra pessoa.
        if (state?.user.id !== userId && state) throw e;
        // Outra chamada pode já ter renovado enquanto esta esperava.
        const fresh = state && state.accessToken !== token ? state.accessToken : await renew();
        if (!fresh) throw new ApiError(401, "Sua sessão expirou. Entre novamente.");
        return call(fresh);
      }
    },
  };
}
