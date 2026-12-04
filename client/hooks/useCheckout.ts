import { useMutation } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";

export type CheckoutPlan = "team" | "business";
export type CheckoutInterval = "monthly" | "annual";

export interface CheckoutResponse {
  url: string;
  sessionId: string;
}

export function useCreateCheckout() {
  return useMutation({
    mutationFn: async ({
      plan,
      interval,
    }: {
      plan: CheckoutPlan;
      interval: CheckoutInterval;
    }): Promise<CheckoutResponse> => {
      const res = await authFetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to start checkout");
      }
      return data as CheckoutResponse;
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
  });
}
