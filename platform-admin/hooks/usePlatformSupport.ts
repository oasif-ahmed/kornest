import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { platformQueryKeys } from "@/lib/queryKeys";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";
import type {
  PlatformSupportArticle,
  PlatformSupportStats,
  PlatformSupportTicketListItem,
  SupportCategoryId,
  SupportTicket,
  SupportTicketPriority,
  SupportTicketStatus,
} from "@shared/support";

export interface PlatformSupportTicketDetail extends SupportTicket {
  organizationId: string;
  organizationName: string;
  userId: string;
  userEmail: string;
  userName: string;
}

export interface PlatformSupportTicketFilters {
  page?: number;
  limit?: number;
  status?: string;
  priority?: string;
  organizationId?: string;
  search?: string;
}

export interface PlatformSupportTicketsResponse {
  tickets: PlatformSupportTicketListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface PlatformSupportArticlesResponse {
  articles: PlatformSupportArticle[];
  categories: { id: SupportCategoryId; label: string; description: string }[];
}

export interface PlatformSupportArticleInput {
  categoryId: SupportCategoryId;
  title: string;
  summary: string;
  href?: string;
  isPublished?: boolean;
  sortOrder?: number;
}

export function usePlatformSupportStats() {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.supportStats,
    queryFn: async (): Promise<PlatformSupportStats> => {
      const res = await authFetch("/api/platform/support/stats");
      if (!res.ok) throw new Error("Failed to load support stats");
      return res.json();
    },
    enabled: !!user,
  });
}

export function usePlatformSupportTickets(filters: PlatformSupportTicketFilters = {}) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.supportTickets(filters),
    queryFn: async (): Promise<PlatformSupportTicketsResponse> => {
      const url = new URL("/api/platform/support/tickets", window.location.origin);
      if (filters.page) url.searchParams.set("page", String(filters.page));
      if (filters.limit) url.searchParams.set("limit", String(filters.limit));
      if (filters.status) url.searchParams.set("status", filters.status);
      if (filters.priority) url.searchParams.set("priority", filters.priority);
      if (filters.organizationId) url.searchParams.set("organizationId", filters.organizationId);
      if (filters.search) url.searchParams.set("search", filters.search);
      const res = await authFetch(url.pathname + url.search);
      if (!res.ok) throw new Error("Failed to load support tickets");
      return res.json();
    },
    enabled: !!user,
  });
}

export function usePlatformSupportTicket(
  ticketId: string | null,
  options?: { refetchInterval?: number | false }
) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.supportTicket(ticketId ?? ""),
    queryFn: async (): Promise<PlatformSupportTicketDetail> => {
      const res = await authFetch(`/api/platform/support/tickets/${ticketId}`);
      if (!res.ok) throw new Error("Failed to load ticket");
      const data = await res.json();
      return data.ticket;
    },
    enabled: !!user && !!ticketId,
    refetchInterval: options?.refetchInterval,
    refetchIntervalInBackground: false,
  });
}

export function usePlatformSupportArticles() {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.supportArticles,
    queryFn: async (): Promise<PlatformSupportArticlesResponse> => {
      const res = await authFetch("/api/platform/support/articles");
      if (!res.ok) throw new Error("Failed to load FAQ articles");
      return res.json();
    },
    enabled: !!user,
  });
}

export function useUpdatePlatformSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ticketId,
      status,
      priority,
    }: {
      ticketId: string;
      status?: SupportTicketStatus;
      priority?: SupportTicketPriority;
    }) => {
      const res = await authFetch(`/api/platform/support/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({ status, priority }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update ticket");
      }
      return res.json();
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportStats });
      queryClient.invalidateQueries({ queryKey: ["platform", "support", "tickets"] });
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.supportTicket(vars.ticketId),
      });
    },
  });
}

export function useReplyPlatformSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ticketId,
      body,
      attachments,
    }: {
      ticketId: string;
      body: string;
      attachments?: {
        name: string;
        url: string;
        fileId?: string;
        mimeType?: string;
        sizeBytes?: number;
      }[];
    }) => {
      const res = await authFetch(`/api/platform/support/tickets/${ticketId}/replies`, {
        method: "POST",
        body: JSON.stringify({
          body,
          ...(attachments?.length ? { attachments } : {}),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to send reply");
      }
      return res.json();
    },
    onSuccess: (data, vars) => {
      const ticket = data?.ticket as PlatformSupportTicketDetail | undefined;
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportStats });
      queryClient.invalidateQueries({ queryKey: ["platform", "support", "tickets"] });
      if (ticket) {
        queryClient.setQueryData(platformQueryKeys.supportTicket(vars.ticketId), ticket);
      } else {
        queryClient.invalidateQueries({
          queryKey: platformQueryKeys.supportTicket(vars.ticketId),
        });
      }
    },
  });
}

export function useDeletePlatformSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ticketId: string) => {
      const res = await authFetch(`/api/platform/support/tickets/${ticketId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete ticket");
      }
      return res.json();
    },
    onSuccess: (_data, ticketId) => {
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportStats });
      queryClient.invalidateQueries({ queryKey: ["platform", "support", "tickets"] });
      queryClient.removeQueries({ queryKey: platformQueryKeys.supportTicket(ticketId) });
    },
  });
}

export function useCreatePlatformSupportArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PlatformSupportArticleInput) => {
      const res = await authFetch("/api/platform/support/articles", {
        method: "POST",
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to create article");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportArticles });
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportStats });
    },
  });
}

export function useUpdatePlatformSupportArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      articleId,
      ...input
    }: PlatformSupportArticleInput & { articleId: string }) => {
      const res = await authFetch(`/api/platform/support/articles/${articleId}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update article");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportArticles });
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportStats });
    },
  });
}

export function useDeletePlatformSupportArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (articleId: string) => {
      const res = await authFetch(`/api/platform/support/articles/${articleId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete article");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportArticles });
      queryClient.invalidateQueries({ queryKey: platformQueryKeys.supportStats });
    },
  });
}
