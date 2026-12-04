import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export interface Invoice {
  id: string;
  amountCents: number;
  currency: string;
  status: string;
  created: number;
  pdfUrl: string | null;
  customerEmail: string | null;
  orgName: string;
  orgId: string | null;
}

export interface BillingInvoicesData {
  invoices: Invoice[];
  hasMore: boolean;
  lastId: string | null;
}

export function useBillingInvoices(startingAfter?: string) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: ["platform-billing-invoices", startingAfter],
    queryFn: async (): Promise<BillingInvoicesData> => {
      const url = new URL("/api/platform/billing/invoices", window.location.origin);
      if (startingAfter) url.searchParams.set("startingAfter", startingAfter);
      const res = await authFetch(url.pathname + url.search);
      if (!res.ok) throw new Error("Failed to load invoices");
      return res.json();
    },
    enabled: !!user,
  });
}
