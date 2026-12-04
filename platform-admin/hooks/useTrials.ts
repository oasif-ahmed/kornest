import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export interface TrialOrg {
  id: string;
  name: string;
  status: string;
  trialEndsAt: string | null;
  createdAt: string;
}

export interface TrialsData {
  orgs: TrialOrg[];
  expiringByWeek: { week: string; count: number }[];
  summary?: {
    activeTrials: number;
    expiringWithin7Days: number;
    expiring8to14Days: number;
    gracePeriod: number;
  };
}

export function useTrials(filter: "all" | "expiring" | "grace" = "all") {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: ["platform-trials", filter],
    queryFn: async (): Promise<TrialsData> => {
      const url = new URL("/api/platform/trials", window.location.origin);
      url.searchParams.set("filter", filter);
      const res = await authFetch(url.pathname + url.search);
      if (!res.ok) throw new Error("Failed to load trials");
      return res.json();
    },
    enabled: !!user,
  });
}
