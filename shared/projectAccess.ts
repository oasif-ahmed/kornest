/** Project-scoped roles (AGILE-P3-001). */

export type ProjectMemberRole = "lead" | "contributor" | "viewer";

export const PROJECT_MEMBER_ROLES: ProjectMemberRole[] = ["lead", "contributor", "viewer"];

export type ProjectMemberRoleEntry = {
  userId: string;
  role: ProjectMemberRole;
};

const ROLE_RANK: Record<ProjectMemberRole, number> = {
  viewer: 1,
  contributor: 2,
  lead: 3,
};

export function normalizeProjectRole(role: unknown): ProjectMemberRole {
  if (role === "lead" || role === "contributor" || role === "viewer") return role;
  return "contributor";
}

export function roleMeetsMinimum(
  actual: ProjectMemberRole | null | undefined,
  minimum: ProjectMemberRole
): boolean {
  if (!actual) return false;
  return ROLE_RANK[actual] >= ROLE_RANK[minimum];
}

/** Resolve a user's project role from memberRoles / legacy members / ownerId. */
export function resolveProjectRole(input: {
  userId: string;
  ownerId?: string | null;
  members?: string[];
  memberRoles?: ProjectMemberRoleEntry[];
}): ProjectMemberRole | null {
  const uid = input.userId;
  if (!uid) return null;

  if (input.ownerId && input.ownerId === uid) return "lead";

  const fromRoles = (input.memberRoles || []).find((m) => m.userId === uid);
  if (fromRoles) return normalizeProjectRole(fromRoles.role);

  if ((input.members || []).includes(uid)) return "contributor";

  return null;
}

export type SprintVisibility = "org" | "members";

export function normalizeSprintVisibility(v: unknown): SprintVisibility {
  return v === "members" ? "members" : "org";
}
