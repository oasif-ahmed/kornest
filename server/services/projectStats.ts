import mongoose from "mongoose";
import {
  computeProjectHealth,
  countOverdueOpenTasks,
  getEffectiveHealth,
} from "../../shared/projectHealth";
import { Project, Task } from "../models";

export type ProjectTaskStats = {
  total: number;
  completed: number;
  inProgress: number;
  todo: number;
  progress: number;
};

export type TaskStatusBucket = "done" | "inProgress" | "todo";

/** Map task status to project stat bucket. */
export function classifyTaskStatus(status: string | null | undefined): TaskStatusBucket {
  if (status === "done") return "done";
  if (status === "in-progress" || status === "review") return "inProgress";
  return "todo";
}

/** Pure rollup from per-bucket counts. */
export function statsFromTaskCounts(counts: {
  done: number;
  inProgress: number;
  todo: number;
}): ProjectTaskStats {
  const completed = counts.done;
  const inProgress = counts.inProgress;
  const todo = counts.todo;
  const total = completed + inProgress + todo;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, inProgress, todo, progress };
}

/** Aggregate task statuses into project stats shape. */
export function statsFromTaskStatuses(statuses: Array<string | null | undefined>): ProjectTaskStats {
  let done = 0;
  let inProgress = 0;
  let todo = 0;
  for (const status of statuses) {
    const bucket = classifyTaskStatus(status);
    if (bucket === "done") done += 1;
    else if (bucket === "inProgress") inProgress += 1;
    else todo += 1;
  }
  return statsFromTaskCounts({ done, inProgress, todo });
}

function normalizeProjectId(
  projectId: string | mongoose.Types.ObjectId | null | undefined
): string | null {
  if (projectId == null || projectId === "") return null;
  const id = typeof projectId === "string" ? projectId : projectId.toString();
  return mongoose.Types.ObjectId.isValid(id) ? id : null;
}

/**
 * Recompute and persist stats, progress, and computed health for one project.
 */
export async function recomputeProjectStats(
  projectId: string | mongoose.Types.ObjectId | null | undefined
): Promise<void> {
  const id = normalizeProjectId(projectId);
  if (!id) return;

  const [tasks, project] = await Promise.all([
    (Task as any).find({ projectId: id }).select("status dueDate").lean(),
    (Project as any).findOne({ _id: id }).select("dueDate lifecycleStatus healthOverride").lean(),
  ]);

  if (!project) return;

  const rollup = statsFromTaskStatuses(tasks.map((t: { status?: string }) => t.status));
  const overdueOpenTaskCount = countOverdueOpenTasks(tasks);
  const computedHealth = computeProjectHealth({
    progress: rollup.progress,
    dueDate: project.dueDate,
    lifecycleStatus: project.lifecycleStatus,
    overdueOpenTaskCount,
  });
  const effectiveHealth = getEffectiveHealth(computedHealth, project.healthOverride);

  await (Project as any).updateOne(
    { _id: id },
    {
      $set: {
        progress: rollup.progress,
        stats: {
          total: rollup.total,
          completed: rollup.completed,
          inProgress: rollup.inProgress,
          todo: rollup.todo,
        },
        computedHealth,
        status: effectiveHealth,
      },
    }
  );
}

/** Recompute all distinct projects affected by a task mutation. */
export async function refreshProjectStatsForTaskChange(
  previousProjectId: string | mongoose.Types.ObjectId | null | undefined,
  nextProjectId: string | mongoose.Types.ObjectId | null | undefined
): Promise<void> {
  const ids = new Set<string>();
  const prev = normalizeProjectId(previousProjectId);
  const next = normalizeProjectId(nextProjectId);
  if (prev) ids.add(prev);
  if (next) ids.add(next);
  await Promise.all([...ids].map((id) => recomputeProjectStats(id)));
}

/** Recompute stats for every project referenced by tasks matching a filter. */
export async function refreshProjectStatsForTaskFilter(filter: Record<string, unknown>): Promise<void> {
  const projectIds: unknown[] = await (Task as any).distinct("projectId", {
    ...filter,
    projectId: { $ne: null },
  });
  const ids = projectIds
    .map((id) => normalizeProjectId(id as string))
    .filter((id): id is string => id != null);
  await Promise.all(ids.map((id) => recomputeProjectStats(id)));
}

export async function safeRefreshProjectStatsForTaskChange(
  previousProjectId: string | mongoose.Types.ObjectId | null | undefined,
  nextProjectId: string | mongoose.Types.ObjectId | null | undefined
): Promise<void> {
  try {
    await refreshProjectStatsForTaskChange(previousProjectId, nextProjectId);
  } catch (error) {
    console.error("[projectStats] Failed to refresh project stats:", error);
  }
}

export async function safeRefreshProjectStatsForTaskFilter(filter: Record<string, unknown>): Promise<void> {
  try {
    await refreshProjectStatsForTaskFilter(filter);
  } catch (error) {
    console.error("[projectStats] Failed to refresh project stats for filter:", error);
  }
}
