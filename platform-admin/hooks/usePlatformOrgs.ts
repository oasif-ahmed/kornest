import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { platformQueryKeys } from "@/lib/queryKeys";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export interface PlatformOrg {
  id: string;
  name: string;
  plan: "starter" | "team" | "business" | "enterprise";
  status: "trialing" | "active" | "past_due" | "canceled";
  seatCount: number;
  seatLimit: number;
  storageUsedBytes: number;
  storageLimitBytes: number;
  trialEndsAt?: string | null;
  createdAt: string;
}

export interface PlatformOrgsResponse {
  orgs: PlatformOrg[];
  total: number;
  page: number;
  limit: number;
}

export interface OrgFilters {
  page?: number;
  limit?: number;
  search?: string;
  plan?: string;
  status?: string;
  trialFilter?: string;
  hasStripeSub?: string;
  storageOver90?: string;
  seatOverLimit?: string;
  sortBy?: string;
  sortOrder?: string;
}

export function usePlatformOrgs(filters: OrgFilters = {}) {
  const { user } = usePlatformAuth();
  const {
    page = 1,
    limit = 20,
    search = "",
    plan = "",
    status = "",
    trialFilter = "",
    hasStripeSub = "",
    storageOver90 = "",
    seatOverLimit = "",
    sortBy = "createdAt",
    sortOrder = "desc",
  } = filters;

  return useQuery({
    queryKey: platformQueryKeys.orgs({
      page,
      search,
      plan,
      status,
      trialFilter,
      hasStripeSub,
      storageOver90,
      seatOverLimit,
      sortBy,
      sortOrder,
    }),
    queryFn: async (): Promise<PlatformOrgsResponse> => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      if (search) params.set("search", search);
      if (plan) params.set("plan", plan);
      if (status) params.set("status", status);
      if (trialFilter) params.set("trialFilter", trialFilter);
      if (hasStripeSub) params.set("hasStripeSub", hasStripeSub);
      if (storageOver90) params.set("storageOver90", storageOver90);
      if (seatOverLimit) params.set("seatOverLimit", seatOverLimit);
      if (sortBy) params.set("sortBy", sortBy);
      if (sortOrder) params.set("sortOrder", sortOrder);

      const res = await authFetch(`/api/platform/orgs?${params.toString()}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err.error || err.message || "Failed to load organizations"
        );
      }
      return res.json();
    },
    enabled: !!user,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
}
