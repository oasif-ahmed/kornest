import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { authFetch } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useSocket } from "@/contexts/SocketContext";
import type { AppNotification, NotificationsListResponse } from "@shared/notification";

const QUERY_KEY = ["notifications"];

async function fetchNotifications(): Promise<NotificationsListResponse> {
  const res = await authFetch("/api/notifications?limit=30");
  if (!res.ok) throw new Error("Failed to load notifications");
  return res.json();
}

export function formatNotificationTime(createdAt: string): string {
  try {
    return formatDistanceToNow(new Date(createdAt), { addSuffix: true });
  } catch {
    return "Recently";
  }
}

export function useNotifications() {
  const { isAuthenticated } = useAuth();
  const { on, off } = useSocket();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchNotifications,
    enabled: isAuthenticated,
    staleTime: 30_000,
    refetchInterval: isAuthenticated ? 60_000 : false,
  });

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  }, [queryClient]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const handleNew = (notification: AppNotification) => {
      queryClient.setQueryData<NotificationsListResponse>(QUERY_KEY, (prev) => {
        if (!prev) {
          return {
            notifications: [notification],
            unreadCount: notification.read ? 0 : 1,
          };
        }
        const withoutDup = prev.notifications.filter((n) => n.id !== notification.id);
        const next = [notification, ...withoutDup].slice(0, 30);
        const unreadDelta = notification.read ? 0 : 1;
        return {
          notifications: next,
          unreadCount: notification.read ? prev.unreadCount : prev.unreadCount + unreadDelta,
        };
      });
    };

    const handleCount = ({ unreadCount: count }: { unreadCount: number }) => {
      queryClient.setQueryData<NotificationsListResponse>(QUERY_KEY, (prev) =>
        prev ? { ...prev, unreadCount: count } : { notifications: [], unreadCount: count }
      );
    };

    on("notification:new", handleNew);
    on("notification:count", handleCount);
    return () => {
      off("notification:new", handleNew);
      off("notification:count", handleCount);
    };
  }, [isAuthenticated, on, off, queryClient]);

  const markRead = useCallback(
    async (id: string) => {
      queryClient.setQueryData<NotificationsListResponse>(QUERY_KEY, (prev) => {
        if (!prev) return prev;
        const target = prev.notifications.find((n) => n.id === id);
        if (!target || target.read) return prev;
        return {
          notifications: prev.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
          unreadCount: Math.max(0, prev.unreadCount - 1),
        };
      });
      await authFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      invalidate();
    },
    [queryClient, invalidate]
  );

  const markAllRead = useCallback(async () => {
    queryClient.setQueryData<NotificationsListResponse>(QUERY_KEY, (prev) =>
      prev
        ? {
            notifications: prev.notifications.map((n) => ({ ...n, read: true })),
            unreadCount: 0,
          }
        : prev
    );
    await authFetch("/api/notifications/read-all", { method: "PATCH" });
    invalidate();
  }, [queryClient, invalidate]);

  const dismiss = useCallback(
    async (id: string) => {
      queryClient.setQueryData<NotificationsListResponse>(QUERY_KEY, (prev) => {
        if (!prev) return prev;
        const target = prev.notifications.find((n) => n.id === id);
        return {
          notifications: prev.notifications.filter((n) => n.id !== id),
          unreadCount:
            target && !target.read ? Math.max(0, prev.unreadCount - 1) : prev.unreadCount,
        };
      });
      await authFetch(`/api/notifications/${id}`, { method: "DELETE" });
      invalidate();
    },
    [queryClient, invalidate]
  );

  const dismissAll = useCallback(async () => {
    queryClient.setQueryData<NotificationsListResponse>(QUERY_KEY, () => ({
      notifications: [],
      unreadCount: 0,
    }));
    await authFetch("/api/notifications", { method: "DELETE" });
    invalidate();
    setIsOpen(false);
  }, [queryClient, invalidate]);

  const handleNotificationClick = useCallback(
    async (notification: AppNotification, navigate: (href: string) => void) => {
      if (!notification.read) {
        await markRead(notification.id);
      }
      if (notification.entityType === "notice" && notification.entityId) {
        try {
          await authFetch(`/api/notices/${notification.entityId}/read`, { method: "POST" });
        } catch (err) {
          console.error("Failed to mark notice read:", err);
        }
      }
      if (notification.href) {
        navigate(notification.href);
      }
      setIsOpen(false);
    },
    [markRead]
  );

  return {
    notifications,
    unreadCount,
    isLoading,
    isOpen,
    setIsOpen,
    markRead,
    markAllRead,
    dismiss,
    dismissAll,
    handleNotificationClick,
    refetch,
  };
}

export function getNotificationIconType(
  type: AppNotification["type"]
): "message" | "task" | "meeting" | "team" | "notice" | "leave" {
  if (type.startsWith("chat_")) return "message";
  if (type.startsWith("task_")) return "task";
  if (type.startsWith("meeting_")) return "meeting";
  if (type.startsWith("leave_")) return "leave";
  if (type.startsWith("notice_")) return "notice";
  if (type === "team_invite_accepted") return "team";
  return "team";
}
