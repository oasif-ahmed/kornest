import { useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { authFetch } from "@/lib/api";
import { useSocket } from "@/contexts/SocketContext";
import { useAuth } from "@/hooks/useAuth";
import type { TaskDto, SprintDto, TaskSubmission } from "@shared/tasks";

/** @deprecated Prefer TaskDto from @shared/tasks — re-exported for existing imports */
export type Task = TaskDto;
export type Submission = TaskSubmission;
export type Sprint = SprintDto;

/** Infinite-query page shape for `queryKeys.tasks.list("backlog")`. */
type BacklogPage = {
  tasks: Task[];
  nextCursor: string | null;
  hasMore: boolean;
};
type BacklogInfiniteData = {
  pages: BacklogPage[];
  pageParams: (string | null)[];
};

function mapBacklogPages(
  data: BacklogInfiniteData | undefined,
  mapTasks: (tasks: Task[]) => Task[]
): BacklogInfiniteData | undefined {
  if (!data?.pages) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      tasks: mapTasks(page.tasks ?? []),
    })),
  };
}

async function fetchTasks(params?: { teamId?: string; limit?: number; status?: "open" | "all" }): Promise<Task[]> {
  const search = new URLSearchParams();
  if (params?.teamId) search.set("teamId", params.teamId);
  if (params?.limit) search.set("limit", String(params.limit));
  if (params?.status === "open") search.set("status", "open");
  const qs = search.toString();
  const res = await authFetch(qs ? `/api/tasks?${qs}` : "/api/tasks");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to fetch tasks");
  return data.tasks ?? [];
}

async function fetchAllTasks(): Promise<Task[]> {
  return fetchTasks();
}

async function fetchTask(id: string): Promise<Task> {
  const res = await authFetch(`/api/tasks/${id}`);
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to fetch task");
  }
  return res.json();
}

export function useTasks() {
  return useQuery({
    queryKey: queryKeys.tasks.list(),
    queryFn: fetchAllTasks,
  });
}

export function useTasksByTeam(
  teamId: string | undefined,
  options?: { limit?: number; status?: "open" | "all" }
) {
  return useQuery({
    queryKey: [...queryKeys.tasks.list(), "team", teamId, options?.limit, options?.status],
    queryFn: () => fetchTasks({ teamId, limit: options?.limit, status: options?.status }),
    enabled: !!teamId,
  });
}

export function useTask(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.tasks.detail(id ?? ""),
    queryFn: () => fetchTask(id!),
    enabled: !!id && enabled,
  });
}

export function useBacklog() {
  const pageSize = 100;
  const query = useInfiniteQuery({
    queryKey: queryKeys.tasks.list("backlog"),
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const params = new URLSearchParams({ limit: String(pageSize) });
      if (pageParam) params.set("cursor", pageParam);
      const res = await authFetch(`/api/tasks/backlog?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch backlog");
      return {
        tasks: (data.tasks ?? []) as Task[],
        nextCursor: (data.nextCursor as string | null) ?? null,
        hasMore: Boolean(data.hasMore),
      };
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor : undefined),
  });

  useEffect(() => {
    if (query.hasNextPage && !query.isFetchingNextPage) {
      void query.fetchNextPage();
    }
  }, [query.hasNextPage, query.isFetchingNextPage, query.dataUpdatedAt]);

  const data = useMemo(
    () => query.data?.pages.flatMap((p) => p.tasks) ?? [],
    [query.data]
  );

  return {
    ...query,
    data,
    isLoading: query.isLoading,
  };
}

/** Invalidate tasks/sprints when peers mutate (server-emitted org room events). */
export function useTaskSprintRealtime() {
  const queryClient = useQueryClient();
  const { on, off } = useSocket();
  const { user } = useAuth();

  useEffect(() => {
    if (!user?.organizationId) return;

    const handleTaskUpdate = () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
    };
    const handleSprintUpdate = () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sprints.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
    };

    on("task-updated", handleTaskUpdate);
    on("sprint-updated", handleSprintUpdate);
    return () => {
      off("task-updated", handleTaskUpdate);
      off("sprint-updated", handleSprintUpdate);
    };
  }, [user?.organizationId, on, off, queryClient]);
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskData: Omit<Task, "id">) => {
      const res = await authFetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(taskData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create task");
      }
      return res.json() as Promise<Task>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...taskData }: Partial<Task> & { id: string }) => {
      const res = await authFetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(taskData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update task");
      }
      return res.json() as Promise<Task>;
    },
    onMutate: async (updatedTask) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks.list() });
      const previousTasks = queryClient.getQueryData<Task[]>(queryKeys.tasks.list());
      if (previousTasks) {
        queryClient.setQueryData<Task[]>(queryKeys.tasks.list(), 
          previousTasks.map(task => 
            task.id === updatedTask.id ? { ...task, ...updatedTask } : task
          )
        );
      }
      return { previousTasks };
    },
    onError: (_err, _newTodo, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKeys.tasks.list(), context.previousTasks);
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.detail(data.id) });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const res = await authFetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete task");
      }
    },
    onSuccess: (_, taskId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.detail(taskId) });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useClearBacklog() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/tasks/backlog", { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to clear backlog");
      }
      return res.json() as Promise<{ deletedCount: number }>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useMoveTasks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ids, sprintId }: { ids: string[]; sprintId: string | null }) => {
      const res = await authFetch("/api/tasks/move", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, sprintId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to move tasks");
      }
    },
    onMutate: async ({ ids, sprintId }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks.list() });
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks.list("backlog") });
      const prevTasks = queryClient.getQueryData<Task[]>(queryKeys.tasks.list());
      const prevBacklog = queryClient.getQueryData<BacklogInfiniteData>(
        queryKeys.tasks.list("backlog")
      );
      const idSet = new Set(ids);

      queryClient.setQueryData<Task[]>(queryKeys.tasks.list(), (old) =>
        Array.isArray(old)
          ? old.map((t) => (idSet.has(t.id) ? { ...t, sprintId } : t))
          : old
      );

      // Backlog uses useInfiniteQuery — cache is { pages, pageParams }, not Task[].
      queryClient.setQueryData<BacklogInfiniteData>(queryKeys.tasks.list("backlog"), (old) => {
        if (!old?.pages) return old;

        if (sprintId === null) {
          // Moving into backlog: drop duplicates, then prepend onto the first page.
          const withoutMoved = mapBacklogPages(old, (tasks) =>
            tasks.filter((t) => !idSet.has(t.id))
          );
          const existingIds = new Set(
            (withoutMoved?.pages ?? []).flatMap((p) => p.tasks.map((t) => t.id))
          );
          const incoming = (prevTasks ?? [])
            .filter((t) => idSet.has(t.id) && !existingIds.has(t.id))
            .map((t) => ({ ...t, sprintId: null as string | null }));
          if (!withoutMoved?.pages.length) {
            return {
              pages: [{ tasks: incoming, nextCursor: null, hasMore: false }],
              pageParams: [null],
            };
          }
          const [first, ...rest] = withoutMoved.pages;
          return {
            ...withoutMoved,
            pages: [{ ...first, tasks: [...incoming, ...first.tasks] }, ...rest],
          };
        }

        // Moving out of backlog into a sprint: remove from all pages.
        return mapBacklogPages(old, (tasks) => tasks.filter((t) => !idSet.has(t.id)));
      });

      return { prevTasks, prevBacklog };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevTasks) queryClient.setQueryData(queryKeys.tasks.list(), ctx.prevTasks);
      if (ctx?.prevBacklog) queryClient.setQueryData(queryKeys.tasks.list("backlog"), ctx.prevBacklog);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
    },
  });
}

export function useReorderTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      type,
      rank,
    }: {
      id: string;
      type: "backlog" | "sprint";
      rank: number;
    }) => {
      const res = await authFetch("/api/tasks/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, type, rank }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to reorder task");
      }
    },
    onMutate: async ({ id, type, rank }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks.list() });
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks.list("backlog") });
      const prevTasks = queryClient.getQueryData<Task[]>(queryKeys.tasks.list());
      const prevBacklog = queryClient.getQueryData<BacklogInfiniteData>(
        queryKeys.tasks.list("backlog")
      );

      const patchRank = (t: Task): Task => {
        if (t.id !== id) return t;
        return type === "backlog" ? { ...t, backlogRank: rank } : { ...t, sprintRank: rank };
      };

      queryClient.setQueryData<Task[]>(queryKeys.tasks.list(), (old) =>
        Array.isArray(old) ? old.map(patchRank) : old
      );
      if (type === "backlog") {
        queryClient.setQueryData<BacklogInfiniteData>(queryKeys.tasks.list("backlog"), (old) => {
          const mapped = mapBacklogPages(old, (tasks) => tasks.map(patchRank));
          if (!mapped?.pages) return mapped;
          // Keep relative order within each page; full rank sort happens after invalidate.
          return mapped;
        });
      }

      return { prevTasks, prevBacklog };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prevTasks) queryClient.setQueryData(queryKeys.tasks.list(), ctx.prevTasks);
      if (ctx?.prevBacklog) queryClient.setQueryData(queryKeys.tasks.list("backlog"), ctx.prevBacklog);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
    },
  });
}

export function useBulkUpdateTasks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      ids: string[];
      assignees?: string[];
      priority?: Task["priority"];
      storyPoints?: number;
      labels?: string[];
    }) => {
      const res = await authFetch("/api/tasks/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to bulk update tasks");
      return data as { updatedCount: number; matchedCount: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
    },
  });
}

// Sprint hooks
export function useSprints() {
  return useQuery({
    queryKey: queryKeys.sprints.list(),
    queryFn: async () => {
      const res = await authFetch("/api/sprints");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch sprints");
      return data.sprints ?? [];
    },
  });
}

export function useCreateSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sprintData: Omit<Sprint, "id">) => {
      const res = await authFetch("/api/sprints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sprintData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || data.error || "Failed to create sprint");
      }
      return res.json() as Promise<Sprint>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sprints.list() });
    },
  });
}

export function useUpdateSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...sprintData }: Partial<Sprint> & { id: string }) => {
      const res = await authFetch(`/api/sprints/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sprintData),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update sprint");
      }
      return res.json() as Promise<Sprint>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sprints.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.sprints.detail(data.id) });
    },
  });
}

export function useDeleteSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/sprints/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete sprint");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sprints.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list("backlog") });
    },
  });
}

export function useStartSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/sprints/${id}/start`, { method: "PATCH" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || data.error || "Failed to start sprint");
      }
      return res.json() as Promise<Sprint>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sprints.list() });
    },
  });
}

export function useCompleteSprint() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      resolution,
      nextSprintId,
      retrospective,
    }: {
      id: string;
      resolution: "backlog" | "next_sprint";
      nextSprintId?: string;
      retrospective?: string;
    }) => {
      const res = await authFetch(`/api/sprints/${id}/complete`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolution, nextSprintId, retrospective }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to complete sprint");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sprints.list() });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.list() });
    },
  });
}

