import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { platformQueryKeys } from "@/lib/queryKeys";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export interface PlatformOverviewResponse {
  totalOrgs: number;
  signupsLast7Days: number;
  signupsLast30Days: number;
  totalStorageUsedBytes: number;
  planCounts: {
    starter: number;
    team: number;
    business: number;
    enterprise: number;
  };
  statusCounts?: Record<string, number>;
  signupsByDay: Array<{ date: string; count: number }>;
  recentOrgs: Array<{
    id: string;
    name: string;
    plan: string;
    createdAt: string;
    ownerName: string;
    ownerEmail: string;
    signupType: "email" | "oauth-google" | "oauth-github" | "unknown";
    signupLabel: string;
  }>;
  billing?: {
    stripeConnected: boolean;
    mrrCents: number;
    mrrCurrency: string;
    activeStripeSubscriptions: number;
    cancelingStripeSubscriptions: number;
    orgsWithStripeSubscription: number;
  };
}

export function usePlatformOverview() {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.overview,
    queryFn: async (): Promise<PlatformOverviewResponse> => {
      const res = await authFetch("/api/platform/overview");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err.error || err.message || "Failed to load platform overview"
        );
      }
      return res.json();
    },
    enabled: !!user,
    staleTime: 30_000,
  });
}
