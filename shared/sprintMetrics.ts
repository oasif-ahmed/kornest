/** Sprint velocity / delivery metrics helpers (client + server). */

export const DEFAULT_VELOCITY_WINDOW = 6;

export type SprintMetricsSnapshot = {
  committedPoints?: number;
  completedPoints?: number;
  carryOverCount?: number;
  carryOverPoints?: number;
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
  storyPoints?: number | null;
};

function sprintSortTime(sprint: SprintForMetrics): number {
  return new Date(sprint.endDate || sprint.createdAt || 0).getTime();
}

function pointsOf(task: TaskForMetrics): number {
  return Number(task.storyPoints) || 0;
}

/**
 * Freeze committed / completed / carry-over metrics from tasks still on the sprint.
 * Call this *before* moving incomplete tasks off the sprint on complete.
 */
export function buildSprintMetricsSnapshot(
  tasks: TaskForMetrics[],
  options?: { completedAt?: Date | string }
): {
  committedPoints: number;
  completedPoints: number;
  carryOverCount: number;
  carryOverPoints: number;
  completedAt: string;
} {
  const completedAt = new Date(options?.completedAt ?? Date.now()).toISOString();
  let committedPoints = 0;
  let completedPoints = 0;
  let carryOverCount = 0;
  let carryOverPoints = 0;

  for (const task of tasks) {
    const pts = pointsOf(task);
    committedPoints += pts;
    if (task.status === "done") {
      completedPoints += pts;
    } else {
      carryOverCount += 1;
      carryOverPoints += pts;
    }
  }

  return {
    committedPoints,
    completedPoints,
    carryOverCount,
    carryOverPoints,
    completedAt,
  };
}

/** Points completed in a sprint — prefers frozen snapshot when present. */
export function sprintCompletedPoints(
  sprint: SprintForMetrics,
  tasks: TaskForMetrics[]
): number {
  if (sprint.metrics?.completedPoints != null) {
    return sprint.metrics.completedPoints;
  }
  return tasks
    .filter((t) => t.sprintId === sprint.id && t.status === "done")
    .reduce((sum, t) => sum + pointsOf(t), 0);
}

/** Committed / scoped points — prefers snapshot; else sum of tasks still on sprint. */
export function sprintCommittedPoints(
  sprint: SprintForMetrics,
  tasks: TaskForMetrics[]
): number {
  if (sprint.metrics?.committedPoints != null) {
    return sprint.metrics.committedPoints;
  }
  return tasks
    .filter((t) => t.sprintId === sprint.id)
    .reduce((sum, t) => sum + pointsOf(t), 0);
}

export type VelocityResult = {
  /** Rounded average points completed per completed sprint; null if no sample. */
  velocity: number | null;
  sampleSize: number;
  window: number;
  perSprint: { sprintId: string; completedPoints: number; usedSnapshot: boolean }[];
  /** How completedPoints were sourced across the sample. */
  source: "snapshot" | "live" | "mixed";
  /** Sum of completed points across the velocity sample (not org-wide done). */
  sampleCompletedPoints: number;
};

/**
 * Average per-sprint completed points over the last N COMPLETED sprints.
 * Never divides org-wide lifetime done points by sprint count.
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
      sampleCompletedPoints: 0,
    };
  }

  let snapshotCount = 0;
  const perSprint = completed.map((s) => {
    const usedSnapshot = s.metrics?.completedPoints != null;
    if (usedSnapshot) snapshotCount++;
    return {
      sprintId: s.id,
      completedPoints: sprintCompletedPoints(s, tasks),
      usedSnapshot,
    };
  });

  const sampleCompletedPoints = perSprint.reduce((acc, p) => acc + p.completedPoints, 0);
  const velocity = Math.round(sampleCompletedPoints / perSprint.length);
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
    sampleCompletedPoints,
  };
}

/** Sum of story points committed to a sprint (live task membership). */
export function sumSprintPlannedPoints(tasks: TaskForMetrics[]): number {
  return tasks.reduce((sum, t) => sum + pointsOf(t), 0);
}

export type CapacityLoad = {
  plannedPoints: number;
  capacityPoints: number | null;
  /** True when capacity is set and planned exceeds it. */
  overCapacity: boolean;
  /** 0–100+ percent of capacity used; null if no capacity. */
  loadPercent: number | null;
};

/** Compare planned points against optional team capacity (AGILE-P1-005). */
export function computeCapacityLoad(
  plannedPoints: number,
  capacityPoints: number | null | undefined
): CapacityLoad {
  const planned = Math.max(0, Number(plannedPoints) || 0);
  const capacity = capacityPoints == null ? null : Number(capacityPoints);

  if (capacity == null || Number.isNaN(capacity) || capacity <= 0) {
    return {
      plannedPoints: planned,
      capacityPoints: null,
      overCapacity: false,
      loadPercent: null,
    };
  }

  return {
    plannedPoints: planned,
    capacityPoints: capacity,
    overCapacity: planned > capacity,
    loadPercent: Math.round((planned / capacity) * 100),
  };
}

export type SprintPredictabilityRow = {
  sprintId: string;
  committedPoints: number;
  completedPoints: number;
  /** completedPoints / committedPoints as 0–100; null if no commitment */
  predictabilityPercent: number | null;
  carryOverPoints: number;
  /** carryOverPoints / committedPoints as 0–100; null if no commitment */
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
  /** True when fewer than 2 completed sprints with usable committed points */
  empty: boolean;
};

/**
 * Predictability = completedPoints / committedPoints per completed sprint.
 * Carry-over rate = carryOverPoints / committedPoints (snapshot preferred).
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
    const committed = sprintCommittedPoints(s, tasks);
    const completedPts = sprintCompletedPoints(s, tasks);
    const carryOver =
      s.metrics?.carryOverPoints != null
        ? s.metrics.carryOverPoints
        : Math.max(0, committed - completedPts);
    const usedSnapshot = s.metrics?.committedPoints != null;
    return {
      sprintId: s.id,
      committedPoints: committed,
      completedPoints: completedPts,
      predictabilityPercent:
        committed > 0 ? Math.round((completedPts / committed) * 100) : null,
      carryOverPoints: carryOver,
      carryOverRatePercent:
        committed > 0 ? Math.round((carryOver / committed) * 100) : null,
      usedSnapshot,
    };
  });

  const withCommit = series.filter((r) => r.committedPoints > 0);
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
