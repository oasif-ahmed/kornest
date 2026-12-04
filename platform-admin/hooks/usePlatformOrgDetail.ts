import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { platformQueryKeys } from "@/lib/queryKeys";
import { usePlatformAuth } from "@/hooks/usePlatformAuth";

export interface OrgDetailSubscription {
  plan: string;
  status: string;
  seatLimit: number;
  limits: {
    storageBytes: number;
    videoMinutesPerMonth: number;
    modules: string[];
  };
  trialEndsAt?: string | null;
  currentPeriodEnd?: string | null;
}

export interface OrgDetailUsage {
  storageUsedBytes: number;
  storageLimitBytes: number;
  storageUsedPercent: number;
  videoMinutesUsed: number;
  videoMinutesLimit: number;
  seatCount: number;
}

export interface OrgDetailStripeBilling {
  customerId: string | null;
  subscriptionId: string | null;
  status: string;
  cancelAtPeriodEnd: boolean;
  interval: string | null;
  quantity: number;
  amountCents: number;
  monthlyAmountCents: number;
  currency: string;
}

export interface OrgDetailResponse {
  id: string;
  name: string;
  createdAt: string;
  ownerEmail?: string;
  memberCount: number;
  subscription: OrgDetailSubscription;
  usage: OrgDetailUsage;
  stripeBilling?: OrgDetailStripeBilling | null;
  adminNotes: string;
}

export function usePlatformOrgDetail(orgId: string) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.orgDetail(orgId),
    queryFn: async (): Promise<OrgDetailResponse> => {
      const res = await authFetch(`/api/platform/orgs/${orgId}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err.error || err.message || "Failed to load organization details"
        );
      }
      return res.json();
    },
    enabled: !!user && !!orgId,
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useChangePlan(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (plan: string) => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/plan`, {
        method: "PATCH",
        body: JSON.stringify({ plan }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || err.message || "Failed to change plan");
      }
      return res.json();
    },
    onSuccess: (data) => {
      if (data?.organization) {
        queryClient.setQueryData(
          platformQueryKeys.orgDetail(orgId),
          data.organization
        );
      }
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgDetail(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgActivity(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: ["platform", "activity"],
      });
      queryClient.invalidateQueries({
        queryKey: ["platform", "orgs"],
      });
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.overview,
      });
    },
  });
}

export function useChangeStatus(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (status: string) => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || err.message || "Failed to change status");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgDetail(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgActivity(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: ["platform", "activity"],
      });
      queryClient.invalidateQueries({
        queryKey: ["platform", "orgs"],
      });
    },
  });
}

export function useExtendTrial(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (trialEndsAt: string) => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/trial`, {
        method: "PATCH",
        body: JSON.stringify({ trialEndsAt }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || err.message || "Failed to extend trial");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgDetail(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgActivity(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: ["platform", "activity"],
      });
      queryClient.invalidateQueries({
        queryKey: ["platform", "orgs"],
      });
    },
  });
}

export interface OrgMember {
  id: string;
  email: string;
  role: string;
  name: string;
  joinedAt: string;
}

export interface OrgActivity {
  id: string;
  action: string;
  adminEmail: string;
  details: any;
  createdAt: string;
}

export interface OrgUserActivity {
  id: string;
  action: string;
  actorEmail: string | null;
  actorName: string | null;
  targetEmail: string | null;
  details: any;
  source: string;
  createdAt: string;
}

export interface OrgInvoice {
  id: string;
  amountCents: number;
  currency: string;
  status: string;
  created: number;
  pdfUrl?: string;
}

export function usePlatformOrgMembers(orgId: string) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.orgMembers(orgId),
    queryFn: async (): Promise<{ members: OrgMember[] }> => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/members`);
      if (!res.ok) {
        throw new Error("Failed to load organization members");
      }
      return res.json();
    },
    enabled: !!user && !!orgId,
  });
}

export function usePlatformOrgActivity(orgId: string) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.orgActivity(orgId),
    queryFn: async (): Promise<{ activity: OrgActivity[] }> => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/activity`);
      if (!res.ok) {
        throw new Error("Failed to load organization activity logs");
      }
      return res.json();
    },
    enabled: !!user && !!orgId,
  });
}

export function usePlatformOrgUserActivity(orgId: string) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.orgUserActivity(orgId),
    queryFn: async (): Promise<{ activity: OrgUserActivity[] }> => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/user-activity`);
      if (!res.ok) {
        throw new Error("Failed to load organization user activity");
      }
      return res.json();
    },
    enabled: !!user && !!orgId,
  });
}

export function usePlatformOrgInvoices(orgId: string) {
  const { user } = usePlatformAuth();
  return useQuery({
    queryKey: platformQueryKeys.orgInvoices(orgId),
    queryFn: async (): Promise<{ invoices: OrgInvoice[] }> => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/invoices`);
      if (!res.ok) {
        throw new Error("Failed to load organization invoices");
      }
      return res.json();
    },
    enabled: !!user && !!orgId,
  });
}

export function useUpdateOrgNotes(orgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (notes: string) => {
      const res = await authFetch(`/api/platform/orgs/${orgId}/notes`, {
        method: "PATCH",
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || err.message || "Failed to update notes");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgDetail(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: platformQueryKeys.orgActivity(orgId),
      });
      queryClient.invalidateQueries({
        queryKey: ["platform", "activity"],
      });
    },
  });
}
