/** Sprint burndown series — event replay with reopen / points / scope (AGILE-P1-006). */

export type BurndownHistoryEvent = {
  taskId: string;
  action: string;
  fromValue?: unknown;
  toValue?: unknown;
  timestamp: Date | string;
};

export type BurndownTaskSeed = {
  id: string;
  storyPoints?: number | null;
  status: string;
  sprintId?: string | null;
};

export type BurndownDay = {
  date: string; // ISO date (UTC noon-normalized day key YYYY-MM-DD)
  remainingPoints: number | null;
  idealPoints: number;
};

export type BurndownResult = {
  days: BurndownDay[];
  initialPoints: number;
  /** Remaining as of last plotted actual day. */
  currentRemaining: number | null;
  limitations: string[];
  caption: string;
};

type TaskState = {
  points: number;
  status: string;
  onSprint: boolean;
};

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function parseTs(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function sameId(a: unknown, b: string): boolean {
  return a != null && String(a) === b;
}

function remainingOf(state: Map<string, TaskState>): number {
  let sum = 0;
  for (const t of state.values()) {
    if (t.onSprint && t.status !== "done") sum += t.points;
  }
  return Math.max(0, sum);
}

function applyForward(state: Map<string, TaskState>, event: BurndownHistoryEvent, sprintId: string) {
  const id = String(event.taskId);
  const cur = state.get(id) || { points: 0, status: "todo", onSprint: false };

  switch (event.action) {
    case "STATUS_CHANGE": {
      cur.status = String(event.toValue ?? cur.status);
      break;
    }
    case "POINTS_CHANGE": {
      const next = Number(event.toValue);
      cur.points = Number.isFinite(next) ? next : cur.points;
      break;
    }
    case "SPRINT_CHANGE": {
      const to = event.toValue == null || event.toValue === "" ? null : String(event.toValue);
      cur.onSprint = to === sprintId;
      break;
    }
    case "CREATED": {
      const payload = event.toValue as { sprintId?: string; storyPoints?: number; status?: string } | null;
      if (payload && typeof payload === "object") {
        if (payload.storyPoints != null) cur.points = Number(payload.storyPoints) || 0;
        if (payload.status) cur.status = String(payload.status);
        if (payload.sprintId != null) cur.onSprint = String(payload.sprintId) === sprintId;
      }
      break;
    }
    default:
      break;
  }

  state.set(id, cur);
}

function applyUndo(state: Map<string, TaskState>, event: BurndownHistoryEvent, sprintId: string) {
  const id = String(event.taskId);
  const cur = state.get(id) || { points: 0, status: "todo", onSprint: false };

  switch (event.action) {
    case "STATUS_CHANGE": {
      cur.status = String(event.fromValue ?? cur.status);
      break;
    }
    case "POINTS_CHANGE": {
      const prev = Number(event.fromValue);
      cur.points = Number.isFinite(prev) ? prev : cur.points;
      break;
    }
    case "SPRINT_CHANGE": {
      const from = event.fromValue == null || event.fromValue === "" ? null : String(event.fromValue);
      cur.onSprint = from === sprintId;
      break;
    }
    case "CREATED": {
      cur.onSprint = false;
      break;
    }
    default:
      break;
  }

  state.set(id, cur);
}

function buildDayRange(startDate: Date, endDate: Date): Date[] {
  const days: Date[] = [];
  let curr = startOfUtcDay(startDate);
  const end = startOfUtcDay(endDate);
  if (Number.isNaN(curr.getTime()) || Number.isNaN(end.getTime()) || curr > end) return days;

  while (curr <= end) {
    days.push(new Date(curr));
    curr = new Date(curr.getTime() + 24 * 60 * 60 * 1000);
  }
  return days;
}

/**
 * Build ideal + actual remaining series for a sprint.
 * Reconstructs start state by undoing history from current seeds, then replays forward.
 */
export function computeBurndownSeries(options: {
  sprintId: string;
  startDate: Date | string;
  endDate: Date | string;
  now?: Date | string;
  /** When set (completed sprint), stop plotting actual after this instant. */
  freezeAt?: Date | string | null;
  /** Preferred ideal baseline (sprint metrics snapshot). */
  committedBaseline?: number | null;
  tasks: BurndownTaskSeed[];
  history: BurndownHistoryEvent[];
}): BurndownResult {
  const sprintId = options.sprintId;
  const startDate = parseTs(options.startDate);
  const endDate = parseTs(options.endDate);
  const now = parseTs(options.now ?? new Date());
  const freezeAt = options.freezeAt ? parseTs(options.freezeAt) : null;

  const limitations: string[] = [
    "Ideal line uses committed baseline at chart build (snapshot when sprint completed; otherwise current sprint scope).",
    "Tasks with no history are assumed present from sprint start with their current points/status.",
    "Scope added/removed mid-sprint is reflected when SPRINT_CHANGE history exists.",
  ];

  const dayDates = buildDayRange(startDate, endDate);
  if (dayDates.length === 0) {
    return {
      days: [],
      initialPoints: 0,
      currentRemaining: null,
      limitations,
      caption: "Set sprint start and end dates to see burndown.",
    };
  }

  const history = [...options.history]
    .map((h) => ({ ...h, taskId: String(h.taskId), timestamp: parseTs(h.timestamp) }))
    .filter((h) => !Number.isNaN(h.timestamp.getTime()))
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  // Seed from known tasks (still on sprint and any referenced by history).
  const state = new Map<string, TaskState>();
  for (const t of options.tasks) {
    state.set(String(t.id), {
      points: Number(t.storyPoints) || 0,
      status: t.status || "todo",
      onSprint: sameId(t.sprintId, sprintId),
    });
  }
  for (const h of history) {
    if (!state.has(h.taskId)) {
      state.set(h.taskId, { points: 0, status: "todo", onSprint: false });
    }
  }

  const startMs = startOfUtcDay(startDate).getTime();

  // Undo events at/after sprint start → reconstruct start-of-sprint state
  const forwardEvents = history.filter((h) => h.timestamp.getTime() >= startMs);
  for (let i = forwardEvents.length - 1; i >= 0; i--) {
    applyUndo(state, forwardEvents[i], sprintId);
  }

  const reconstructedStartRemaining = remainingOf(state);
  const initialPoints =
    options.committedBaseline != null && Number.isFinite(Number(options.committedBaseline))
      ? Math.max(0, Number(options.committedBaseline))
      : reconstructedStartRemaining;

  if (options.committedBaseline != null) {
    limitations.push("Ideal baseline uses the sprint completion snapshot (committed points).");
  }

  const totalSteps = Math.max(dayDates.length - 1, 1);
  const eventsByDay = new Map<string, BurndownHistoryEvent[]>();
  for (const ev of forwardEvents) {
    const key = dayKey(ev.timestamp);
    const list = eventsByDay.get(key) || [];
    list.push(ev);
    eventsByDay.set(key, list);
  }

  const lastActualCutoff = freezeAt && freezeAt < now ? freezeAt : now;
  let currentRemaining: number | null = null;

  const days: BurndownDay[] = dayDates.map((d, index) => {
    const key = dayKey(d);
    const dayStart = startOfUtcDay(d);

    const idealPoints = Math.max(0, initialPoints - (initialPoints / totalSteps) * index);

    for (const ev of eventsByDay.get(key) || []) {
      const ts = parseTs(ev.timestamp);
      if (ts <= lastActualCutoff) applyForward(state, ev, sprintId);
    }

    let remainingPoints: number | null = remainingOf(state);
    if (dayStart.getTime() > lastActualCutoff.getTime()) {
      remainingPoints = null;
    } else {
      currentRemaining = remainingPoints;
    }

    return {
      date: d.toISOString(),
      remainingPoints,
      idealPoints: Math.round(idealPoints * 100) / 100,
    };
  });

  const caption =
    freezeAt != null
      ? "Actual remaining is frozen at sprint completion. Ideal uses committed snapshot."
      : "Actual remaining includes reopen and point edits from task history. Ideal declines from committed scope to zero.";

  return {
    days,
    initialPoints,
    currentRemaining,
    limitations,
    caption,
  };
}
