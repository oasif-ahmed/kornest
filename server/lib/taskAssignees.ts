import mongoose from "mongoose";
import { filterUserObjectIds, isUserObjectId } from "../../shared/assignees";
import { User } from "../models";

/**
 * Ensure every assignee is a user ObjectId belonging to the organization.
 * Rejects emails, display names, and cross-org ids.
 */
export async function validateOrgAssigneeIds(
  assignees: string[] | undefined,
  organizationId: string | mongoose.Types.ObjectId | undefined
): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  if (assignees === undefined) return { ok: true, ids: [] };

  const unique = [...new Set(assignees.filter(Boolean))];
  if (unique.length === 0) return { ok: true, ids: [] };

  const invalidFormat = unique.filter((id) => !isUserObjectId(id));
  if (invalidFormat.length > 0) {
    return {
      ok: false,
      error: "Assignees must be user ids only (not email or display name)",
    };
  }

  if (!organizationId) {
    return { ok: false, error: "Organization required to assign users" };
  }

  const objectIds = unique.map((id) => new mongoose.Types.ObjectId(id));
  const users = await (User as any)
    .find({ _id: { $in: objectIds }, organizationId })
    .select("_id")
    .lean();

  if (users.length !== objectIds.length) {
    return { ok: false, error: "All assignees must belong to your organization" };
  }

  return { ok: true, ids: filterUserObjectIds(unique) };
}
