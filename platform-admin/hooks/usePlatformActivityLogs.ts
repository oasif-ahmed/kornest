import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { platformQueryKeys } from "@/lib/queryKeys";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export type ActivityFeedType = "user" | "platform";

export interface PlatformActivityItem {
  id: string;
  organizationId: string;
  organizationName: string | null;
  action: string;
  /** Platform override actor */
  adminEmail?: string;
  /** Org user actor */
  actorEmail?: string | null;
  actorName?: string | null;
  targetEmail?: string | null;
  details: unknown;
  source?: string;
  createdAt: string;
}

export interface PlatformActivityResponse {
  type?: ActivityFeedType;
  activity: PlatformActivityItem[];
  total: number;
  page: number;
  limit: number;
}

export interface ActivityLogFilters {
  type?: ActivityFeedType;
  organizationId?: string;
  action?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export function usePlatformActivityLogs(filters: ActivityLogFilters = {}) {
  const { user } = usePlatformAuth();
  const {
    type = "user",
    organizationId = "",
    action = "all",
    search = "",
    page = 1,
    limit = 50,
  } = filters;

  return useQuery({
    queryKey: platformQueryKeys.activity({
      type,
      organizationId,
      action,
      search,
      page,
      limit,
    }),
    queryFn: async (): Promise<PlatformActivityResponse> => {
      const params = new URLSearchParams();
      params.set("type", type);
      if (organizationId) params.set("organizationId", organizationId);
      if (action && action !== "all") params.set("action", action);
      if (search.trim()) params.set("search", search.trim());
      params.set("page", String(page));
      params.set("limit", String(limit));

      const res = await authFetch(`/api/platform/activity?${params}`);
      if (!res.ok) {
        throw new Error("Failed to load activity logs");
      }
      return res.json();
    },
    enabled: !!user,
    placeholderData: keepPreviousData,
  });
}
