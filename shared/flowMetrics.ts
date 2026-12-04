/** Flow metrics from task history (AGILE-P2-005). */

export type FlowHistoryEvent = {
  taskId: string;
  action: string;
  fromValue?: unknown;
  toValue?: unknown;
  createdAt?: string | Date;
};

export type FlowTaskMeta = {
  id: string;
  createdAt?: string | Date;
  status?: string;
};

export type FlowMetricsResult = {
  sampleSize: number;
  medianCycleDays: number | null;
  medianLeadDays: number | null;
  avgCycleDays: number | null;
  avgLeadDays: number | null;
};

function toTime(v?: string | Date | null): number | null {
  if (!v) return null;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? null : t;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const m =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(m * 10) / 10;
}

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Cycle: first transition into in-progress → first transition into done.
 * Lead: createdAt → first transition into done (or created if no history).
 */
export function computeFlowMetrics(
  tasks: FlowTaskMeta[],
  history: FlowHistoryEvent[]
): FlowMetricsResult {
  const byTask = new Map<string, FlowHistoryEvent[]>();
  for (const h of history) {
    if (h.action !== "STATUS_CHANGE") continue;
    const list = byTask.get(h.taskId) || [];
    list.push(h);
    byTask.set(h.taskId, list);
  }

  const cycleDays: number[] = [];
  const leadDays: number[] = [];

  for (const task of tasks) {
    if (task.status !== "done") continue;
    const events = (byTask.get(task.id) || []).sort(
      (a, b) => (toTime(a.createdAt) || 0) - (toTime(b.createdAt) || 0)
    );

    let inProgressAt: number | null = null;
    let doneAt: number | null = null;
    for (const e of events) {
      const to = String(e.toValue ?? "");
      const t = toTime(e.createdAt);
      if (t == null) continue;
      if (to === "in-progress" && inProgressAt == null) inProgressAt = t;
      if (to === "done" && doneAt == null) doneAt = t;
    }

    const created = toTime(task.createdAt);
    if (doneAt == null && created != null) doneAt = created;
    if (doneAt == null) continue;

    if (inProgressAt != null && doneAt >= inProgressAt) {
      cycleDays.push((doneAt - inProgressAt) / DAY);
    }
    if (created != null && doneAt >= created) {
      leadDays.push((doneAt - created) / DAY);
    }
  }

  return {
    sampleSize: Math.max(cycleDays.length, leadDays.length),
    medianCycleDays: median(cycleDays),
    medianLeadDays: median(leadDays),
    avgCycleDays: avg(cycleDays),
    avgLeadDays: avg(leadDays),
  };
}
