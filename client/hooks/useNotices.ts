import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { authFetch } from "@/lib/api";
import {
  NoticeChannelShared,
  NoticeChannelCreateRequest,
  NoticeChannelUpdateRequest,
  NoticeShared,
  NoticeCreateRequest,
  NoticeCommentShared,
  NoticeListResponse,
  NoticeReceiptRow,
  NoticeAuditEntryShared,
} from "@shared/api";

export type { NoticeChannelShared, NoticeShared, NoticeReceiptRow };

export function useNoticeChannels() {
  return useQuery({
    queryKey: queryKeys.notices.channels(),
    queryFn: async (): Promise<NoticeChannelShared[]> => {
      const res = await authFetch("/api/notices/channels");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch channels");
      return data.channels ?? [];
    },
  });
}

export type UseNoticesOptions = {
  channelId?: string;
  view?: string;
  audience?: "common";
  teamId?: string;
  noticeType?: string;
  limit?: number;
  /** When true, use infinite query with pagination (default). When false, single page for calendar widgets. */
  paginated?: boolean;
};

export function useNotices(options?: UseNoticesOptions) {
  const channelId = options?.channelId;
  const view = options?.view;
  const audience = options?.audience;
  const teamId = options?.teamId;
  const noticeType = options?.noticeType;
  const limit = options?.limit ?? 20;
  const paginated = options?.paginated !== false;

  const infinite = useInfiniteQuery({
    queryKey: queryKeys.notices.list(channelId, view, audience, teamId, limit, undefined, noticeType),
    queryFn: async ({ pageParam }): Promise<NoticeListResponse> => {
      const params = new URLSearchParams();
      if (channelId) params.append("channelId", channelId);
      if (view) params.append("view", view);
      if (audience) params.append("audience", audience);
      if (teamId) params.append("teamId", teamId);
      if (noticeType) params.append("noticeType", noticeType);
      params.append("limit", String(limit));
      if (pageParam) params.append("cursor", pageParam);

      const res = await authFetch(`/api/notices?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch notices");
      return {
        notices: data.notices ?? [],
        nextCursor: data.nextCursor ?? null,
        hasMore: !!data.hasMore,
      };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor ?? undefined : undefined),
    enabled: paginated,
  });

  const flat = useQuery({
    queryKey: queryKeys.notices.list(channelId, view, audience, teamId, limit, "flat", noticeType),
    queryFn: async (): Promise<NoticeShared[]> => {
      const params = new URLSearchParams();
      if (channelId) params.append("channelId", channelId);
      if (view) params.append("view", view);
      if (audience) params.append("audience", audience);
      if (teamId) params.append("teamId", teamId);
      if (noticeType) params.append("noticeType", noticeType);
      params.append("limit", String(limit));

      const res = await authFetch(`/api/notices?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch notices");
      return data.notices ?? [];
    },
    enabled: !paginated,
  });

  if (!paginated) {
    return {
      data: flat.data ?? [],
      isLoading: flat.isLoading,
      isFetching: flat.isFetching,
      fetchNextPage: async () => undefined,
      hasNextPage: false,
      isFetchingNextPage: false,
    };
  }

  return {
    data: infinite.data?.pages.flatMap((p) => p.notices) ?? [],
    isLoading: infinite.isLoading,
    isFetching: infinite.isFetching,
    fetchNextPage: infinite.fetchNextPage,
    hasNextPage: infinite.hasNextPage,
    isFetchingNextPage: infinite.isFetchingNextPage,
  };
}

export function useNotice(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.notices.detail(id ?? ""),
    queryFn: async (): Promise<NoticeShared> => {
      const res = await authFetch(`/api/notices/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch notice");
      return data.notice;
    },
    enabled: !!id,
  });
}

export function useNoticeSearch(q: string) {
  return useQuery({
    queryKey: queryKeys.notices.search(q),
    queryFn: async (): Promise<NoticeShared[]> => {
      const params = new URLSearchParams({ q });
      const res = await authFetch(`/api/notices/search?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to search notices");
      return data.notices ?? [];
    },
    enabled: q.length >= 2,
    staleTime: 30_000,
  });
}

export function useCreateChannel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: NoticeChannelCreateRequest): Promise<NoticeChannelShared> => {
      const res = await authFetch("/api/notices/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create channel");
      return data.channel;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.channels() });
    },
  });
}

export function useUpdateChannel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: NoticeChannelUpdateRequest & { id: string }): Promise<NoticeChannelShared> => {
      const res = await authFetch(`/api/notices/channels/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update channel");
      return data.channel;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.channels() });
    },
  });
}

export function useDeleteChannel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<{ success: boolean; id: string }> => {
      const res = await authFetch(`/api/notices/channels/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete channel");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.channels() });
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useNoticeStats(channelId?: string | null) {
  return useQuery({
    queryKey: queryKeys.notices.stats(channelId),
    queryFn: async (): Promise<{
      total: number;
      unread: number;
      actionRequired: number;
      urgent: number;
      pinned: number;
      archived: number;
      scheduled: number;
      readRate: number;
    }> => {
      const params = new URLSearchParams();
      if (channelId) params.set("channelId", channelId);
      const qs = params.toString();
      const res = await authFetch(`/api/notices/stats${qs ? `?${qs}` : ""}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch notice stats");
      return data.stats;
    },
  });
}

export function useCreateNotice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (noticeData: NoticeCreateRequest): Promise<NoticeShared> => {
      const res = await authFetch("/api/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(noticeData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to publish notice");
      return data.notice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useUpdateNotice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...noticeData
    }: Partial<NoticeShared> & { id: string; sendEmailOnPublish?: boolean }): Promise<NoticeShared> => {
      const res = await authFetch(`/api/notices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(noticeData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update notice");
      return data.notice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useDeleteNotice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const res = await authFetch(`/api/notices/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete notice");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useMarkNoticeRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const res = await authFetch(`/api/notices/${id}/read`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to mark as read");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useAcknowledgeNotice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const res = await authFetch(`/api/notices/${id}/acknowledge`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to acknowledge notice");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useNoticeReceipts(noticeId: string, enabled = false) {
  return useQuery({
    queryKey: queryKeys.notices.receipts(noticeId),
    queryFn: async (): Promise<{
      noticeId: string;
      actionRequired: boolean;
      audienceCount: number;
      seenCount: number;
      acknowledgedCount: number;
      receipts: NoticeReceiptRow[];
    }> => {
      const res = await authFetch(`/api/notices/${noticeId}/receipts`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch receipts");
      return data;
    },
    enabled: enabled && !!noticeId,
  });
}

export function exportNoticeReceiptsCsv(noticeId: string) {
  return authFetch(`/api/notices/${noticeId}/receipts/export`).then(async (res) => {
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Failed to export receipts");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `notice-acks-${noticeId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

export function useNoticeComments(noticeId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.notices.comments(noticeId),
    queryFn: async (): Promise<NoticeCommentShared[]> => {
      const res = await authFetch(`/api/notices/${noticeId}/comments`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch comments");
      return data.comments ?? [];
    },
    enabled: enabled && !!noticeId,
  });
}

export function useCreateNoticeComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      noticeId,
      content,
    }: {
      noticeId: string;
      content: string;
    }): Promise<NoticeCommentShared> => {
      const res = await authFetch(`/api/notices/${noticeId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to post comment");
      return data.comment;
    },
    onSuccess: (_comment, { noticeId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.comments(noticeId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useDeleteNoticeComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      noticeId,
      commentId,
    }: {
      noticeId: string;
      commentId: string;
    }): Promise<void> => {
      const res = await authFetch(`/api/notices/${noticeId}/comments/${commentId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete comment");
      }
    },
    onSuccess: (_data, { noticeId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.comments(noticeId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.notices.all });
    },
  });
}

export function useNoticeAudit(noticeId: string | undefined, enabled = false) {
  return useQuery({
    queryKey: queryKeys.notices.audit(noticeId ?? ""),
    queryFn: async (): Promise<NoticeAuditEntryShared[]> => {
      const res = await authFetch(`/api/notices/${noticeId}/audit`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch audit trail");
      return data.entries ?? data.audit ?? [];
    },
    enabled: enabled && !!noticeId,
  });
}
