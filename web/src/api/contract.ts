import type {
  CatalogDto,
  CheckoutInput,
  CheckoutResultDto,
  CreateReviewInput,
  EbookReviewsDto,
  LibraryDto,
  OrderSyncDto,
  PostDto,
  ReviewSubmissionDto,
  ResendResultDto,
} from "./dto";

/**
 * Tudo o que o app pede ao backend. Cada método corresponde a uma rota da API NestJS:
 *
 *   GET  /posts                    -> listPosts
 *   GET  /posts/:slug              -> getPost (404 = null)
 *   GET  /catalog                  -> getCatalog
 *   GET  /me/library               -> getMyLibrary           (Bearer)
 *   POST /checkout                 -> startCheckout          (Bearer)
 *   POST /orders/:id/sync          -> syncOrder
 *   POST /purchases/:id/resend     -> resendDelivery         (Bearer)
 *   POST /purchases/:id/confirm    -> confirmReceived        (Bearer)
 */
export interface NutriApi {
  listPosts(): Promise<PostDto[]>;
  getPost(slug: string): Promise<PostDto | null>;
  getCatalog(): Promise<CatalogDto>;
  getMyLibrary(): Promise<LibraryDto>;
  startCheckout(input: CheckoutInput): Promise<CheckoutResultDto>;
  syncOrder(orderId: string): Promise<OrderSyncDto>;
  resendDelivery(purchaseId: string): Promise<ResendResultDto>;
  confirmReceived(purchaseId: string): Promise<{ ok: boolean }>;
  listEbookReviews?(slug: string): Promise<EbookReviewsDto>;
  submitReview?(purchaseId: string, input: CreateReviewInput): Promise<ReviewSubmissionDto>;
}
