/** Org task labels (AGILE-P1-009). */

export const DEFAULT_LABEL_COLORS = [
  "#64748b",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
] as const;

export function normalizeLabelName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function taskHasAnyLabel(
  taskLabels: string[] | undefined | null,
  selectedLabelIds: string[]
): boolean {
  if (selectedLabelIds.length === 0) return true;
  if (!taskLabels?.length) return false;
  const set = new Set(taskLabels.map(String));
  return selectedLabelIds.some((id) => set.has(id));
}
