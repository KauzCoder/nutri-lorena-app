import { session } from "@/auth/session-instance";
import type { NutriApi } from "./contract";
import { ApiError } from "./errors";
import { request, type Method } from "./request";

/** Rota com login: envia o access token e, se ele venceu, renova e repete a chamada. */
const authorized = <T>(method: Method, path: string, body?: unknown) =>
  session.authorized((token) => request<T>(method, path, { body, token }));

/** Implementação para a API NestJS (EXPO_PUBLIC_API_MODE=nest). */
export const httpApi: NutriApi = {
  listPosts: () => request("GET", "/posts"),
  async getPost(slug) {
    try {
      return await request("GET", `/posts/${encodeURIComponent(slug)}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  getCatalog: () => request("GET", "/catalog"),
  syncOrder: (orderId) => request("POST", `/orders/${orderId}/sync`),
  getMyLibrary: () => authorized("GET", "/me/library"),
  startCheckout: (input) => authorized("POST", "/checkout", { ...input, platform: "app" }),
  listEbookReviews: (slug) => request("GET", `/ebooks/${encodeURIComponent(slug)}/reviews`),
  submitReview: (purchaseId, input) => authorized("POST", `/purchases/${purchaseId}/review`, input),
  resendDelivery: (purchaseId) => authorized("POST", `/purchases/${purchaseId}/resend`),
  confirmReceived: (purchaseId) => authorized("POST", `/purchases/${purchaseId}/confirm`),
};
