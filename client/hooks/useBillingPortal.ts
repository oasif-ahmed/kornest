import { useMutation } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";

export interface PortalResponse {
  url: string;
}

export function useBillingPortal() {
  return useMutation({
    mutationFn: async (): Promise<PortalResponse> => {
      const res = await authFetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to open billing portal");
      }
      return data as PortalResponse;
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
  });
}
