/** Sprint delivery metrics helpers (client + server). */

export const DEFAULT_VELOCITY_WINDOW = 6;

export type SprintMetricsSnapshot = {
  committedTasks?: number;
  completedTasks?: number;
  carryOverCount?: number;
  carryOverTasks?: number;
  completedAt?: string;
};

export type SprintForMetrics = {
  id: string;
  status: string;
  endDate?: string | Date | null;
  createdAt?: string | Date | null;
  metrics?: SprintMetricsSnapshot | null;
};

export type TaskForMetrics = {
  sprintId?: string | null;
  status: string;
};

function sprintSortTime(sprint: SprintForMetrics): number {
  return new Date(sprint.endDate || sprint.createdAt || 0).getTime();
}

/**
 * Freeze committed / completed / carry-over metrics from tasks still on the sprint.
 * Call this *before* moving incomplete tasks off the sprint on complete.
 */
export function buildSprintMetricsSnapshot(
  tasks: TaskForMetrics[],
  options?: { completedAt?: Date | string }
): {
  committedTasks: number;
  completedTasks: number;
  carryOverCount: number;
  carryOverTasks: number;
  completedAt: string;
} {
  const completedAt = new Date(options?.completedAt ?? Date.now()).toISOString();
  let committedTasks = 0;
  let completedTasks = 0;
  let carryOverCount = 0;

  for (const task of tasks) {
    committedTasks += 1;
    if (task.status === "done") {
      completedTasks += 1;
    } else {
      carryOverCount += 1;
    }
  }

  return {
    committedTasks,
    completedTasks,
    carryOverCount,
    carryOverTasks: carryOverCount,
    completedAt,
  };
}

/** Tasks completed in a sprint — prefers frozen snapshot when present. */
export function sprintCompletedTasks(
  sprint: SprintForMetrics,
  tasks: TaskForMetrics[]
): number {
  if (sprint.metrics?.completedTasks != null) {
    return sprint.metrics.completedTasks;
  }
  return tasks.filter((t) => t.sprintId === sprint.id && t.status === "done").length;
}

/** Committed / scoped tasks — prefers snapshot; else count of tasks still on sprint. */
export function sprintCommittedTasks(
  sprint: SprintForMetrics,
  tasks: TaskForMetrics[]
): number {
  if (sprint.metrics?.committedTasks != null) {
    return sprint.metrics.committedTasks;
  }
  return tasks.filter((t) => t.sprintId === sprint.id).length;
}

export type VelocityResult = {
  /** Rounded average tasks completed per completed sprint; null if no sample. */
  velocity: number | null;
  sampleSize: number;
  window: number;
  perSprint: { sprintId: string; completedTasks: number; usedSnapshot: boolean }[];
  /** How completedTasks were sourced across the sample. */
  source: "snapshot" | "live" | "mixed";
  /** Total completed tasks across the velocity sample (not org-wide done). */
  sampleCompletedTasks: number;
};

/**
 * Average per-sprint completed tasks over the last N COMPLETED sprints.
 * Never divides org-wide lifetime done tasks by sprint count.
 */
export function computeAverageVelocity(
  sprints: SprintForMetrics[],
  tasks: TaskForMetrics[],
  options?: { lastN?: number }
): VelocityResult {
  const window = options?.lastN ?? DEFAULT_VELOCITY_WINDOW;
  const completed = sprints
    .filter((s) => s.status === "COMPLETED")
    .sort((a, b) => sprintSortTime(b) - sprintSortTime(a))
    .slice(0, window);

  if (completed.length === 0) {
    return {
      velocity: null,
      sampleSize: 0,
      window,
      perSprint: [],
      source: "live",
      sampleCompletedTasks: 0,
    };
  }

  let snapshotCount = 0;
  const perSprint = completed.map((s) => {
    const usedSnapshot = s.metrics?.completedTasks != null;
    if (usedSnapshot) snapshotCount++;
    return {
      sprintId: s.id,
      completedTasks: sprintCompletedTasks(s, tasks),
      usedSnapshot,
    };
  });

  const sampleCompletedTasks = perSprint.reduce((acc, p) => acc + p.completedTasks, 0);
  const velocity = Math.round(sampleCompletedTasks / perSprint.length);
  const source: VelocityResult["source"] =
    snapshotCount === completed.length
      ? "snapshot"
      : snapshotCount === 0
        ? "live"
        : "mixed";

  return {
    velocity,
    sampleSize: perSprint.length,
    window,
    perSprint,
    source,
    sampleCompletedTasks,
  };
}

/** Count of tasks committed to a sprint (live task membership). */
export function sumSprintPlannedTasks(tasks: TaskForMetrics[]): number {
  return tasks.length;
}

export type CapacityLoad = {
  plannedTasks: number;
  capacityTasks: number | null;
  /** True when capacity is set and planned exceeds it. */
  overCapacity: boolean;
  /** 0–100+ percent of capacity used; null if no capacity. */
  loadPercent: number | null;
};

/** Compare planned tasks against optional team capacity (AGILE-P1-005). */
export function computeCapacityLoad(
  plannedTasks: number,
  capacityTasks: number | null | undefined
): CapacityLoad {
  const planned = Math.max(0, Number(plannedTasks) || 0);
  const capacity = capacityTasks == null ? null : Number(capacityTasks);

  if (capacity == null || Number.isNaN(capacity) || capacity <= 0) {
    return {
      plannedTasks: planned,
      capacityTasks: null,
      overCapacity: false,
      loadPercent: null,
    };
  }

  return {
    plannedTasks: planned,
    capacityTasks: capacity,
    overCapacity: planned > capacity,
    loadPercent: Math.round((planned / capacity) * 100),
  };
}

export type SprintPredictabilityRow = {
  sprintId: string;
  committedTasks: number;
  completedTasks: number;
  /** completedTasks / committedTasks as 0–100; null if no commitment */
  predictabilityPercent: number | null;
  carryOverTasks: number;
  /** carryOverTasks / committedTasks as 0–100; null if no commitment */
  carryOverRatePercent: number | null;
  usedSnapshot: boolean;
};

export type DeliveryPredictabilityResult = {
  /** Avg predictability % over sample; null if insufficient data */
  avgPredictabilityPercent: number | null;
  /** Avg carry-over rate % over sample */
  avgCarryOverRatePercent: number | null;
  sampleSize: number;
  window: number;
  series: SprintPredictabilityRow[];
  /** True when fewer than 2 completed sprints with usable committed tasks */
  empty: boolean;
};

/**
 * Predictability = completedTasks / committedTasks per completed sprint.
 * Carry-over rate = carryOverTasks / committedTasks (snapshot preferred).
 * AGILE-P1-011.
 */
export function computeDeliveryPredictability(
  sprints: SprintForMetrics[],
  tasks: TaskForMetrics[],
  options?: { lastN?: number }
): DeliveryPredictabilityResult {
  const window = options?.lastN ?? DEFAULT_VELOCITY_WINDOW;
  const completed = sprints
    .filter((s) => s.status === "COMPLETED")
    .sort((a, b) => sprintSortTime(b) - sprintSortTime(a))
    .slice(0, window);

  const series: SprintPredictabilityRow[] = completed.map((s) => {
    const committed = sprintCommittedTasks(s, tasks);
    const completedCount = sprintCompletedTasks(s, tasks);
    const carryOver =
      s.metrics?.carryOverTasks != null
        ? s.metrics.carryOverTasks
        : Math.max(0, committed - completedCount);
    const usedSnapshot = s.metrics?.committedTasks != null;
    return {
      sprintId: s.id,
      committedTasks: committed,
      completedTasks: completedCount,
      predictabilityPercent:
        committed > 0 ? Math.round((completedCount / committed) * 100) : null,
      carryOverTasks: carryOver,
      carryOverRatePercent:
        committed > 0 ? Math.round((carryOver / committed) * 100) : null,
      usedSnapshot,
    };
  });

  const withCommit = series.filter((r) => r.committedTasks > 0);
  if (withCommit.length < 2) {
    return {
      avgPredictabilityPercent: null,
      avgCarryOverRatePercent: null,
      sampleSize: withCommit.length,
      window,
      series,
      empty: true,
    };
  }

  const avgPredictabilityPercent = Math.round(
    withCommit.reduce((a, r) => a + (r.predictabilityPercent ?? 0), 0) / withCommit.length
  );
  const avgCarryOverRatePercent = Math.round(
    withCommit.reduce((a, r) => a + (r.carryOverRatePercent ?? 0), 0) / withCommit.length
  );

  return {
    avgPredictabilityPercent,
    avgCarryOverRatePercent,
    sampleSize: withCommit.length,
    window,
    series,
    empty: false,
  };
}
