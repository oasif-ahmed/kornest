/** Sprint ↔ project scoping helpers (AGILE-P1-004 / P3-005). */

export type SprintProjectRef = {
  projectId?: string | null;
  projectIds?: string[] | null;
};

/** Normalized list of project ids linked to a sprint (legacy projectId + projectIds). */
export function sprintProjectIds(sprint: SprintProjectRef): string[] {
  const ids = new Set<string>();
  for (const id of sprint.projectIds || []) {
    if (id) ids.add(String(id));
  }
  if (sprint.projectId) ids.add(String(sprint.projectId));
  return [...ids];
}

/**
 * When `projectFilterId` is set, include org-wide sprints (no projects)
 * and sprints linked to that project. Exclude other projects' sprints.
 */
export function sprintMatchesProjectFilter(
  sprint: SprintProjectRef,
  projectFilterId: string | null | undefined
): boolean {
  if (!projectFilterId) return true;
  const ids = sprintProjectIds(sprint);
  if (ids.length === 0) return true;
  return ids.includes(projectFilterId);
}
