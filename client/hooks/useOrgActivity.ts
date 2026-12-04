import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

export type OrgActivityActionFilter = "all" | "sprint" | "task" | "agile";

export interface OrgActivityItem {
  id: string;
  action: string;
  actorEmail: string | null;
  actorName: string | null;
  targetEmail: string | null;
  details: Record<string, unknown> | null;
  source: string;
  createdAt: string;
}

export interface OrgActivityPage {
  activity: OrgActivityItem[];
  total: number;
  page: number;
  limit: number;
}

export function useOrgActivity(options: {
  page?: number;
  limit?: number;
  action?: OrgActivityActionFilter;
  enabled?: boolean;
} = {}) {
  const page = options.page ?? 1;
  const limit = options.limit ?? 50;
  const action = options.action ?? "all";
  const enabled = options.enabled ?? true;

  return useQuery({
    queryKey: queryKeys.orgActivity.list(page, limit, action),
    enabled,
    queryFn: async (): Promise<OrgActivityPage> => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        action,
      });
      const res = await authFetch(`/api/admin/activity?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load activity");
      return {
        activity: data.activity ?? [],
        total: data.total ?? 0,
        page: data.page ?? page,
        limit: data.limit ?? limit,
      };
    },
  });
}
