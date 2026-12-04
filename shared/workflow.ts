/** Org workflow status labels / visibility (AGILE-P3-002 — label overrides, fixed keys). */

import type { TaskStatus } from "./tasks";

export type WorkflowStatusConfig = {
  key: TaskStatus;
  label: string;
  /** When false, column is hidden on board (still valid in API). */
  visible: boolean;
};

export const DEFAULT_WORKFLOW_STATUSES: WorkflowStatusConfig[] = [
  { key: "todo", label: "To Do", visible: true },
  { key: "in-progress", label: "In Progress", visible: true },
  { key: "review", label: "Review", visible: true },
  { key: "done", label: "Done", visible: true },
];

export function normalizeWorkflowStatuses(raw: unknown): WorkflowStatusConfig[] {
  const byKey = new Map<string, Partial<WorkflowStatusConfig>>();
  if (Array.isArray(raw)) {
    for (const row of raw) {
      if (row && typeof row === "object" && typeof (row as any).key === "string") {
        byKey.set((row as any).key, row as any);
      }
    }
  }
  return DEFAULT_WORKFLOW_STATUSES.map((def) => {
    const o = byKey.get(def.key);
    return {
      key: def.key,
      label:
        typeof o?.label === "string" && o.label.trim()
          ? o.label.trim().slice(0, 40)
          : def.label,
      visible: o?.visible === false ? false : true,
    };
  });
}

export function visibleWorkflowStatuses(
  statuses: WorkflowStatusConfig[] = DEFAULT_WORKFLOW_STATUSES
): WorkflowStatusConfig[] {
  return statuses.filter((s) => s.visible !== false);
}
