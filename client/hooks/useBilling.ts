import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "@/hooks/useAuth";

export interface BillingAccess {
  modules: string[];
  maxActiveSprints: number;
  canCompleteSprint: boolean;
  isReadOnly: boolean;
  isTrialGraceReadOnly: boolean;
  plan: string;
  status: string;
  trialEndsAt: string | null;
}

export interface BillingPlanResponse {
  organizationId: string;
  organizationName: string;
  subscription: {
    plan: string;
    status: string;
    seatLimit: number;
    limits: {
      storageBytes: number;
      videoMinutesPerMonth: number;
      maxMeetingParticipants: number;
      maxRooms: number;
      modules: string[];
      maxActiveSprints?: number;
      canCompleteSprint?: boolean;
    };
    trialEndsAt: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd?: boolean;
    cancelAt?: string | null;
    hasStripeSubscription?: boolean;
    hasScheduledCancellation?: boolean;
  };
  usage: {
    storageUsedBytes: number;
    storageLimitBytes: number;
    storageUsedPercent: number;
    videoMinutesUsed: number;
    videoMinutesLimit: number;
    seatCount: number;
  };
  access: BillingAccess;
}

export function useBillingPlan() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.billing.plan(user?.id),
    queryFn: async (): Promise<BillingPlanResponse> => {
      const res = await authFetch("/api/billing/plan");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load billing plan");
      }
      return res.json();
    },
    enabled: !!user?.id,
    staleTime: 0,
    refetchOnMount: "always",
  });
}
