/**
 * Contrato de dados entre o app e o backend.
 * É exatamente o que a futura API NestJS deve devolver (JSON em camelCase, datas em ISO 8601).
 * O adaptador Supabase (temporário) produz os mesmos objetos, então as telas não mudam na troca.
 */
import type { DeliveryStatus } from "@/lib/delivery-rules";
import type { Ebook, StoreSettings } from "@/lib/types";

export type PostDto = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  /** chave embutida ("bowl"), "media/<caminho>" ou URL */
  image: string;
  readMinutes: number;
  publishedAt: string;
  /** texto no formato do editor (## subtítulo, > citação, - lista) */
  body: string;
};

export type EbookDto = Ebook;
export type StoreSettingsDto = StoreSettings;
export type CatalogDto = { ebooks: EbookDto[]; settings: StoreSettingsDto };

export type LibraryItemDto = {
  id: string;
  email: string;
  status: DeliveryStatus;
  error: string | null;
  lastSentAt: string | null;
  confirmedAt: string | null;
  purchasedAt: string;
  ebook: { slug: string; title: string; subtitle: string; image: string; category: string } | null;
  review: { status: "pending" | "approved" | "rejected" } | null;
  resendsLeft: number;
};

export type LibraryOrderDto = {
  id: string;
  title: string;
  amount: number;
  status: string;
  createdAt: string;
  environment: string;
};

export type LibraryDto = { items: LibraryItemDto[]; orders: LibraryOrderDto[]; maxResends: number };

export type CheckoutInput = ({ kind: "ebook"; slug: string } | { kind: "bundle" }) & { couponCode?: string };
export type CheckoutResultDto = { url: string; orderId: string };
export type ReviewDto = { id: string; rating: number; comment: string; createdAt: string };
export type EbookReviewsDto = { total: number; averageRating: number | null; items: ReviewDto[] };
export type CreateReviewInput = { rating: number; comment: string };
export type ReviewSubmissionDto = ReviewDto & { status: "pending" | "approved" | "rejected" };

export type OrderStatus = "pending" | "approved" | "rejected" | "cancelled" | "not_found";
export type OrderSyncDto = { status: OrderStatus; title?: string; kind?: "ebook" | "bundle" };

export type ResendResultDto = { sent: boolean; error?: string | null; left: number };
