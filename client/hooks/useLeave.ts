import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

export function useLeaveBalance(userId?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.leave.balance(userId),
    queryFn: async () => {
      const res = await authFetch("/api/leave/balance");
      if (!res.ok) throw new Error("Failed to fetch leave balance");
      return res.json();
    },
    enabled: !!userId && enabled,
  });
}

export type LeaveRequestsParams = {
  page?: number;
  limit?: number;
  status?: string;
  scope?: "team" | "mine" | "all";
  department?: string;
  userId?: string;
};

export function useLeaveRequests(
  authUserId?: string,
  params: LeaveRequestsParams = {},
  enabled = true
) {
  const { page = 1, limit = 50, status, scope, department, userId } = params;
  return useQuery({
    queryKey: [
      ...queryKeys.leave.requests(authUserId),
      page,
      limit,
      status,
      scope,
      department,
      userId,
    ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      qs.set("page", String(page));
      qs.set("limit", String(limit));
      if (status && status !== "all") qs.set("status", status);
      if (scope) qs.set("scope", scope);
      if (department && department !== "all") qs.set("department", department);
      if (userId) qs.set("userId", userId);
      const res = await authFetch(`/api/leave/requests?${qs.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch leave requests");
      return res.json() as Promise<{
        requests: any[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>;
    },
    enabled: !!authUserId && enabled,
  });
}

export function useLeaveStats(userId?: string, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.leave.stats(), userId],
    queryFn: async () => {
      const res = await authFetch("/api/leave/stats");
      if (!res.ok) throw new Error("Failed to fetch leave stats");
      return res.json();
    },
    enabled: !!userId && enabled,
  });
}

export function useLeaveHolidays(userId?: string, year?: number, enabled = true) {
  const y = year ?? new Date().getFullYear();
  return useQuery({
    queryKey: queryKeys.leave.holidays(y),
    queryFn: async () => {
      const res = await authFetch(`/api/leave/holidays?year=${y}`);
      if (!res.ok) throw new Error("Failed to fetch holidays");
      return res.json() as Promise<{ holidays: Array<{ id: string; date: string; name: string; location?: string }> }>;
    },
    enabled: !!userId && enabled,
  });
}

export function useLeaveManagerMeta(userId?: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.leave.managerMeta(userId),
    queryFn: async () => {
      const res = await authFetch("/api/leave/manager-meta");
      if (!res.ok) throw new Error("Failed to fetch manager meta");
      return res.json() as Promise<{ isManager: boolean; directReportCount: number }>;
    },
    enabled: !!userId && enabled,
  });
}
