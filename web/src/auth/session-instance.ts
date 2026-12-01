import { request } from "@/api/request";
import { createSession, type TokenPair } from "./session";
import { sessionStorage } from "./storage";

/** Sessão única do app. */
export const session = createSession(sessionStorage, (refreshToken) => request<TokenPair>("POST", "/auth/refresh", { body: { refreshToken } }));
