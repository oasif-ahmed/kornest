import mongoose from "mongoose";
import { Team } from "../models";

/**
 * Team IDs where the user appears in `Team.members`.
 */
export async function getUserTeamIds(
  userId: string,
  organizationId: string
): Promise<mongoose.Types.ObjectId[]> {
  if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(organizationId)) {
    return [];
  }
  const teams = await Team.find({
    organizationId,
    members: new mongoose.Types.ObjectId(userId),
  })
    .select("_id")
    .lean();
  return teams.map((t: any) => t._id as mongoose.Types.ObjectId);
}

export function isNoticeAdmin(role: string | undefined): boolean {
  return role === "owner" || role === "admin";
}

/**
 * Mongo filter so non-admins only see notices targeted at them
 * (org-wide, full_time stub, their teams, or notices they authored).
 *
 * Admins/owners see the full org inventory for moderation.
 */
export function buildAudienceVisibilityFilter(options: {
  userId: string;
  teamIds: mongoose.Types.ObjectId[];
  userRole: string;
  scope?: string;
}): Record<string, unknown> | null {
  const { userId, teamIds, userRole, scope } = options;

  if (isNoticeAdmin(userRole) || scope === "admin") {
    return null;
  }

  const userOid = new mongoose.Types.ObjectId(userId);
  const or: Record<string, unknown>[] = [
    { audience: { $in: ["all_staff", "full_time"] } },
    { authorId: userOid },
  ];

  if (teamIds.length > 0) {
    or.push({ audience: "team", audienceTeamIds: { $in: teamIds } });
  }

  return { $or: or };
}

/**
 * Merge optional sidebar audience refinements onto the visibility filter.
 */
export function applyAudienceQueryParams(
  query: Record<string, unknown>,
  options: {
    audience?: string;
    teamId?: string;
  }
): void {
  const { audience, teamId } = options;
  if (audience === "common") {
    query.audience = { $in: ["all_staff", "full_time"] };
  } else if (teamId && mongoose.Types.ObjectId.isValid(teamId)) {
    query.audience = "team";
    query.audienceTeamIds = new mongoose.Types.ObjectId(teamId);
  }
}
