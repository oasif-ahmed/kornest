/** Task assignee identity helpers — store user ObjectIds only. */

const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export function isUserObjectId(value: string | null | undefined): boolean {
  return typeof value === "string" && OBJECT_ID_RE.test(value);
}

/** Dedupe and keep only 24-char hex user ids. */
export function filterUserObjectIds(assignees: string[] | null | undefined): string[] {
  if (!assignees?.length) return [];
  return [...new Set(assignees.filter(isUserObjectId))];
}

export type AssigneeMember = {
  id: string;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

/**
 * Map legacy assignee strings (id / email / "First Last") onto member ids.
 * Prefer exact id; fall back to email then display name for migration UX.
 */
export function resolveAssigneeIds(
  assignees: string[] | null | undefined,
  members: AssigneeMember[] | null | undefined
): string[] {
  if (!assignees?.length) return [];
  if (!members?.length) return filterUserObjectIds(assignees);

  const byId = new Map(members.map((m) => [m.id, m.id]));
  const byEmail = new Map(
    members
      .filter((m) => m.email)
      .map((m) => [m.email!.trim().toLowerCase(), m.id])
  );
  const byName = new Map(
    members.map((m) => {
      const name = `${m.firstName ?? ""} ${m.lastName ?? ""}`.trim().toLowerCase();
      return [name, m.id] as const;
    }).filter(([name]) => name.length > 0)
  );

  const resolved: string[] = [];
  for (const raw of assignees) {
    if (!raw) continue;
    const trimmed = raw.trim();
    const id =
      byId.get(trimmed) ||
      byEmail.get(trimmed.toLowerCase()) ||
      byName.get(trimmed.toLowerCase()) ||
      (isUserObjectId(trimmed) ? trimmed : null);
    if (id && !resolved.includes(id)) resolved.push(id);
  }
  return resolved;
}

export function resolveAssigneeMembers<T extends AssigneeMember>(
  assignees: string[] | null | undefined,
  members: T[] | null | undefined
): T[] {
  if (!assignees?.length || !members?.length) return [];
  const ids = new Set(resolveAssigneeIds(assignees, members));
  return members.filter((m) => ids.has(m.id));
}

export function isAssignedToUser(
  assignees: string[] | null | undefined,
  userId: string | null | undefined
): boolean {
  if (!userId || !assignees?.length) return false;
  return assignees.includes(userId);
}
