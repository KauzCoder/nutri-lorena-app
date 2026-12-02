import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type OrderSyncDto, type PostDto } from "@/api";
import { formatDate } from "@/lib/content";
import { parsePostBody } from "@/lib/post-body";
import type { Post } from "@/lib/types";

export const queryKeys = {
  posts: ["posts"] as const,
  post: (slug: string) => ["post", slug] as const,
  catalog: ["catalog"] as const,
  reviews: (slug: string) => ["ebook-reviews", slug] as const,
  library: ["library"] as const,
  order: (id: string) => ["order-status", id] as const,
};

function toPost(d: PostDto): Post {
  return {
    id: d.id,
    slug: d.slug,
    title: d.title,
    excerpt: d.excerpt,
    category: d.category,
    image: d.image,
    readMinutes: d.readMinutes,
    date: formatDate(d.publishedAt),
    body: parsePostBody(d.body),
  };
}

export function usePosts() {
  return useQuery({ queryKey: queryKeys.posts, queryFn: async () => (await api.listPosts()).map(toPost) });
}

export function usePost(slug: string) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: queryKeys.post(slug),
    queryFn: async () => {
      const d = await api.getPost(slug);
      return d ? toPost(d) : null;
    },
    // Abre o artigo na hora usando a lista já carregada no blog.
    initialData: () => qc.getQueryData<Post[]>(queryKeys.posts)?.find((p) => p.slug === slug),
  });
}

export function useCatalog() {
  return useQuery({ queryKey: queryKeys.catalog, queryFn: () => api.getCatalog() });
}

export function useEbookReviews(slug: string) {
  return useQuery({
    queryKey: queryKeys.reviews(slug),
    queryFn: () => api.listEbookReviews!(slug),
    enabled: !!api.listEbookReviews,
  });
}

export function useLibrary(enabled: boolean) {
  return useQuery({ queryKey: queryKeys.library, queryFn: () => api.getMyLibrary(), enabled });
}

/** Igual à página /checkout/retorno: consulta a cada 4 s enquanto pendente (até 20 vezes). */
export function useOrderStatus(orderId: string | undefined) {
  return useQuery<OrderSyncDto>({
    queryKey: queryKeys.order(orderId ?? ""),
    enabled: !!orderId,
    queryFn: () => api.syncOrder(orderId!),
    refetchInterval: (q) => (q.state.data?.status === "pending" && q.state.dataUpdateCount < 20 ? 4000 : false),
  });
}
