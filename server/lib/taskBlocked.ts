import mongoose from "mongoose";
import { Task } from "../models";
import { isUserObjectId } from "../../shared/assignees";
import { wouldCreateDependencyCycle } from "../../shared/taskDependencies";

export async function validateBlockedByIds(
  blockedBy: string[] | undefined,
  taskId: string | undefined,
  organizationId: string | mongoose.Types.ObjectId | undefined
): Promise<{ ok: true; ids: string[]; isBlocked: boolean } | { ok: false; error: string }> {
  if (blockedBy === undefined) {
    return { ok: true, ids: [], isBlocked: false };
  }

  const unique = [...new Set(blockedBy.filter(Boolean))];
  if (unique.length === 0) return { ok: true, ids: [], isBlocked: false };

  const invalid = unique.filter((id) => !isUserObjectId(id));
  if (invalid.length > 0) {
    return { ok: false, error: "blockedBy must be task ids" };
  }

  if (taskId && unique.includes(taskId)) {
    return { ok: false, error: "A task cannot block itself" };
  }

  if (!organizationId) {
    return { ok: false, error: "Organization required to set blockers" };
  }

  const objectIds = unique.map((id) => new mongoose.Types.ObjectId(id));
  const found = await (Task as any)
    .find({ _id: { $in: objectIds }, organizationId })
    .select("_id blockedBy")
    .lean();

  if (found.length !== objectIds.length) {
    return { ok: false, error: "All blockers must be tasks in your organization" };
  }

  if (taskId) {
    const byId = new Map<string, string[]>(
      found.map((t: any) => [
        t._id.toString(),
        (t.blockedBy || []).map((b: any) => b.toString()),
      ])
    );

    // Also load transitive blockers not in the immediate set as we walk
    const getBlockedBy = async (id: string): Promise<string[]> => {
      if (byId.has(id)) return byId.get(id)!;
      const doc = await (Task as any)
        .findOne({ _id: id, organizationId })
        .select("blockedBy")
        .lean();
      const ids = (doc?.blockedBy || []).map((b: any) => b.toString());
      byId.set(id, ids);
      return ids;
    };

    const cyclic = await wouldCreateDependencyCycle(taskId, unique, getBlockedBy);
    if (cyclic) {
      return { ok: false, error: "That dependency would create a cycle" };
    }
  }

  return { ok: true, ids: unique, isBlocked: unique.length > 0 };
}
