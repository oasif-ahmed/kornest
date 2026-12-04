import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import type {
  CreateSupportTicketInput,
  CreateSupportTicketReplyInput,
  SupportArticle,
  SupportCategory,
  SupportSystemStatus,
  SupportTicket,
} from "@shared/support";

export function useSupportArticles() {
  return useQuery({
    queryKey: queryKeys.support.articles(),
    queryFn: async (): Promise<{
      articles: SupportArticle[];
      categories: SupportCategory[];
      contactEmail: string;
    }> => {
      const res = await authFetch("/api/support/articles");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load help articles");
      return {
        articles: data.articles ?? [],
        categories: data.categories ?? [],
        contactEmail: data.contactEmail ?? "",
      };
    },
  });
}

export function useSupportStatus() {
  return useQuery({
    queryKey: queryKeys.support.status(),
    queryFn: async (): Promise<SupportSystemStatus> => {
      const res = await authFetch("/api/support/status");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load system status");
      return data as SupportSystemStatus;
    },
    staleTime: 60_000,
  });
}

export function useSupportTickets(options?: { refetchInterval?: number | false }) {
  return useQuery({
    queryKey: queryKeys.support.tickets(),
    queryFn: async (): Promise<SupportTicket[]> => {
      const res = await authFetch("/api/support/tickets");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load tickets");
      return data.tickets ?? [];
    },
    refetchInterval: options?.refetchInterval,
    refetchIntervalInBackground: true,
  });
}

export function useSupportTicket(
  ticketId: string | null,
  options?: { refetchInterval?: number | false }
) {
  return useQuery({
    queryKey: queryKeys.support.ticket(ticketId ?? ""),
    queryFn: async (): Promise<SupportTicket> => {
      const res = await authFetch(`/api/support/tickets/${ticketId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load ticket");
      return data.ticket as SupportTicket;
    },
    enabled: !!ticketId,
    refetchInterval: options?.refetchInterval,
    refetchIntervalInBackground: false,
  });
}

export function useCreateSupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateSupportTicketInput): Promise<SupportTicket> => {
      const res = await authFetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create ticket");
      return data.ticket as SupportTicket;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.support.tickets() });
    },
  });
}

export function useReplySupportTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      ticketId,
      body,
      attachments,
    }: {
      ticketId: string;
      body: string;
      attachments?: CreateSupportTicketReplyInput["attachments"];
    }): Promise<SupportTicket> => {
      const payload: CreateSupportTicketReplyInput = {
        body,
        ...(attachments?.length ? { attachments } : {}),
      };
      const res = await authFetch(`/api/support/tickets/${ticketId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reply");
      return data.ticket as SupportTicket;
    },
    onSuccess: (ticket) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.support.tickets() });
      queryClient.invalidateQueries({ queryKey: queryKeys.support.ticket(ticket.id) });
      queryClient.setQueryData(queryKeys.support.ticket(ticket.id), ticket);
    },
  });
}
