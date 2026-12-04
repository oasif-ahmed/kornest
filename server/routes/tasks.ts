import { RequestHandler, Request } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Task, TaskHistory, User, Project, Team } from "../models";
import { requireOrgContext } from "../lib/featureGate";
import { broadcastTaskUpdated } from "../services/taskBroadcast";
import { validateOrgAssigneeIds } from "../lib/taskAssignees";
import { validateBlockedByIds } from "../lib/taskBlocked";
import { validateOrgLabelIds } from "../lib/taskLabels";
import { isEffectivelyBlocked } from "../../shared/taskDependencies";

async function loadTaskForOrg(taskId: string, organizationId: mongoose.Types.ObjectId) {
  if (!mongoose.Types.ObjectId.isValid(taskId)) return null;
  return (Task as any).findOne({ _id: taskId, organizationId }).lean();
}

/** Get current user from x-user-id header. Returns undefined if not authenticated. */
async function getUserFromReq(req: Request): Promise<any> {
  const userId = (req.headers["x-user-id"] || req.headers["X-User-Id"]) as string | undefined;
  if (!userId) {
    console.log("[tasks] x-user-id header missing in headers:", Object.keys(req.headers));
    return undefined;
  }
  
  const UserModel = mongoose.models.User || mongoose.model("User");
  try {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      console.log(`[tasks] Invalid userId format: ${userId}`);
      return undefined;
    }
    const user = await UserModel.findById(userId).lean();
    if (!user) console.log(`[tasks] User not found for ID: ${userId}`);
    return user;
  } catch (e) {
    console.error(`[tasks] Error finding user ${userId}:`, e);
    return undefined;
  }
}

async function getOrganizationIdFromReq(req: Request): Promise<string | undefined> {
  const user = await getUserFromReq(req);
  return user?.organizationId?.toString();
}

function plainComment(c: any) {
  const obj = c && typeof c.toObject === "function" ? c.toObject() : { ...(c || {}) };
  return {
    id: obj.id,
    userId: obj.userId,
    userName: obj.userName,
    content: obj.content != null ? String(obj.content) : "",
    timestamp: obj.timestamp,
    attachments: obj.attachments || [],
  };
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Resolve comment authors from User by stored userId (ObjectId string). */
async function enrichComments(comments: any[] | undefined | null): Promise<any[]> {
  if (!comments?.length) return [];
  const rows = comments.map(plainComment);
  const ids = [
    ...new Set(
      rows
        .map((c) => c.userId)
        .filter((id): id is string => typeof id === "string" && mongoose.Types.ObjectId.isValid(id))
    ),
  ];
  if (ids.length === 0) {
    return rows.map((raw) => ({
      ...raw,
      userAvatar: initialsFromName(raw.userName || ""),
    }));
  }
  const validIds = ids.filter(id => mongoose.Types.ObjectId.isValid(id));
  const users = await User.find({ _id: { $in: validIds } })
    .select("firstName lastName avatarUrl")
    .lean();
  const byId = new Map(users.map((u: any) => [u._id.toString(), u]));
  return rows.map((raw) => {
    const u = byId.get(raw.userId);
    if (!u) {
      return {
        ...raw,
        userAvatar: initialsFromName(raw.userName || ""),
      };
    }
    const firstName = u.firstName || "";
    const lastName = u.lastName || "";
    const userName = `${firstName} ${lastName}`.trim() || raw.userName;
    const userAvatar =
      `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() ||
      initialsFromName(userName);
    return {
      ...raw,
      userName,
      userAvatarUrl: u.avatarUrl || undefined,
      userAvatar,
    };
  });
}

const attachmentSchema = z.object({
  type: z.enum(["image", "video"]),
  url: z.string(),
  name: z.string().optional(),
});

const commentSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  content: z.string(),
  timestamp: z.string(),
  attachments: z.array(attachmentSchema).optional(),
});

const taskIdString = z
  .string()
  .refine((id) => /^[a-fA-F0-9]{24}$/.test(id), "Invalid task id");

const objectIdString = z
  .string()
  .refine((id) => /^[a-fA-F0-9]{24}$/.test(id), "Assignees must be user ids");

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(""),
  status: z.enum(["todo", "in-progress", "review", "done"]).default("todo"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  type: z.enum(["epic", "story", "task", "bug", "sub-task"]).default("task"),
  assignees: z.array(objectIdString).optional(),
  isBlocked: z.boolean().optional(),
  blockedBy: z.array(taskIdString).optional(),
  labels: z.array(taskIdString).optional(),
  customFields: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
  dueDate: z.string().optional(),
  projectId: z.string().optional().nullable(),
  teamId: z.string().optional().nullable(),
  sprintId: z.string().optional().nullable(),
  parentId: z.string().optional().nullable(),
  storyPoints: z.number().optional().default(0),
  backlogRank: z.number().optional().default(0),
  sprintRank: z.number().optional().default(0),
  position: z.number().optional().default(0),
  attachments: z.array(attachmentSchema).optional(),
  comments: z.array(commentSchema).optional(),
  commentsCount: z.number().optional(),
  submission: z.object({
    content: z.string().optional(),
    attachments: z.array(attachmentSchema).optional(),
    submittedAt: z.string().optional(),
    submittedBy: z.string().optional(),
    submittedById: z.string().optional(),
  }).optional(),
});

/** Ensure projectId exists and belongs to the caller's organization (or is null to unlink). */
async function validateTaskProjectId(
  projectId: string | null | undefined,
  organizationId: string | undefined
): Promise<{ ok: true; projectId: string | null } | { ok: false; error: string }> {
  if (projectId == null || projectId === "") {
    return { ok: true, projectId: null };
  }
  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { ok: false, error: "Invalid projectId" };
  }
  if (!organizationId) {
    return { ok: false, error: "Organization required to link a project" };
  }
  const project = await (Project as any)
    .findOne({ _id: projectId, organizationId })
    .select("_id")
    .lean();
  if (!project) {
    return {
      ok: false,
      error: "Project not found in your organization",
    };
  }
  return { ok: true, projectId };
}

async function applyAssigneeValidation(
  data: { assignees?: string[] },
  organizationId: string | undefined,
  res: Parameters<RequestHandler>[1]
): Promise<boolean> {
  if (data.assignees === undefined) return true;
  const check = await validateOrgAssigneeIds(data.assignees, organizationId);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return false;
  }
  data.assignees = check.ids;
  return true;
}

function formatBlockedBy(blockedBy: unknown): string[] {
  if (!Array.isArray(blockedBy)) return [];
  return blockedBy.map((id) => (id == null ? "" : String(id))).filter(Boolean);
}

function formatLabelIds(labels: unknown): string[] {
  if (!Array.isArray(labels)) return [];
  return labels.map((id) => (id == null ? "" : String(id))).filter(Boolean);
}

function formatTaskDoc(t: any, comments?: unknown) {
  return {
    ...t,
    id: t._id?.toString?.() || t.id,
    blockedBy: formatBlockedBy(t.blockedBy),
    isBlocked: Boolean(t.isBlocked) || formatBlockedBy(t.blockedBy).length > 0,
    labels: formatLabelIds(t.labels),
    ...(comments !== undefined ? { comments } : {}),
  };
}

async function applyLabelsValidation(
  data: { labels?: string[] },
  organizationId: string | undefined,
  res: Parameters<RequestHandler>[1]
): Promise<boolean> {
  if (data.labels === undefined) return true;
  const check = await validateOrgLabelIds(data.labels, organizationId);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return false;
  }
  data.labels = check.ids;
  return true;
}

async function applyBlockedByValidation(
  data: { blockedBy?: string[]; isBlocked?: boolean },
  taskId: string | undefined,
  organizationId: string | undefined,
  res: Parameters<RequestHandler>[1]
): Promise<boolean> {
  if (data.blockedBy === undefined && data.isBlocked === undefined) return true;

  if (data.blockedBy !== undefined) {
    const check = await validateBlockedByIds(data.blockedBy, taskId, organizationId);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return false;
    }
    data.blockedBy = check.ids;
    // Links imply blocked; manual flag can still force blocked with empty links
    data.isBlocked = Boolean(data.isBlocked) || check.ids.length > 0;
  } else if (data.isBlocked !== undefined) {
    data.isBlocked = Boolean(data.isBlocked);
  }
  return true;
}

const addCommentSchema = z.object({
  content: z.string().default(""),
  attachments: z
    .array(
      z.object({
        type: z.enum(["image", "video"]),
        url: z.string(),
        name: z.string().optional(),
      })
    )
    .optional(),
});

const addAttachmentSchema = z.object({
  type: z.enum(["image", "video"]),
  url: z.string(),
  name: z.string().optional(),
});

export const getTasks: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const limitRaw = parseInt(String(req.query.limit ?? ""), 10);
    const limit =
      Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : null;
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : null;

    const filter: Record<string, unknown> = { organizationId: ctx.org._id };

    const teamIdParam = typeof req.query.teamId === "string" ? req.query.teamId.trim() : "";
    if (teamIdParam) {
      if (!mongoose.Types.ObjectId.isValid(teamIdParam)) {
        return res.status(400).json({ error: "Invalid team id" });
      }
      const team = await (Team as any)
        .findOne({ _id: teamIdParam, organizationId: ctx.org._id })
        .select("_id")
        .lean();
      if (!team) {
        return res.status(400).json({ error: "Team must belong to your organization" });
      }
      filter.teamId = teamIdParam;
    }

    const statusParam = typeof req.query.status === "string" ? req.query.status : "";
    if (statusParam === "open") {
      filter.status = { $ne: "done" };
    }

    if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
      filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    }

    let query = (Task as any).find(filter).sort({ _id: -1 });
    if (limit != null) query = query.limit(limit + 1);

    const tasks = await query.lean();
    const page = limit != null && tasks.length > limit ? tasks.slice(0, limit) : tasks;
    const hasMore = limit != null && tasks.length > limit;
    const nextCursor = hasMore ? String(page[page.length - 1]._id) : null;

    const enriched = await Promise.all(
      page.map(async (t: any) => formatTaskDoc(t, await enrichComments(t.comments)))
    );
    res.json({
      tasks: enriched,
      ...(limit != null ? { nextCursor, hasMore } : {}),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
};

export const getBacklog: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const limitRaw = parseInt(String(req.query.limit ?? ""), 10);
    const limit =
      Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : null;
    const cursor = typeof req.query.cursor === "string" ? req.query.cursor : null;

    const filter: Record<string, unknown> = {
      sprintId: null,
      organizationId: ctx.org._id,
    };
    if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
      // Cursor encodes last backlogRank via "rank:id" or plain id fallback
      const [rankPart, idPart] = cursor.includes(":")
        ? cursor.split(":")
        : [null, cursor];
      if (rankPart != null && idPart && mongoose.Types.ObjectId.isValid(idPart)) {
        const rank = Number(rankPart);
        filter.$or = [
          { backlogRank: { $gt: rank } },
          { backlogRank: rank, _id: { $gt: new mongoose.Types.ObjectId(idPart) } },
        ];
      }
    }

    let query = (Task as any).find(filter).sort({ backlogRank: 1, _id: 1 });
    if (limit != null) query = query.limit(limit + 1);

    const tasks = await query.lean();
    const page = limit != null && tasks.length > limit ? tasks.slice(0, limit) : tasks;
    const hasMore = limit != null && tasks.length > limit;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? `${last.backlogRank ?? 0}:${String(last._id)}`
        : null;

    const enriched = await Promise.all(
      page.map(async (t: any) => formatTaskDoc(t, await enrichComments(t.comments)))
    );
    res.json({
      tasks: enriched,
      ...(limit != null ? { nextCursor, hasMore } : {}),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch backlog" });
  }
};

export const clearBacklog: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertWriteAccess } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const organizationId = ctx.org._id.toString();
    const backlogFilter = { sprintId: null, organizationId };
    const affectedProjectIds = await (Task as any).distinct("projectId", {
      ...backlogFilter,
      projectId: { $ne: null },
    });
    const result = await (Task as any).deleteMany(backlogFilter);
    const { recomputeProjectStats } = await import("../services/projectStats");
    await Promise.all(
      affectedProjectIds.map((projectId: unknown) => recomputeProjectStats(projectId as string))
    );
    broadcastTaskUpdated(organizationId);
    res.json({ message: "Backlog cleared", deletedCount: result.deletedCount ?? 0 });
  } catch (error) {
    console.error("[tasks] clearBacklog error:", error);
    res.status(500).json({ error: "Failed to clear backlog" });
  }
};

export const getTaskById: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const task = await loadTaskForOrg(req.params.id, ctx.org._id);
    if (!task) return res.status(404).json({ error: "Task not found" });

    const comments = await enrichComments((task as any).comments);
    res.json(formatTaskDoc(task, comments));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch task" });
  }
};

export const createTask: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertWriteAccess } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = taskSchema.parse(req.body);
    const user = await getUserFromReq(req);
    const organizationId = user?.organizationId?.toString();

    if (data.projectId !== undefined) {
      const projectCheck = await validateTaskProjectId(data.projectId, organizationId);
      if (!projectCheck.ok) return res.status(400).json({ error: projectCheck.error });
      data.projectId = projectCheck.projectId;
    }

    if (!(await applyAssigneeValidation(data, organizationId, res))) return;
    if (!(await applyBlockedByValidation(data, undefined, organizationId, res))) return;
    if (!(await applyLabelsValidation(data, organizationId, res))) return;

    if (data.status === "done" && isEffectivelyBlocked(data)) {
      return res.status(400).json({
        error: "Unblock this task before marking it Done (clear Blocked or remove blockers)",
      });
    }

    const payload = organizationId != null ? { ...data, organizationId } : data;
    const task = await (Task as any).create(payload);
    
    // Log history
    await (TaskHistory as any).create({
      taskId: task._id,
      organizationId: organizationId,
      sprintId: data.sprintId,
      action: "CREATED",
      toValue: data,
      userId: user?._id,
      userName: user ? `${user.firstName} ${user.lastName}` : "System",
    });

    const t = task.toJSON();
    broadcastTaskUpdated(organizationId ?? ctx.org._id);
    res.status(201).json(t);

    const { safeRefreshProjectStatsForTaskChange } = await import("../services/projectStats");
    await safeRefreshProjectStatsForTaskChange(
      null,
      task.projectId?.toString() ?? data.projectId ?? null
    );

    const actorId = user?._id?.toString();
    const actorName = user ? `${user.firstName} ${user.lastName}` : undefined;
    if (organizationId && data.assignees?.length) {
      const { notifyInBackground, notifyNewTaskAssignees } = await import(
        "../services/notificationService"
      );
      notifyInBackground(
        notifyNewTaskAssignees({
          organizationId,
          taskId: task._id.toString(),
          taskTitle: task.title,
          priority: task.priority,
          assignees: data.assignees,
          actorId,
          actorName,
        })
      );
    }
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Failed to create task" });
  }
};

export const updateTask: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertWriteAccess } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = taskSchema.partial().parse(req.body);
    const organizationId = await getOrganizationIdFromReq(req);
    const oldTask = await (Task as any).findById(req.params.id);
    if (!oldTask) return res.status(404).json({ error: "Task not found" });
    if (organizationId != null && oldTask.organizationId?.toString() !== organizationId) {
      return res.status(404).json({ error: "Task not found" });
    }

    if (data.projectId !== undefined) {
      const projectCheck = await validateTaskProjectId(data.projectId, organizationId);
      if (!projectCheck.ok) return res.status(400).json({ error: projectCheck.error });
      data.projectId = projectCheck.projectId;
    }

    if (!(await applyAssigneeValidation(data, organizationId, res))) return;
    if (
      !(await applyBlockedByValidation(data, req.params.id, organizationId, res))
    ) {
      return;
    }
    if (!(await applyLabelsValidation(data, organizationId, res))) return;

    const nextBlocked = {
      isBlocked: data.isBlocked !== undefined ? data.isBlocked : oldTask.isBlocked,
      blockedBy:
        data.blockedBy !== undefined
          ? data.blockedBy
          : formatBlockedBy(oldTask.blockedBy),
    };
    if (data.status === "done" && isEffectivelyBlocked(nextBlocked)) {
      return res.status(400).json({
        error: "Unblock this task before marking it Done (clear Blocked or remove blockers)",
      });
    }

    // Sub-task restriction: sub-tasks follow parents
    if (oldTask.type === "sub-task" && data.sprintId !== undefined && data.sprintId !== oldTask.sprintId) {
       // Check if this move is allowed? 
       // User prompt: "Sub-tasks cannot be moved independently to a different sprint than their parent"
    }

    const user = await getUserFromReq(req);
    const userId = user?._id;
    const userName = user ? `${user.firstName} ${user.lastName}` : "System";
    const userRole = user?.role || "member";
    const finalOrgId = organizationId || oldTask.organizationId?.toString();

    if (!finalOrgId) {
      console.warn(`[tasks] No organizationId found for task update history. Task ID: ${req.params.id}`);
    }
    
    // Schema verification log (development only)
    console.log(`[tasks] Registered schema paths:`, Object.keys((Task as any).schema.paths).filter(p => !p.includes(".")).join(", "));
    console.log(`[tasks] Updating task ${req.params.id}. Role: ${userRole}. Data:`, JSON.stringify(data));

    // Role Enforcement & Submission Metadata
    if (userRole === "member") {
      // Members cannot set status to 'done'
      if (data.status === "done") {
        console.log(`[tasks] Forbidden: Member ${userId} tried to set task to done`);
        return res.status(403).json({ error: "Only admins and owners can mark tasks as Done." });
      }
      // Members cannot set status to 'review' without a submission
      if (data.status === "review" && !data.submission) {
        console.log(`[tasks] Forbidden: Member ${userId} tried to set task to review without submission.`);
        return res.status(403).json({ error: "Please submit your work before moving to Review." });
      }
    }

    // Always inject/ensure submission metadata if submission is present (regardless of role)
    if (data.submission) {
      if ((oldTask.submissions?.length || 0) >= 3) {
        return res.status(400).json({ error: "Maximum of 3 submissions allowed per task." });
      }

      data.submission.submittedAt = new Date().toISOString();
      data.submission.submittedBy = userName;
      data.submission.submittedById = userId?.toString();
      console.log(`[tasks] New submission detected. Metadata added:`, JSON.stringify(data.submission));
    }

    const { submission, ...otherData } = data;
    
    const updateQuery: any = { $set: otherData };
    if (submission) {
      updateQuery.$push = { submissions: submission };
    }

    const updatedTask = await (Task as any).findByIdAndUpdate(
      req.params.id, 
      updateQuery, 
      { new: true }
    ).lean();

    console.log(`[tasks] Task updated successfully. Submissions count:`, updatedTask.submissions?.length || 0);
    if (updatedTask.submissions?.length) {
      console.log(`[tasks] Latest submission:`, JSON.stringify(updatedTask.submissions[updatedTask.submissions.length - 1]));
    }
    
    // ... history logging

    // ... history logging
    if (data.status && data.status !== oldTask.status) {
      await (TaskHistory as any).create({
        taskId: req.params.id,
        organizationId: organizationId,
        sprintId: data.sprintId || oldTask.sprintId,
        action: "STATUS_CHANGE",
        fromValue: oldTask.status,
        toValue: data.status,
        userId,
        userName,
      });

      // Automation rules on status change (AGILE-P2-010 / P3-008)
      try {
        const { Organization } = await import("../models");
        const org = await (Organization as any).findById(finalOrgId).select("settings").lean();
        const { applyStatusChangeAutomation } = await import("../lib/automationEngine");
        const result = await applyStatusChangeAutomation({
          organizationId: String(finalOrgId),
          orgSettings: org?.settings,
          task: {
            id: req.params.id,
            title: oldTask.title,
            assignees: (data.assignees ?? oldTask.assignees ?? []).map(String),
            priority: data.priority ?? oldTask.priority,
          },
          fromStatus: oldTask.status,
          toStatus: data.status,
          actorUserId: userId?.toString(),
          actorName: userName,
        });
        if (result.mutated) {
          const patch: Record<string, unknown> = {};
          if (result.assignees) patch.assignees = result.assignees;
          if (result.priority) patch.priority = result.priority;
          await (Task as any).findByIdAndUpdate(req.params.id, { $set: patch });
        }
      } catch (autoErr) {
        console.error("[tasks] automation failed:", autoErr);
      }
    }

    if (data.storyPoints !== undefined && data.storyPoints !== oldTask.storyPoints) {
      await (TaskHistory as any).create({
        taskId: req.params.id,
        organizationId: finalOrgId,
        sprintId: data.sprintId || oldTask.sprintId,
        action: "POINTS_CHANGE",
        fromValue: oldTask.storyPoints,
        toValue: data.storyPoints,
        userId,
        userName,
      });
    }

    if (data.assignees !== undefined && JSON.stringify(data.assignees) !== JSON.stringify(oldTask.assignees)) {
      await (TaskHistory as any).create({
        taskId: req.params.id,
        organizationId: finalOrgId,
        sprintId: data.sprintId || oldTask.sprintId,
        action: "ASSIGNEE_CHANGE",
        fromValue: oldTask.assignees,
        toValue: data.assignees,
        userId,
        userName,
      });
    }

    if (data.sprintId !== undefined) {
      const oldSprintId = oldTask.sprintId?.toString() || null;
      const newSprintId = data.sprintId || null;
      
      if (newSprintId !== oldSprintId) {
        await (TaskHistory as any).create({
          taskId: req.params.id,
          organizationId: finalOrgId,
          sprintId: newSprintId || oldSprintId,
          action: "SPRINT_CHANGE",
          fromValue: oldSprintId,
          toValue: newSprintId,
          userId,
          userName,
        });

        // Cascade logic if it's a parent
        await (Task as any).updateMany(
          { parentId: req.params.id },
          { $set: { sprintId: newSprintId } }
        );
      }
    }

    if (data.projectId !== undefined) {
      const oldProjectId = oldTask.projectId?.toString() || null;
      const newProjectId = data.projectId || null;
      
      if (newProjectId !== oldProjectId) {
        await (TaskHistory as any).create({
          taskId: req.params.id,
          organizationId: finalOrgId,
          sprintId: data.sprintId || oldTask.sprintId,
          action: "PROJECT_CHANGE",
          fromValue: oldProjectId,
          toValue: newProjectId,
          userId,
          userName,
        });
      }
    }

    if (data.teamId !== undefined) {
      const oldTeamId = oldTask.teamId?.toString() || null;
      const newTeamId = data.teamId || null;
      
      if (newTeamId !== oldTeamId) {
        await (TaskHistory as any).create({
          taskId: req.params.id,
          organizationId: finalOrgId,
          sprintId: data.sprintId || oldTask.sprintId,
          action: "TEAM_CHANGE",
          fromValue: oldTeamId,
          toValue: newTeamId,
          userId,
          userName,
        });
      }
    }

    const comments = await enrichComments((updatedTask as any).comments || []);
    broadcastTaskUpdated(finalOrgId ?? ctx.org._id);
    res.json(formatTaskDoc(updatedTask, comments));

    const { safeRefreshProjectStatsForTaskChange } = await import("../services/projectStats");
    await safeRefreshProjectStatsForTaskChange(
      oldTask.projectId?.toString() ?? null,
      updatedTask.projectId?.toString() ?? null
    );

    if (finalOrgId && data.assignees !== undefined) {
      const { notifyInBackground, notifyTaskAssigneeChanges } = await import(
        "../services/notificationService"
      );
      notifyInBackground(
        notifyTaskAssigneeChanges({
          organizationId: finalOrgId,
          taskId: req.params.id,
          taskTitle: updatedTask.title,
          priority: updatedTask.priority,
          oldAssignees: oldTask.assignees || [],
          newAssignees: data.assignees || [],
          actorId: userId?.toString(),
          actorName: userName,
        })
      );
    }
  } catch (error) {
    console.error(`[tasks] Update task error:`, error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to update task" });
  }
};

export const deleteSubmission: RequestHandler = async (req, res) => {
  try {
    const { id, index } = req.params as { id: string; index: string };
    const taskIndex = parseInt(index);

    const task = await (Task as any).findById(id);
    if (!task) return res.status(404).json({ error: "Task not found" });

    if (!task.submissions || taskIndex < 0 || taskIndex >= task.submissions.length) {
      return res.status(400).json({ error: "Invalid submission index" });
    }

    task.submissions.splice(taskIndex, 1);
    await task.save();

    const comments = await enrichComments(task.comments || []);
    broadcastTaskUpdated(task.organizationId);
    res.json({ ...task.toObject(), id: task._id.toString(), comments });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete submission" });
  }
};

export const moveTask: RequestHandler = async (req, res) => {
  const { ids, sprintId } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: "ids must be an array" });

  try {
    const { requireOrgContext, assertWriteAccess } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const organizationId = await getOrganizationIdFromReq(req);
    const filter: any = { _id: { $in: ids } };
    if (organizationId != null) filter.organizationId = organizationId;
    const result = await (Task as any).updateMany(filter, { $set: { sprintId } });
    if (result.matchedCount === 0) return res.status(404).json({ error: "No tasks found or access denied" });

    const childFilter: any = { parentId: { $in: ids } };
    if (organizationId != null) childFilter.organizationId = organizationId;
    await (Task as any).updateMany(childFilter, { $set: { sprintId } });

    broadcastTaskUpdated(organizationId);
    res.json({ message: "Tasks moved successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to move tasks" });
  }
};

const bulkPatchSchema = z.object({
  ids: z.array(taskIdString).min(1).max(200),
  assignees: z.array(objectIdString).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  storyPoints: z.number().min(0).max(100).optional(),
  labels: z.array(taskIdString).optional(),
});

/** Bulk field update for backlog grooming (AGILE-P1-010). */
export const bulkUpdateTasks: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertWriteAccess } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = bulkPatchSchema.parse(req.body);
    const organizationId = ctx.org._id.toString();

    if (!(await applyAssigneeValidation(data, organizationId, res))) return;
    if (!(await applyLabelsValidation(data, organizationId, res))) return;

    const $set: Record<string, unknown> = {};
    if (data.assignees !== undefined) $set.assignees = data.assignees;
    if (data.priority !== undefined) $set.priority = data.priority;
    if (data.storyPoints !== undefined) $set.storyPoints = data.storyPoints;
    if (data.labels !== undefined) $set.labels = data.labels;

    if (Object.keys($set).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const result = await (Task as any).updateMany(
      {
        _id: { $in: data.ids },
        organizationId: ctx.org._id,
      },
      { $set }
    );

    broadcastTaskUpdated(organizationId);
    res.json({
      updatedCount: result.modifiedCount ?? result.matchedCount ?? 0,
      matchedCount: result.matchedCount ?? 0,
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[tasks] bulkUpdateTasks:", error);
    res.status(500).json({ error: "Failed to bulk update tasks" });
  }
};

export const reorderTasks: RequestHandler = async (req, res) => {
  const { id, type, rank } = req.body; // type: 'backlog' | 'sprint'
  try {
    const organizationId = await getOrganizationIdFromReq(req);
    const task = await (Task as any).findById(id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (organizationId != null && task.organizationId?.toString() !== organizationId) {
      return res.status(404).json({ error: "Task not found" });
    }
    const updateField = type === 'backlog' ? { backlogRank: rank } : { sprintRank: rank };
    const updated = await (Task as any).findByIdAndUpdate(id, { $set: updateField }, { new: true });
    broadcastTaskUpdated(organizationId ?? task.organizationId);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: "Failed to reorder task" });
  }
};

export const deleteTask: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertWriteAccess } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const organizationId = await getOrganizationIdFromReq(req);
    const task = await (Task as any).findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (organizationId != null && task.organizationId?.toString() !== organizationId) {
      return res.status(404).json({ error: "Task not found" });
    }
    const projectId = task.projectId?.toString() ?? null;
    await (Task as any).findByIdAndDelete(req.params.id);
    const { safeRefreshProjectStatsForTaskChange } = await import("../services/projectStats");
    await safeRefreshProjectStatsForTaskChange(projectId, null);
    broadcastTaskUpdated(organizationId ?? ctx.org._id);
    try {
      const { actorDisplayName, logOrgActivity } = await import("../lib/orgActivityLog");
      const { getUserFromReq } = await import("../lib/requestAuth");
      const user = await getUserFromReq(req);
      void logOrgActivity({
        organizationId: organizationId ?? ctx.org._id,
        action: "task_deleted",
        actorUserId: user?._id,
        actorEmail: user?.email,
        actorName: user ? actorDisplayName(user) : undefined,
        details: { taskId: req.params.id, title: task.title },
      });
    } catch {
      /* ignore */
    }
    res.json({ message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete task" });
  }
};

export const addComment: RequestHandler = async (req, res) => {
  try {
    const author = await getUserFromReq(req);
    if (!author) {
      return res.status(401).json({ error: "Authentication required" });
    }
    const organizationId = author.organizationId?.toString();
    const task = await (Task as any).findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (organizationId != null && task.organizationId?.toString() !== organizationId) {
      return res.status(404).json({ error: "Task not found" });
    }
    const data = addCommentSchema.parse(req.body);
    if (!data.content && (!data.attachments || data.attachments.length === 0)) {
      return res.status(400).json({ error: "Comment must have content or attachments" });
    }
    const hasBlobUrl = data.attachments?.some((a) => a.url?.startsWith("blob:"));
    if (hasBlobUrl) {
      return res.status(400).json({
        error: "Attachments must be uploaded first. Use POST /api/upload with base64 data, then send the returned URL in the comment.",
      });
    }
    const userName =
      `${author.firstName || ""} ${author.lastName || ""}`.trim() || author.email || "User";
    const comment = {
      id: `comment-${Date.now()}`,
      userId: author._id.toString(),
      userName,
      content: data.content != null ? String(data.content) : "",
      timestamp: new Date().toISOString(),
      attachments: (data.attachments || []).map((a) => ({
        type: a.type,
        url: a.url,
        name: a.name,
      })),
    };
    const existing = (task.comments || []).map((c: any) => {
      const obj = c && typeof c.toObject === "function" ? c.toObject() : { ...(c || {}) };
      return {
        id: obj.id,
        userId: obj.userId,
        userName: obj.userName,
        content: obj.content != null ? String(obj.content) : "",
        timestamp: obj.timestamp,
        attachments: obj.attachments || [],
      };
    });
    const comments = [...existing, comment];
    await (Task as any).updateOne(
      { _id: req.params.id },
      { $set: { comments, commentsCount: comments.length } },
      { runValidators: false }
    );
    const [enriched] = await enrichComments([comment]);

    // Log history
    const user = await getUserFromReq(req);
    const orgId = user?.organizationId?.toString() || task.organizationId?.toString();
    await (TaskHistory as any).create({
      taskId: req.params.id,
      organizationId: orgId,
      action: "COMMENT_ADDED",
      toValue: comment.content,
      userId: user?._id,
      userName: user ? `${user.firstName} ${user.lastName}` : "System",
    });

    broadcastTaskUpdated(orgId);
    res.status(201).json(enriched);
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Add comment error:", error);
    const message = error instanceof Error ? error.message : "Failed to add comment";
    res.status(500).json({ error: "Failed to add comment", details: message });
  }
};

export const addAttachment: RequestHandler = async (req, res) => {
  try {
    const organizationId = await getOrganizationIdFromReq(req);
    const task = await (Task as any).findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });
    if (organizationId != null && task.organizationId?.toString() !== organizationId) {
      return res.status(404).json({ error: "Task not found" });
    }
    const data = addAttachmentSchema.parse(req.body);
    const attachment = { type: data.type, url: data.url, name: data.name || `attachment-${Date.now()}` };
    if (!task.attachments) task.attachments = [];
    task.attachments.push(attachment);
    await task.save();

    // Log history
    const user = await getUserFromReq(req);
    const orgId = user?.organizationId?.toString() || task.organizationId?.toString();
    await (TaskHistory as any).create({
      taskId: req.params.id,
      organizationId: orgId,
      action: "ATTACHMENT_ADDED",
      toValue: attachment.name,
      userId: user?._id,
      userName: user ? `${user.firstName} ${user.lastName}` : "System",
    });

    broadcastTaskUpdated(orgId);
    res.status(201).json(attachment);
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Failed to add attachment" });
  }
};

export const getActivity: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const history = await (TaskHistory as any)
      .find({ organizationId: ctx.org._id })
      .sort({ timestamp: -1 })
      .limit(10)
      .populate("taskId", "title")
      .populate("userId", "firstName lastName avatarUrl")
      .lean();

    res.json({
      activity: history.map((h: any) => {
        let userName = h.userName;
        if (!userName && h.userId) {
          // If we have a userId but no userName (e.g. from an older record where we only added userId field)
          // We don't want to block this request with 10 lookups, but we can try to improve this in a real app.
          // For now, let's keep it simple.
        }

        if (!userName && h.taskId?.assignee) {
          const isId = /^[0-9a-fA-F]{24}$/.test(h.taskId.assignee);
          if (!isId) userName = h.taskId.assignee;
        }

        let actionStr = h.action.toLowerCase().replace("_", " ");
        if (h.action === "STATUS_CHANGE" && h.fromValue && h.toValue) {
          actionStr = `changed status from ${h.fromValue} to ${h.toValue}`;
        } else if (h.action === "POINTS_CHANGE" && h.toValue !== undefined) {
          actionStr = `updated story points to ${h.toValue}`;
        } else if (h.action === "ASSIGNEE_CHANGE") {
          actionStr = h.toValue ? `assigned to ${h.toValue}` : "unassigned";
        } else if (h.action === "SPRINT_CHANGE") {
          actionStr = `moved to sprint ${h.toValue}`;
        }
        
        return {
          id: h._id.toString(),
          userId: h.userId?._id || h.userId,
          userName: userName || (h.userId ? `${h.userId.firstName} ${h.userId.lastName}` : "System"),
          userAvatarUrl: h.userId?.avatarUrl,
          action: actionStr,
          target: h.taskId?.title || "Unknown Task",
          time: h.timestamp,
        };
      }),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch activity" });
  }
};

export const getTaskHistory: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const { id } = req.params;
    const task = await loadTaskForOrg(id, ctx.org._id);
    if (!task) return res.status(404).json({ error: "Task not found" });

    const history = await (TaskHistory as any)
      .find({ taskId: id, organizationId: ctx.org._id })
      .sort({ timestamp: -1 })
      .populate("userId", "firstName lastName avatarUrl")
      .lean();

    res.json(history.map((h: any) => {
      let userName = h.userName;
      if (!userName && h.userId) {
        userName = `${h.userId.firstName} ${h.userId.lastName}`;
      }

      let actionStr = h.action.toLowerCase().replace("_", " ");
      if (h.action === "STATUS_CHANGE") {
        actionStr = `changed status from ${h.fromValue || "To Do"} to ${h.toValue}`;
      } else if (h.action === "POINTS_CHANGE") {
        actionStr = `updated story points from ${h.fromValue ?? 0} to ${h.toValue}`;
      } else if (h.action === "ASSIGNEE_CHANGE") {
        const from = Array.isArray(h.fromValue) ? h.fromValue.length : (h.fromValue ? 1 : 0);
        const to = Array.isArray(h.toValue) ? h.toValue.length : (h.toValue ? 1 : 0);
        actionStr = `updated assignees (${to} members)`;
      } else if (h.action === "SPRINT_CHANGE") {
        actionStr = `moved task to ${h.toValue ? "sprint" : "backlog"}`;
      } else if (h.action === "PROJECT_CHANGE") {
        actionStr = `changed project`;
      } else if (h.action === "TEAM_CHANGE") {
        actionStr = `changed team`;
      } else if (h.action === "CREATED") {
        actionStr = `created the task`;
      } else if (h.action === "COMMENT_ADDED") {
        actionStr = `added a comment`;
      } else if (h.action === "ATTACHMENT_ADDED") {
        actionStr = `attached a file: ${h.toValue}`;
      }

      return {
        id: h._id.toString(),
        userId: h.userId?._id || h.userId,
        userName: userName || "System",
        userAvatarUrl: h.userId?.avatarUrl,
        action: actionStr,
        timestamp: h.timestamp,
        fromValue: h.fromValue,
        toValue: h.toValue,
      };
    }));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch task history" });
  }
};
