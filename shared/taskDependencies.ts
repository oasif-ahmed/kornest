/** Task blocked-by / dependency helpers (AGILE-P1-008). */

export function isEffectivelyBlocked(task: {
  isBlocked?: boolean | null;
  blockedBy?: string[] | null;
}): boolean {
  if (task.isBlocked) return true;
  return (task.blockedBy?.length ?? 0) > 0;
}

/**
 * Detect whether linking `taskId` → blockedBy `blockerIds` would create a cycle.
 * `getBlockedBy` returns blocker ids for a task (may be sync or async).
 */
export async function wouldCreateDependencyCycle(
  taskId: string,
  blockerIds: string[],
  getBlockedBy: (id: string) => string[] | Promise<string[]>
): Promise<boolean> {
  const unique = [...new Set(blockerIds.filter(Boolean))];
  if (unique.some((id) => id === taskId)) return true;

  const visited = new Set<string>();
  const stack = [...unique];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const next = await getBlockedBy(current);
    for (const id of next) {
      if (!visited.has(id)) stack.push(id);
    }
  }

  return false;
}
