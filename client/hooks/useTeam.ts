import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

/** API shape from GET /api/auth/members */
export interface ApiMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  createdAt?: string;
  emailVerified?: boolean;
  avatarUrl?: string;
}

/** API shape from GET /api/auth/invites */
export interface ApiInvite {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
  createdAt: string;
}

async function fetchMembers(): Promise<ApiMember[]> {
  const res = await authFetch("/api/auth/members");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch members");
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.members)) return data.members;
  return [];
}

async function fetchInvites(): Promise<ApiInvite[]> {
  const res = await authFetch("/api/auth/invites");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch invites");
  return data.invites ?? [];
}

export function useTeamMembers(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.team.members(userId),
    queryFn: fetchMembers,
    enabled: !!userId,
  });
}

export function useTeamInvites(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.team.invites(userId),
    queryFn: fetchInvites,
    enabled: !!userId,
  });
}

export function useSendInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: "admin" | "member" }) => {
      const res = await authFetch("/api/auth/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send invite");
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.team.invites() });
    },
  });
}

export function useCancelInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      const res = await authFetch(`/api/auth/invites/${inviteId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to cancel invite");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.team.invites() });
    },
  });
}

export function useUpdateMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "member" }) => {
      const res = await authFetch(`/api/auth/members/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update role");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.team.members() });
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const res = await authFetch(`/api/auth/members/${userId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to remove member");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.team.members() });
    },
  });
}

export function useTransferOwnership() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (targetUserId: string) => {
      const res = await authFetch("/api/auth/transfer-ownership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to transfer ownership");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.team.members() });
      // Also invalidate 'me' because current user's role changed
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}
