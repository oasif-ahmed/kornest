import { RequestHandler } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import {
  formatProjectHealthFields,
  PROJECT_HEALTH_VALUES,
  PROJECT_LIFECYCLE_VALUES,
} from "../../shared/projectHealth";
import {
  PROJECT_EFFORT_VALUES,
  PROJECT_PHASE_VALUES,
  PROJECT_PORTFOLIO_VALUES,
  PROJECT_PRIORITY_VALUES,
  normalizeProjectEffort,
  normalizeProjectPhase,
  normalizeProjectPortfolio,
  normalizeProjectPriority,
} from "../../shared/projectEnums";
import { Project, Task, User, Team } from "../models";
import { requireOrgContext, assertWriteAccess } from "../lib/featureGate";
import { recomputeProjectStats } from "../services/projectStats";

const objectIdString = z
  .string()
  .refine((id) => mongoose.Types.ObjectId.isValid(id), "Invalid user id");

const projectSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(""),
  portfolio: z.enum(PROJECT_PORTFOLIO_VALUES).optional().default("Core Product"),
  phase: z.enum(PROJECT_PHASE_VALUES).optional().default("Planning"),
  priority: z
    .enum([...PROJECT_PRIORITY_VALUES, "Urgent"] as [string, ...string[]])
    .optional()
    .default("Medium"),
  effort: z.enum(PROJECT_EFFORT_VALUES).optional().default("~3 Months"),
  members: z.array(objectIdString).optional().default([]),
  ownerId: objectIdString.optional(),
  primaryTeamId: objectIdString,
  lifecycleStatus: z.enum(PROJECT_LIFECYCLE_VALUES).optional().default("Planning"),
  dueDate: z.string().optional(),
});

const projectUpdateSchema = projectSchema.partial().extend({
  healthOverride: z.enum(PROJECT_HEALTH_VALUES).nullable().optional(),
  healthOverrideReason: z.string().max(500).nullable().optional(),
  ownerId: objectIdString.nullable().optional(),
  primaryTeamId: objectIdString.nullable().optional(),
});

function normalizePlanningFields<T extends { priority?: string; portfolio?: string; phase?: string; effort?: string }>(
  data: T
): T {
  const next = { ...data };
  if (next.priority !== undefined) next.priority = normalizeProjectPriority(next.priority);
  if (next.portfolio !== undefined) next.portfolio = normalizeProjectPortfolio(next.portfolio);
  if (next.phase !== undefined) next.phase = normalizeProjectPhase(next.phase);
  if (next.effort !== undefined) next.effort = normalizeProjectEffort(next.effort);
  return next;
}

const milestoneCreateSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().default(""),
  date: z.string().min(1),
  assigneeId: z.string().optional(),
});

function formatMilestones(milestones: any[] | undefined) {
  return milestones?.map((m: any) => ({ ...m, id: m._id.toString() })) || [];
}

function toIdString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") return value;
  if (typeof (value as { toString?: () => string }).toString === "function") {
    return (value as { toString: () => string }).toString();
  }
  return null;
}

function formatProject(project: any) {
  const healthFields = formatProjectHealthFields(project);
  const { statusColor: _legacyColor, ...rest } = project;
  const memberRoles = Array.isArray(project.memberRoles)
    ? project.memberRoles.map((r: any) => ({
        userId: toIdString(r.userId),
        role: r.role === "lead" || r.role === "viewer" ? r.role : "contributor",
      }))
    : [];
  return {
    ...rest,
    id: project._id.toString(),
    ownerId: toIdString(project.ownerId),
    primaryTeamId: toIdString(project.primaryTeamId),
    members: (project.members || []).map((m: unknown) => toIdString(m)).filter(Boolean),
    memberRoles,
    settings: {
      sprintVisibility:
        project.settings?.sprintVisibility === "members" ? "members" : "org",
    },
    archivedAt: project.archivedAt
      ? new Date(project.archivedAt).toISOString()
      : null,
    milestones: formatMilestones(project.milestones),
    ...healthFields,
  };
}

/** Ensure every member id belongs to the caller's organization. */
async function validateOrgMemberIds(
  memberIds: string[],
  organizationId: mongoose.Types.ObjectId
): Promise<{ ok: true; ids: mongoose.Types.ObjectId[] } | { ok: false; error: string }> {
  const unique = [...new Set(memberIds.filter(Boolean))];
  if (unique.length === 0) return { ok: true, ids: [] };

  const invalidFormat = unique.filter((id) => !mongoose.Types.ObjectId.isValid(id));
  if (invalidFormat.length > 0) {
    return { ok: false, error: "One or more member ids are invalid" };
  }

  const objectIds = unique.map((id) => new mongoose.Types.ObjectId(id));
  const users = await (User as any)
    .find({ _id: { $in: objectIds }, organizationId })
    .select("_id")
    .lean();

  if (users.length !== objectIds.length) {
    return { ok: false, error: "All project members must belong to your organization" };
  }

  return { ok: true, ids: objectIds };
}

/** Ensure team belongs to the caller's organization. */
async function validateOrgTeamId(
  teamId: string,
  organizationId: mongoose.Types.ObjectId
): Promise<{ ok: true; id: mongoose.Types.ObjectId } | { ok: false; error: string }> {
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    return { ok: false, error: "Invalid team id" };
  }

  const team = await (Team as any)
    .findOne({ _id: teamId, organizationId })
    .select("_id")
    .lean();

  if (!team) {
    return { ok: false, error: "Team must belong to your organization" };
  }

  return { ok: true, id: new mongoose.Types.ObjectId(teamId) };
}

async function loadProjectForOrg(projectId: string, organizationId: mongoose.Types.ObjectId) {
  if (!mongoose.Types.ObjectId.isValid(projectId)) return null;
  return (Project as any).findOne({ _id: projectId, organizationId }).lean();
}

async function loadProjectDocForOrg(projectId: string, organizationId: mongoose.Types.ObjectId) {
  if (!mongoose.Types.ObjectId.isValid(projectId)) return null;
  return (Project as any).findOne({ _id: projectId, organizationId });
}

export const getProjects: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const projects = await (Project as any)
      .find({ organizationId: ctx.org._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      projects: projects.map(formatProject),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch projects" });
  }
};

export const getProjectById: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const project = await loadProjectForOrg(req.params.id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    res.json(formatProject(project));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch project" });
  }
};

export const getProjectTasks: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const project = await loadProjectForOrg(req.params.id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const rawLimit = parseInt(String(req.query.limit ?? "10"), 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 50) : 10;
    const statusFilter = String(req.query.status ?? "open");

    const filter: Record<string, unknown> = {
      projectId: req.params.id,
      organizationId: ctx.org._id,
    };
    if (statusFilter === "open") {
      filter.status = { $ne: "done" };
    }

    const [tasks, total] = await Promise.all([
      (Task as any)
        .find(filter)
        .sort({ updatedAt: -1 })
        .limit(limit)
        .select("title status priority dueDate assignees type updatedAt")
        .lean(),
      (Task as any).countDocuments(filter),
    ]);

    res.json({
      tasks: tasks.map((t: any) => ({
        ...t,
        id: t._id.toString(),
      })),
      total,
      limit,
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch project tasks" });
  }
};

export const createProject: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = normalizePlanningFields(projectSchema.parse(req.body));
    const creatorId = ctx.user._id;
    const creatorIdStr = creatorId.toString();

    const requestedMembers = data.members?.length ? data.members : [];
    const memberIdSet = new Set(requestedMembers);
    memberIdSet.add(creatorIdStr);

    const membersCheck = await validateOrgMemberIds([...memberIdSet], ctx.org._id);
    if (!membersCheck.ok) return res.status(400).json({ error: membersCheck.error });

    const teamCheck = await validateOrgTeamId(data.primaryTeamId, ctx.org._id);
    if (!teamCheck.ok) return res.status(400).json({ error: teamCheck.error });

    let ownerId = creatorId;
    if (data.ownerId) {
      const ownerCheck = await validateOrgMemberIds([data.ownerId], ctx.org._id);
      if (!ownerCheck.ok) return res.status(400).json({ error: ownerCheck.error });
      ownerId = ownerCheck.ids[0];
      if (!membersCheck.ids.some((id) => id.equals(ownerId))) {
        membersCheck.ids.push(ownerId);
      }
    }

    const { ownerId: _ignoreOwner, members: _ignoreMembers, primaryTeamId: _ignoreTeam, ...rest } = data;
    const payload = {
      ...rest,
      ownerId,
      primaryTeamId: teamCheck.id,
      members: membersCheck.ids,
      organizationId: ctx.org._id,
      computedHealth: "On Track",
      status: "On Track",
      stats: {
        total: 0,
        completed: 0,
        inProgress: 0,
        todo: 0,
      },
      milestones: [],
    };

    const project = await (Project as any).create(payload);
    res.status(201).json(formatProject(project.toObject()));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Failed to create project" });
  }
};

export const updateProject: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = normalizePlanningFields(projectUpdateSchema.parse(req.body));
    const existing = await loadProjectDocForOrg(req.params.id, ctx.org._id);
    if (!existing) return res.status(404).json({ error: "Project not found" });

    // Only persist keys the client actually sent — avoid Zod defaults wiping fields.
    const rawBody = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
      string,
      unknown
    >;
    const $set: Record<string, unknown> = {};
    for (const key of Object.keys(data) as (keyof typeof data)[]) {
      if (Object.prototype.hasOwnProperty.call(rawBody, key)) {
        $set[key as string] = data[key];
      }
    }

    let nextMembers: mongoose.Types.ObjectId[] | undefined;
    if (Object.prototype.hasOwnProperty.call(rawBody, "members") && data.members !== undefined) {
      const membersCheck = await validateOrgMemberIds(data.members, ctx.org._id);
      if (!membersCheck.ok) return res.status(400).json({ error: membersCheck.error });
      nextMembers = membersCheck.ids;
      $set.members = nextMembers;
    }

    if (Object.prototype.hasOwnProperty.call(rawBody, "ownerId")) {
      if (data.ownerId === null || data.ownerId === undefined) {
        $set.ownerId = null;
      } else {
        const ownerCheck = await validateOrgMemberIds([data.ownerId], ctx.org._id);
        if (!ownerCheck.ok) return res.status(400).json({ error: ownerCheck.error });
        const ownerObjectId = ownerCheck.ids[0];
        $set.ownerId = ownerObjectId;

        const members =
          nextMembers ??
          (existing.members || []).map((m: any) => new mongoose.Types.ObjectId(m.toString()));
        if (!members.some((id) => id.equals(ownerObjectId))) {
          members.push(ownerObjectId);
          $set.members = members;
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(rawBody, "primaryTeamId")) {
      if (data.primaryTeamId === null || data.primaryTeamId === undefined) {
        $set.primaryTeamId = null;
      } else {
        const teamCheck = await validateOrgTeamId(data.primaryTeamId, ctx.org._id);
        if (!teamCheck.ok) return res.status(400).json({ error: teamCheck.error });
        $set.primaryTeamId = teamCheck.id;
      }
    }

    if (Object.prototype.hasOwnProperty.call(rawBody, "lifecycleStatus") && data.lifecycleStatus) {
      $set.lifecycleStatus = data.lifecycleStatus;
      if (data.lifecycleStatus === "Archived") {
        $set.archivedAt = existing.archivedAt || new Date();
      } else {
        $set.archivedAt = null;
      }
    }

    if (Object.keys($set).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    // strict:false ensures new schema paths (lifecycleStatus, archivedAt, …) persist
    // even if a stale in-memory model was registered without them.
    const updatedProject = await (Project as any)
      .findOneAndUpdate(
        { _id: existing._id, organizationId: ctx.org._id },
        { $set },
        { new: true, strict: false }
      )
      .lean();

    if (!updatedProject) return res.status(404).json({ error: "Project not found" });

    const shouldRecomputeHealth =
      Object.prototype.hasOwnProperty.call(rawBody, "dueDate") ||
      Object.prototype.hasOwnProperty.call(rawBody, "lifecycleStatus") ||
      Object.prototype.hasOwnProperty.call(rawBody, "healthOverride");

    if (shouldRecomputeHealth) {
      try {
        await recomputeProjectStats(existing._id);
      } catch (err) {
        console.error("[projects] health recompute failed after update:", err);
      }
      const refreshed = await loadProjectForOrg(req.params.id, ctx.org._id);
      return res.json(formatProject(refreshed || updatedProject));
    }

    res.json(formatProject(updatedProject));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[projects] update failed:", error);
    res.status(500).json({ error: "Failed to update project" });
  }
};

export const deleteProject: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (ctx.user?.role !== "owner") {
      return res.status(403).json({ error: "Only the organization owner can delete projects" });
    }

    const project = await loadProjectDocForOrg(req.params.id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    // Unlink tasks before hard delete so projectId is not left orphaned.
    const unlinkResult = await (Task as any).updateMany(
      { projectId: project._id, organizationId: ctx.org._id },
      { $set: { projectId: null } }
    );

    await (Project as any).deleteOne({ _id: project._id, organizationId: ctx.org._id });
    res.json({
      message: "Project deleted successfully",
      unlinkedTasks: unlinkResult?.modifiedCount ?? 0,
    });
  } catch (error) {
    console.error("[projects] delete failed:", error);
    res.status(500).json({ error: "Failed to delete project" });
  }
};

export const addMilestone: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const { id } = req.params;
    const data = milestoneCreateSchema.parse(req.body);

    const project = await loadProjectDocForOrg(id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const newMilestone = {
      title: data.title,
      description: data.description,
      date: data.date,
      assignee: data.assigneeId ? new mongoose.Types.ObjectId(data.assigneeId) : undefined,
      completed: false,
      active: false,
    };

    project.milestones.push(newMilestone);
    await project.save();

    const result = project.toJSON();
    res.status(201).json({
      ...result,
      id: result._id?.toString() || result.id,
      milestones: formatMilestones(result.milestones),
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[AddMilestone] Error:", error);
    res.status(500).json({ error: "Failed to add milestone" });
  }
};

export const deleteMilestone: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const { id, milestoneId } = req.params;

    const project = await loadProjectDocForOrg(id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    project.milestones = project.milestones.filter((m: any) => m._id.toString() !== milestoneId);
    await project.save();

    const result = project.toJSON();
    res.json({
      ...result,
      id: result._id?.toString() || result.id,
      milestones: formatMilestones(result.milestones),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete milestone" });
  }
};

export const updateMilestone: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const { id, milestoneId } = req.params;
    const data = milestoneCreateSchema.partial().parse(req.body);

    const project = await loadProjectDocForOrg(id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const milestoneIndex = project.milestones.findIndex((m: any) => m._id.toString() === milestoneId);
    if (milestoneIndex === -1) return res.status(404).json({ error: "Milestone not found" });

    const milestone = project.milestones[milestoneIndex];
    if (data.title !== undefined) milestone.title = data.title;
    if (data.description !== undefined) milestone.description = data.description;
    if (data.date !== undefined) milestone.date = data.date;
    if (data.assigneeId !== undefined) {
      milestone.assignee = data.assigneeId ? new mongoose.Types.ObjectId(data.assigneeId) : undefined;
    }
    if ((req.body as any).completed !== undefined) milestone.completed = (req.body as any).completed;
    if ((req.body as any).active !== undefined) milestone.active = (req.body as any).active;

    await project.save();

    const result = project.toJSON();
    res.json({
      ...result,
      id: result._id?.toString() || result.id,
      milestones: formatMilestones(result.milestones),
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[UpdateMilestone] Error:", error);
    res.status(500).json({ error: "Failed to update milestone" });
  }
};

/** PATCH /api/projects/:id/members — set project member role (AGILE-P3-001). */
export const patchProjectMemberRole: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const body = z
      .object({
        userId: objectIdString,
        role: z.enum(["lead", "contributor", "viewer"]),
      })
      .parse(req.body);

    const project = await loadProjectDocForOrg(req.params.id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const memberCheck = await validateOrgMemberIds([body.userId], ctx.org._id);
    if (!memberCheck.ok) return res.status(400).json({ error: memberCheck.error });

    const userOid = memberCheck.ids[0];
    const members: mongoose.Types.ObjectId[] = (project.members || []).map(
      (m: any) => new mongoose.Types.ObjectId(m.toString())
    );
    if (!members.some((id) => id.equals(userOid))) {
      members.push(userOid);
      project.members = members;
    }

    const roles: { userId: mongoose.Types.ObjectId; role: string }[] = Array.isArray(
      project.memberRoles
    )
      ? [...project.memberRoles]
      : [];
    const idx = roles.findIndex((r) => r.userId?.toString() === body.userId);
    if (idx >= 0) roles[idx].role = body.role;
    else roles.push({ userId: userOid, role: body.role });
    project.memberRoles = roles;

    if (body.role === "lead" && !project.ownerId) {
      project.ownerId = userOid;
    }

    await project.save();

    try {
      const { actorDisplayName, logOrgActivity } = await import("../lib/orgActivityLog");
      const { getUserFromReq } = await import("../lib/requestAuth");
      const user = await getUserFromReq(req);
      void logOrgActivity({
        organizationId: ctx.org._id,
        action: "project_member_role_changed",
        actorUserId: user?._id,
        actorEmail: user?.email,
        actorName: user ? actorDisplayName(user) : undefined,
        targetUserId: body.userId,
        details: { projectId: req.params.id, role: body.role },
      });
    } catch {
      /* ignore */
    }

    res.json(formatProject(project.toObject ? project.toObject() : project));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[projects] patch member role:", error);
    res.status(500).json({ error: "Failed to update project member role" });
  }
};

/** PATCH /api/projects/:id/settings — sprint visibility etc. */
export const patchProjectSettings: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const body = z
      .object({
        sprintVisibility: z.enum(["org", "members"]).optional(),
      })
      .parse(req.body);

    const project = await loadProjectDocForOrg(req.params.id, ctx.org._id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    project.settings = {
      ...(project.settings || {}),
      ...(body.sprintVisibility ? { sprintVisibility: body.sprintVisibility } : {}),
    };
    project.markModified("settings");
    await project.save();

    res.json(formatProject(project.toObject ? project.toObject() : project));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Failed to update project settings" });
  }
};
