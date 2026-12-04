import mongoose from "mongoose";
import { User } from "../models";

export function isLeaveAdmin(user: { role?: string }): boolean {
  return ["owner", "admin"].includes(user.role ?? "");
}

export async function getDirectReportIds(
  managerId: mongoose.Types.ObjectId,
  organizationId: mongoose.Types.ObjectId
): Promise<string[]> {
  const reports = await User.find({ organizationId, managerId }).select("_id").lean();
  return reports.map((u) => u._id.toString());
}

/** User IDs whose leave records the current user may view. */
export async function getVisibleUserIds(user: {
  _id: mongoose.Types.ObjectId;
  organizationId: mongoose.Types.ObjectId;
  role?: string;
}): Promise<string[] | "all"> {
  if (isLeaveAdmin(user)) return "all";
  const selfId = user._id.toString();
  const reportIds = await getDirectReportIds(user._id, user.organizationId);
  if (reportIds.length > 0) return [selfId, ...reportIds];
  return [selfId];
}

export async function buildLeaveRequestFilter(
  user: {
    _id: mongoose.Types.ObjectId;
    organizationId: mongoose.Types.ObjectId;
    role?: string;
  },
  options?: { userId?: string; scope?: "team" | "mine" | "all"; department?: string; status?: string }
): Promise<Record<string, unknown> | null> {
  const filter: Record<string, unknown> = { organizationId: user.organizationId };
  const visible = await getVisibleUserIds(user);
  const selfId = user._id.toString();

  if (options?.scope === "mine") {
    filter.userId = user._id;
  } else if (options?.scope === "team") {
    const reportIds = await getDirectReportIds(user._id, user.organizationId);
    if (reportIds.length === 0 && !isLeaveAdmin(user)) {
      filter.userId = user._id;
    } else if (isLeaveAdmin(user) && reportIds.length === 0) {
      // Admin with no reports: team scope = full org
    } else {
      filter.userId = {
        $in: [user._id, ...reportIds.map((id) => new mongoose.Types.ObjectId(id))],
      };
    }
  } else if (options?.userId && mongoose.Types.ObjectId.isValid(options.userId)) {
    const targetId = options.userId;
    if (visible !== "all" && !visible.includes(targetId)) {
      return null;
    }
    filter.userId = new mongoose.Types.ObjectId(targetId);
  } else if (visible !== "all") {
    filter.userId = { $in: visible.map((id) => new mongoose.Types.ObjectId(id)) };
  }

  if (options?.status && options.status !== "all") {
    filter.status = options.status;
  }

  if (options?.department?.trim()) {
    const deptUsers = await User.find({
      organizationId: user.organizationId,
      department: options.department.trim(),
    })
      .select("_id")
      .lean();
    const deptIds = deptUsers.map((u) => u._id);
    if (filter.userId) {
      // intersect with existing userId constraint
      const existing = filter.userId as any;
      if (existing.$in) {
        const allowed = new Set(existing.$in.map((id: mongoose.Types.ObjectId) => id.toString()));
        filter.userId = {
          $in: deptIds.filter((id) => allowed.has(id.toString())),
        };
      } else {
        const existingId = existing.toString();
        filter.userId = {
          $in: deptIds.filter((id) => id.toString() === existingId),
        };
      }
    } else {
      filter.userId = { $in: deptIds };
    }
  }

  return filter;
}

export async function isManagerWithReports(userId: mongoose.Types.ObjectId, organizationId: mongoose.Types.ObjectId) {
  const count = await User.countDocuments({ organizationId, managerId: userId });
  return count > 0;
}

export function userIdsToObjectIds(ids: string[]): mongoose.Types.ObjectId[] {
  return ids.map((id) => new mongoose.Types.ObjectId(id));
}
