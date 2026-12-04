import mongoose from "mongoose";
import { Project } from "../models/Project";
import {
  normalizeProjectRole,
  normalizeSprintVisibility,
  resolveProjectRole,
  roleMeetsMinimum,
  type ProjectMemberRole,
  type ProjectMemberRoleEntry,
  type SprintVisibility,
} from "../../shared/projectAccess";
import { isOrgAdminRole } from "./orgAdminAuth";

export function formatMemberRoles(project: any): ProjectMemberRoleEntry[] {
  const roles: ProjectMemberRoleEntry[] = Array.isArray(project.memberRoles)
    ? project.memberRoles.map((r: any) => ({
        userId: r.userId?.toString?.() || String(r.userId),
        role: normalizeProjectRole(r.role),
      }))
    : [];

  const members = (project.members || []).map((m: any) => m?.toString?.() || String(m));
  const ownerId = project.ownerId?.toString?.() || project.ownerId || null;

  const byUser = new Map<string, ProjectMemberRole>();
  for (const m of members) {
    byUser.set(m, "contributor");
  }
  for (const r of roles) {
    byUser.set(r.userId, r.role);
  }
  if (ownerId) byUser.set(ownerId, "lead");

  return [...byUser.entries()].map(([userId, role]) => ({ userId, role }));
}

export function getProjectSprintVisibility(project: any): SprintVisibility {
  return normalizeSprintVisibility(project?.settings?.sprintVisibility);
}

/** Org admins/owners bypass project membership. */
export async function userCanAccessProject(opts: {
  userId: string;
  userRole?: string;
  project: any;
  minRole?: ProjectMemberRole;
}): Promise<boolean> {
  if (isOrgAdminRole(opts.userRole)) return true;
  const roles = formatMemberRoles(opts.project);
  const actual = resolveProjectRole({
    userId: opts.userId,
    ownerId: opts.project.ownerId?.toString?.() || opts.project.ownerId,
    members: (opts.project.members || []).map((m: any) => m?.toString?.() || String(m)),
    memberRoles: roles,
  });
  return roleMeetsMinimum(actual, opts.minRole || "viewer");
}

export async function loadOrgProject(
  projectId: string | null | undefined,
  organizationId: string | mongoose.Types.ObjectId
): Promise<any | null> {
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) return null;
  return (Project as any)
    .findOne({ _id: projectId, organizationId })
    .lean();
}

/**
 * When sprintVisibility is "members", hide projects the user is not on.
 * Returns null = no filter (org-wide visibility).
 */
export async function projectIdsVisibleToUser(opts: {
  organizationId: string | mongoose.Types.ObjectId;
  userId: string;
  userRole?: string;
}): Promise<string[] | null> {
  if (isOrgAdminRole(opts.userRole)) return null;

  const projects = await (Project as any)
    .find({ organizationId: opts.organizationId })
    .select("_id ownerId members memberRoles settings")
    .lean();

  const restricted = projects.filter(
    (p: any) => getProjectSprintVisibility(p) === "members"
  );
  if (restricted.length === 0) return null;

  const visibleRestricted = new Set<string>();
  for (const p of restricted) {
    const ok = await userCanAccessProject({
      userId: opts.userId,
      userRole: opts.userRole,
      project: p,
      minRole: "viewer",
    });
    if (ok) visibleRestricted.add(p._id.toString());
  }

  // Caller should include: org-wide + unrestricted projects + visibleRestricted
  return [...visibleRestricted];
}

export function sprintVisibleUnderProjectFilter(
  sprint: { projectId?: string | null; projectIds?: string[] | null },
  opts: {
    /** When non-null, projects with members-only visibility that user can see */
    allowedRestrictedProjectIds: string[] | null;
    /** All project ids that have members-only visibility */
    restrictedProjectIds: Set<string>;
  }
): boolean {
  if (opts.allowedRestrictedProjectIds === null) return true;

  const ids = [
    ...(sprint.projectIds || []).filter(Boolean),
    ...(sprint.projectId ? [sprint.projectId] : []),
  ].map(String);

  if (ids.length === 0) return true; // org-wide

  // If any linked project is members-only and user lacks access, hide
  for (const id of ids) {
    if (opts.restrictedProjectIds.has(id) && !opts.allowedRestrictedProjectIds.includes(id)) {
      return false;
    }
  }
  return true;
}
