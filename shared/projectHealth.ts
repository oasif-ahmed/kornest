export const PROJECT_HEALTH_VALUES = ["On Track", "At Risk", "Off Track"] as const;
export type ProjectHealth = (typeof PROJECT_HEALTH_VALUES)[number];

export const PROJECT_LIFECYCLE_VALUES = [
  "Planning",
  "Active",
  "Paused",
  "Completed",
  "Archived",
] as const;
export type ProjectLifecycleStatus = (typeof PROJECT_LIFECYCLE_VALUES)[number];

export function parseDateOnly(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? null : new Date(parsed);
}

export function isDateBeforeToday(dateStr?: string | null, now = new Date()): boolean {
  const due = parseDateOnly(dateStr);
  if (!due) return false;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return due < today;
}

export function isOpenTaskStatus(status?: string | null): boolean {
  return status !== "done";
}

export function countOverdueOpenTasks(
  tasks: Array<{ status?: string | null; dueDate?: string | null }>,
  now = new Date()
): number {
  return tasks.filter(
    (task) => isOpenTaskStatus(task.status) && isDateBeforeToday(task.dueDate, now)
  ).length;
}

export function normalizeProjectHealth(value?: string | null): ProjectHealth {
  if (value && PROJECT_HEALTH_VALUES.includes(value as ProjectHealth)) {
    return value as ProjectHealth;
  }
  return "On Track";
}

export function normalizeLifecycleStatus(value?: string | null): ProjectLifecycleStatus {
  if (value && PROJECT_LIFECYCLE_VALUES.includes(value as ProjectLifecycleStatus)) {
    return value as ProjectLifecycleStatus;
  }
  return "Active";
}

export function getEffectiveHealth(
  computedHealth: ProjectHealth | string,
  healthOverride?: ProjectHealth | string | null
): ProjectHealth {
  if (healthOverride) return normalizeProjectHealth(healthOverride);
  return normalizeProjectHealth(computedHealth);
}

export function getProjectHealthColorClass(health: ProjectHealth | string): string {
  switch (normalizeProjectHealth(health)) {
    case "At Risk":
      return "bg-amber-500";
    case "Off Track":
      return "bg-rose-500";
    default:
      return "bg-emerald-500";
  }
}

export interface ProjectHealthInput {
  progress: number;
  dueDate?: string | null;
  lifecycleStatus?: string | null;
  overdueOpenTaskCount: number;
  now?: Date;
}

/** Auto-compute health from overdue tasks, project due date, and completion pace. */
export function computeProjectHealth(input: ProjectHealthInput): ProjectHealth {
  const lifecycle = normalizeLifecycleStatus(input.lifecycleStatus);
  const now = input.now ?? new Date();

  if (lifecycle === "Completed" || lifecycle === "Archived" || lifecycle === "Paused") {
    return "On Track";
  }

  const overdueTasks = input.overdueOpenTaskCount;
  const projectOverdue = input.progress < 100 && isDateBeforeToday(input.dueDate, now);

  if (overdueTasks >= 3) return "Off Track";

  if (projectOverdue) {
    if (input.progress < 50 || overdueTasks >= 2) return "Off Track";
    return "At Risk";
  }

  if (overdueTasks >= 1) return "At Risk";

  return "On Track";
}

export interface ProjectHealthSource {
  status?: string;
  computedHealth?: string;
  healthOverride?: string | null;
  healthOverrideReason?: string | null;
  lifecycleStatus?: string | null;
  progress?: number;
}

export function formatProjectHealthFields(project: ProjectHealthSource) {
  const lifecycleStatus = normalizeLifecycleStatus(project.lifecycleStatus);
  const computedHealth = normalizeProjectHealth(
    project.computedHealth ??
      (PROJECT_HEALTH_VALUES.includes(project.status as ProjectHealth) ? project.status : undefined)
  );
  const health = getEffectiveHealth(computedHealth, project.healthOverride);

  return {
    lifecycleStatus,
    computedHealth,
    health,
    healthOverride: project.healthOverride ?? null,
    healthOverrideReason: project.healthOverrideReason ?? null,
    status: health,
    statusColor: getProjectHealthColorClass(health),
  };
}
