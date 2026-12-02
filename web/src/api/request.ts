import { env } from "@/lib/env";
import { ApiError } from "./errors";

const TIMEOUT_MS = 20_000;

export type RequestOptions = { body?: unknown; token?: string | null };
export type Method = "GET" | "POST" | "DELETE";

/** Chamada HTTP simples à API. Não conhece a sessão: quem precisa de login usa `session.authorized`. */
export async function request<T>(method: Method, path: string, { body, token }: RequestOptions = {}): Promise<T> {
  // Sem limite de tempo, uma conexão travada prenderia a renovação do token e tudo que espera por ela.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    let res: Response;
    let text: string;
    try {
      res = await fetch(`${env.apiUrl}${path}`, {
        method,
        signal: abort.signal,
        headers: {
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      text = await res.text();
    } catch {
      throw new ApiError(0, "Sem conexão com o servidor. Confira sua internet.");
    }
    const data = parse(text);
    if (!res.ok) {
      // Formato padrão de erro do NestJS: { statusCode, message: string | string[], error }
      const { message } = (data ?? {}) as { message?: string | string[] };
      throw new ApiError(res.status, (Array.isArray(message) ? message[0] : message) ?? `Erro ${res.status} no servidor.`);
    }
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

function parse(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
