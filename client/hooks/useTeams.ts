import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { Team, TeamCreateRequest, TeamUpdateRequest } from "@shared/api";

const TEAMS_QUERY_KEY = ["teams"];

export function useTeams() {
  return useQuery({
    queryKey: TEAMS_QUERY_KEY,
    queryFn: async (): Promise<Team[]> => {
      const res = await authFetch("/api/teams");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch teams");
      return data.teams || [];
    },
  });
}

export function useTeam(id: string | undefined) {
  return useQuery({
    queryKey: [...TEAMS_QUERY_KEY, id],
    queryFn: async (): Promise<Team> => {
      const res = await authFetch(`/api/teams/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch team");
      return data;
    },
    enabled: !!id,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: TeamCreateRequest): Promise<Team> => {
      const res = await authFetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to create team");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEY });
    },
  });
}

export function useUpdateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: TeamUpdateRequest & { id: string }): Promise<Team> => {
      const res = await authFetch(`/api/teams/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update team");
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...TEAMS_QUERY_KEY, variables.id] });
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEY });
    },
  });
}

export function useAddTeamMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ teamId, memberId }: { teamId: string; memberId: string }): Promise<void> => {
      const res = await authFetch(`/api/teams/${teamId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to add member");
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...TEAMS_QUERY_KEY, variables.teamId] });
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEY });
    },
  });
}

export function useRemoveTeamMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ teamId, memberId }: { teamId: string; memberId: string }): Promise<void> => {
      const res = await authFetch(`/api/teams/${teamId}/members/${memberId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to remove member");
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...TEAMS_QUERY_KEY, variables.teamId] });
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEY });
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: string | { id: string; confirmSoleAdmin?: boolean }): Promise<void> => {
      const id = typeof input === "string" ? input : input.id;
      const confirmSoleAdmin = typeof input === "string" ? false : Boolean(input.confirmSoleAdmin);
      const query = confirmSoleAdmin ? "?confirmSoleAdmin=true" : "";
      const res = await authFetch(`/api/teams/${id}${query}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        const err = new Error(data.message || data.error || "Failed to delete team") as Error & {
          code?: string;
        };
        err.code = data.error;
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEY });
    },
  });
}

export function usePatchTeamMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      teamId: string;
      memberId: string;
      role: "admin" | "lead" | "member" | "viewer";
    }) => {
      const res = await authFetch(
        `/api/teams/${input.teamId}/members/${input.memberId}/role`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: input.role }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update team member role");
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...TEAMS_QUERY_KEY, variables.teamId] });
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEY });
    },
  });
}

export function useTransferTeamAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { teamId: string; toUserId: string; fromUserId?: string }) => {
      const res = await authFetch(`/api/teams/${input.teamId}/transfer-admin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toUserId: input.toUserId,
          fromUserId: input.fromUserId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to transfer team admin");
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...TEAMS_QUERY_KEY, variables.teamId] });
      queryClient.invalidateQueries({ queryKey: TEAMS_QUERY_KEY });
    },
  });
}
