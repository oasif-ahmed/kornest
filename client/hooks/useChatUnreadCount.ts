import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useSocket } from "@/contexts/SocketContext";
import { queryKeys } from "@/lib/queryKeys";

async function fetchChatUnreadCount(): Promise<number> {
  const res = await authFetch("/api/chat/unread-count");
  if (!res.ok) throw new Error("Failed to fetch chat unread count");
  const data = await res.json();
  return typeof data.unreadCount === "number" ? data.unreadCount : 0;
}

export function useChatUnreadCount() {
  const { user } = useAuth();
  const { on, off } = useSocket();
  const queryClient = useQueryClient();
  const key = queryKeys.chat.unreadCount(user?.id);

  const query = useQuery({
    queryKey: key,
    queryFn: fetchChatUnreadCount,
    enabled: !!user?.id,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!user?.id) return;

    const handleCount = ({ unreadCount }: { unreadCount: number }) => {
      queryClient.setQueryData(key, unreadCount);
    };

    on("chat:unread-count", handleCount);
    return () => off("chat:unread-count", handleCount);
  }, [user?.id, on, off, queryClient, key]);

  return {
    unreadCount: query.data ?? 0,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}
