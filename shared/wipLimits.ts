/** Kanban WIP limits (AGILE-P2-001). */

export type TaskStatusKey = "todo" | "in-progress" | "review" | "done";

export type WipLimits = Partial<Record<TaskStatusKey, number | null>>;

export const DEFAULT_WIP_LIMITS: WipLimits = {
  todo: null,
  "in-progress": null,
  review: null,
  done: null,
};

export function normalizeWipLimits(raw: unknown): WipLimits {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: WipLimits = { ...DEFAULT_WIP_LIMITS };
  for (const key of ["todo", "in-progress", "review", "done"] as TaskStatusKey[]) {
    const v = src[key];
    if (v == null || v === "") {
      out[key] = null;
      continue;
    }
    const n = Number(v);
    out[key] = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
  }
  return out;
}

/** Returns true when adding one more task would exceed the column WIP (if set). */
export function wouldExceedWip(
  limits: WipLimits | undefined,
  status: TaskStatusKey,
  currentCount: number
): boolean {
  const limit = limits?.[status];
  if (limit == null || limit <= 0) return false;
  return currentCount + 1 > limit;
}
