import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { Project, ProjectCreateRequest, ProjectUpdateRequest } from "@shared/api";

const PROJECTS_QUERY_KEY = ["projects"];

export function useProjects() {
  return useQuery({
    queryKey: PROJECTS_QUERY_KEY,
    queryFn: async (): Promise<Project[]> => {
      const res = await authFetch("/api/projects");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch projects");
      return data.projects || [];
    },
  });
}

export function useProject(id: string | undefined) {
  return useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, id],
    queryFn: async (): Promise<Project> => {
      const res = await authFetch(`/api/projects/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch project");
      return data;
    },
    enabled: !!id,
  });
}

export interface ProjectTaskSummary {
  id: string;
  title: string;
  status: "todo" | "in-progress" | "review" | "done";
  priority: "low" | "medium" | "high";
  dueDate?: string;
  assignees?: string[];
  type: string;
  updatedAt?: string;
}

export interface ProjectTasksResponse {
  tasks: ProjectTaskSummary[];
  total: number;
  limit: number;
}

export function useProjectTasks(
  projectId: string | undefined,
  options?: { limit?: number; status?: "open" | "all" }
) {
  const limit = options?.limit ?? 10;
  const status = options?.status ?? "open";

  return useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, projectId, "tasks", { limit, status }],
    queryFn: async (): Promise<ProjectTasksResponse> => {
      const params = new URLSearchParams({
        limit: String(limit),
        status,
      });
      const res = await authFetch(`/api/projects/${projectId}/tasks?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch project tasks");
      return {
        tasks: data.tasks ?? [],
        total: data.total ?? 0,
        limit: data.limit ?? limit,
      };
    },
    enabled: !!projectId,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: ProjectCreateRequest): Promise<Project> => {
      const res = await authFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to create project");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
    },
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: ProjectUpdateRequest & { id: string }): Promise<Project> => {
      const res = await authFetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update project");
      return result;
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData([...PROJECTS_QUERY_KEY, variables.id], updated);
      queryClient.setQueryData(PROJECTS_QUERY_KEY, (old: Project[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((p) => (p.id === updated.id ? { ...p, ...updated } : p));
      });
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, variables.id] });
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
    },
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const res = await authFetch(`/api/projects/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete project");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
    },
  });
}

function invalidateProjectCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  project: Project
) {
  queryClient.setQueryData([...PROJECTS_QUERY_KEY, project.id], project);
  queryClient.setQueryData(PROJECTS_QUERY_KEY, (old: Project[] | undefined) => {
    if (!Array.isArray(old)) return old;
    return old.map((p) => (p.id === project.id ? { ...p, ...project } : p));
  });
  queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, project.id] });
  queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
}

export function usePatchProjectSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      sprintVisibility: "org" | "members";
    }): Promise<Project> => {
      const res = await authFetch(`/api/projects/${input.id}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sprintVisibility: input.sprintVisibility }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update project settings");
      return result;
    },
    onSuccess: (project) => invalidateProjectCaches(queryClient, project),
  });
}

export function usePatchProjectMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      userId: string;
      role: "lead" | "contributor" | "viewer";
    }): Promise<Project> => {
      const res = await authFetch(`/api/projects/${input.id}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: input.userId, role: input.role }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update member role");
      return result;
    },
    onSuccess: (project) => invalidateProjectCaches(queryClient, project),
  });
}

export function useAddMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, ...data }: { projectId: string; title: string; description?: string; date: string; assigneeId?: string }): Promise<Project> => {
      const res = await authFetch(`/api/projects/${projectId}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to add milestone");
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, variables.projectId] });
    },
  });
}

export function useUpdateMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, milestoneId, ...data }: { projectId: string; milestoneId: string; title?: string; description?: string; date?: string; assigneeId?: string; completed?: boolean; active?: boolean }): Promise<Project> => {
      const res = await authFetch(`/api/projects/${projectId}/milestones/${milestoneId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to update milestone");
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, variables.projectId] });
    },
  });
}

export function useDeleteMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, milestoneId }: { projectId: string; milestoneId: string }): Promise<Project> => {
      const res = await authFetch(`/api/projects/${projectId}/milestones/${milestoneId}`, {
        method: "DELETE",
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to delete milestone");
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...PROJECTS_QUERY_KEY, variables.projectId] });
    },
  });
}
