import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export interface BillingOverviewData {
  mrrCents: number;
  activeSubscriptions: number;
  cancelingSubscriptions: number;
  failedPayments: number;
  invoicesByMonth: { month: string; amountCents: number; count: number }[];
  revenueByPlan: { plan: string; mrrCents: number }[];
}

export function useBillingOverview() {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: ["platform-billing-overview"],
    queryFn: async (): Promise<BillingOverviewData> => {
      const res = await authFetch("/api/platform/billing/overview");
      if (!res.ok) throw new Error("Failed to load billing overview");
      return res.json();
    },
    enabled: !!user,
  });
}
