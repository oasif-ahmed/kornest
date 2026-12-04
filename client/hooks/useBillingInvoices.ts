import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";
import { useAuth } from "@/hooks/useAuth";

export interface BillingInvoice {
  id: string;
  number: string | null;
  status: string;
  amountPaidCents: number;
  amountDueCents: number;
  currency: string;
  createdAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
}

export interface BillingInvoicesResponse {
  invoices: BillingInvoice[];
  stripeConnected: boolean;
}

export function useBillingInvoices(enabled = true) {
  const { user } = useAuth();
  const canManageBilling = user?.role === "owner" || user?.role === "admin";

  return useQuery({
    queryKey: queryKeys.billing.invoices(user?.id),
    queryFn: async (): Promise<BillingInvoicesResponse> => {
      const res = await authFetch("/api/billing/invoices");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load invoices");
      }
      return res.json();
    },
    enabled: !!user?.id && canManageBilling && enabled,
    staleTime: 60_000,
  });
}
