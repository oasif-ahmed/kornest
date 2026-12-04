import { RequestHandler } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Sprint, Task, TaskHistory } from "../models";
import {
  requireOrgContext,
  assertWriteAccess,
  assertModule,
  gateError,
} from "../lib/featureGate";
import { getEffectiveLimits } from "../lib/subscriptionAccess";
import { broadcastSprintUpdated, broadcastTaskUpdated } from "../services/taskBroadcast";
import { buildSprintMetricsSnapshot } from "../../shared/sprintMetrics";
import { computeBurndownSeries } from "../../shared/burndown";
import { validateOrgProjectId } from "../lib/orgProject";
import { actorDisplayName, logOrgActivity } from "../lib/orgActivityLog";
import { getUserFromReq } from "../lib/requestAuth";
import { sprintProjectIds } from "../../shared/sprintProject";

const sprintSchema = z.object({
  name: z.string().min(1),
  goal: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(["PLANNED", "ACTIVE", "COMPLETED"]).default("PLANNED"),
  projectId: z.string().nullable().optional(),
  projectIds: z.array(z.string()).optional(),
  capacityPoints: z.number().nonnegative().nullable().optional(),
});

async function validateProjectIdsList(
  ids: string[] | undefined,
  organizationId: string | mongoose.Types.ObjectId
): Promise<{ ok: true; ids: mongoose.Types.ObjectId[] } | { ok: false; error: string }> {
  if (!ids || ids.length === 0) return { ok: true, ids: [] };
  const unique = [...new Set(ids.filter(Boolean))];
  for (const id of unique) {
    const check = await validateOrgProjectId(id, organizationId);
    if (!check.ok) return { ok: false, error: check.error };
  }
  return { ok: true, ids: unique.map((id) => new mongoose.Types.ObjectId(id)) };
}

function formatSprint(sprint: any) {
  const metrics = sprint.metrics
    ? {
        committedPoints: sprint.metrics.committedPoints ?? 0,
        completedPoints: sprint.metrics.completedPoints ?? 0,
        carryOverCount: sprint.metrics.carryOverCount ?? 0,
        carryOverPoints: sprint.metrics.carryOverPoints ?? 0,
        completedAt: sprint.metrics.completedAt
          ? new Date(sprint.metrics.completedAt).toISOString()
          : undefined,
      }
    : null;

  const projectId = sprint.projectId ? sprint.projectId.toString() : null;
  const projectIds = sprintProjectIds({
    projectId,
    projectIds: Array.isArray(sprint.projectIds)
      ? sprint.projectIds.map((id: any) => id?.toString?.() || String(id))
      : [],
  });

  return {
    ...sprint,
    id: sprint._id.toString(),
    projectId: projectIds[0] || projectId,
    projectIds,
    capacityPoints:
      sprint.capacityPoints == null || Number.isNaN(Number(sprint.capacityPoints))
        ? null
        : Number(sprint.capacityPoints),
    metrics,
  };
}

async function logSprintActivity(
  req: Parameters<RequestHandler>[0],
  organizationId: string | mongoose.Types.ObjectId,
  action: string,
  details: Record<string, unknown>
) {
  try {
    const user = await getUserFromReq(req);
    void logOrgActivity({
      organizationId,
      action,
      actorUserId: user?._id,
      actorEmail: user?.email,
      actorName: user ? actorDisplayName(user) : undefined,
      details,
    });
  } catch {
    /* ignore */
  }
}

async function loadSprintForOrg(sprintId: string, organizationId: mongoose.Types.ObjectId) {
  if (!mongoose.Types.ObjectId.isValid(sprintId)) return null;
  return (Sprint as any).findOne({ _id: sprintId, organizationId }).lean();
}

async function loadSprintDocForOrg(sprintId: string, organizationId: mongoose.Types.ObjectId) {
  if (!mongoose.Types.ObjectId.isValid(sprintId)) return null;
  return (Sprint as any).findOne({ _id: sprintId, organizationId });
}

async function countOpenSprints(organizationId: string | mongoose.Types.ObjectId): Promise<number> {
  return Sprint.countDocuments({
    organizationId,
    status: { $in: ["ACTIVE", "PLANNED"] },
  });
}

export const getSprints: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const filter: Record<string, unknown> = { organizationId: ctx.org._id };
    const projectId =
      typeof req.query.projectId === "string" && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : null;

    if (projectId) {
      if (!mongoose.Types.ObjectId.isValid(projectId)) {
        return res.status(400).json({ error: "Invalid projectId" });
      }
      const oid = new mongoose.Types.ObjectId(projectId);
      // Org-wide (no projects) OR linked via projectId / projectIds
      filter.$or = [
        { projectId: oid },
        { projectIds: oid },
        {
          $and: [
            { $or: [{ projectId: null }, { projectId: { $exists: false } }] },
            { $or: [{ projectIds: { $exists: false } }, { projectIds: { $size: 0 } }] },
          ],
        },
      ];
    }

    const sprints = await (Sprint as any).find(filter).sort({ createdAt: -1 }).lean();

    res.json({ sprints: sprints.map(formatSprint) });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch sprints" });
  }
};

export const getSprintById: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const sprint = await loadSprintForOrg(req.params.id, ctx.org._id);
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });

    res.json(formatSprint(sprint));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch sprint" });
  }
};

export const createSprint: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (!assertModule(ctx, res, "sprints")) return;

    const organizationId = ctx.org._id.toString();
    const limits = getEffectiveLimits(ctx.org);
    const openCount = await countOpenSprints(organizationId);
    if (openCount >= limits.maxActiveSprints) {
      return gateError(
        res,
        "sprint_limit",
        `Starter includes ${limits.maxActiveSprints} open sprints (planned or active) for free. Complete or delete one, or upgrade for more.`,
        { maxActiveSprints: limits.maxActiveSprints }
      );
    }

    const data = sprintSchema.parse(req.body);
    const projectCheck = await validateOrgProjectId(data.projectId, organizationId);
    if (!projectCheck.ok) return res.status(400).json({ error: projectCheck.error });

    let projectIds: mongoose.Types.ObjectId[] = [];
    if (data.projectIds !== undefined) {
      const multi = await validateProjectIdsList(data.projectIds, organizationId);
      if (!multi.ok) return res.status(400).json({ error: multi.error });
      projectIds = multi.ids;
    } else if (projectCheck.projectId) {
      projectIds = [new mongoose.Types.ObjectId(projectCheck.projectId)];
    }

    const sprint = await (Sprint as any).create({
      name: data.name,
      goal: data.goal,
      startDate: data.startDate,
      endDate: data.endDate,
      status: data.status,
      projectId: projectCheck.projectId
        ? new mongoose.Types.ObjectId(projectCheck.projectId)
        : projectIds[0] || null,
      projectIds,
      capacityPoints: data.capacityPoints ?? null,
      organizationId,
    });
    broadcastSprintUpdated(organizationId);
    await logSprintActivity(req, organizationId, "sprint_created", {
      sprintId: sprint._id.toString(),
      name: sprint.name,
    });
    res.status(201).json(sprint.toJSON());
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Failed to create sprint" });
  }
};

export const updateSprint: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (!assertModule(ctx, res, "sprints")) return;

    const data = sprintSchema.partial().parse(req.body);
    const sprint = await loadSprintDocForOrg(req.params.id, ctx.org._id);
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });

    const $set: Record<string, unknown> = { ...data };
    if (data.projectId !== undefined) {
      const projectCheck = await validateOrgProjectId(data.projectId, ctx.org._id);
      if (!projectCheck.ok) return res.status(400).json({ error: projectCheck.error });
      $set.projectId = projectCheck.projectId;
    }
    if (data.projectIds !== undefined) {
      const multi = await validateProjectIdsList(data.projectIds, ctx.org._id);
      if (!multi.ok) return res.status(400).json({ error: multi.error });
      $set.projectIds = multi.ids;
      if (data.projectId === undefined) {
        $set.projectId = multi.ids[0] || null;
      }
    }
    if (data.capacityPoints !== undefined) {
      $set.capacityPoints = data.capacityPoints;
    }

    const updated = await (Sprint as any)
      .findOneAndUpdate(
        { _id: req.params.id, organizationId: ctx.org._id },
        { $set },
        { new: true }
      )
      .lean();

    if (!updated) return res.status(404).json({ error: "Sprint not found" });
    broadcastSprintUpdated(ctx.org._id);
    await logSprintActivity(req, ctx.org._id, "sprint_updated", {
      sprintId: req.params.id,
      name: updated.name,
    });
    res.json(formatSprint(updated));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Failed to update sprint" });
  }
};

export const startSprint: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (!assertModule(ctx, res, "sprints")) return;

    const organizationId = ctx.org._id;
    const limits = getEffectiveLimits(ctx.org);
    const activeCount = await Sprint.countDocuments({
      organizationId,
      status: "ACTIVE",
    });
    if (activeCount >= limits.maxActiveSprints) {
      const sprint = await loadSprintForOrg(req.params.id, organizationId);
      if (!sprint || sprint.status !== "ACTIVE") {
        return gateError(
          res,
          "sprint_limit",
          `Your plan allows ${limits.maxActiveSprints} open sprint(s). Upgrade to run more.`,
          { maxActiveSprints: limits.maxActiveSprints }
        );
      }
    }

    const activeSprint = await (Sprint as any).findOne({
      status: "ACTIVE",
      organizationId,
    });
    if (activeSprint && activeSprint._id.toString() !== req.params.id) {
      return res.status(400).json({ error: "Another sprint is already active. Complete it first." });
    }

    const sprint = await loadSprintDocForOrg(req.params.id, organizationId);
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });

    const updated = await (Sprint as any)
      .findOneAndUpdate(
        { _id: req.params.id, organizationId },
        { status: "ACTIVE", startDate: new Date() },
        { new: true }
      )
      .lean();

    if (!updated) return res.status(404).json({ error: "Sprint not found" });
    broadcastSprintUpdated(organizationId);
    await logSprintActivity(req, organizationId, "sprint_started", {
      sprintId: req.params.id,
      name: updated.name,
    });
    res.json(formatSprint(updated));
  } catch (error) {
    res.status(500).json({ error: "Failed to start sprint" });
  }
};

export const completeSprint: RequestHandler = async (req, res) => {
  const { resolution, nextSprintId, retrospective } = req.body; // resolution: 'backlog' | 'next_sprint'
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (!assertModule(ctx, res, "sprints")) return;

    const limits = getEffectiveLimits(ctx.org);
    if (!limits.canCompleteSprint) {
      return gateError(
        res,
        "sprint_complete_locked",
        "Complete sprint is not available on your plan. Upgrade to Team to finish sprints and start the next one.",
        { plan: ctx.org.subscription?.plan }
      );
    }

    const organizationId = ctx.org._id;
    const sprint = await loadSprintDocForOrg(req.params.id, organizationId);
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });

    let targetSprintId = nextSprintId as string | undefined;
    let finalResolution = resolution as string | undefined;

    if (targetSprintId) {
      const target = await loadSprintForOrg(targetSprintId, organizationId);
      if (!target) {
        return res.status(400).json({ error: "Next sprint not found in your organization" });
      }
    }

    if (!finalResolution || (finalResolution === "next_sprint" && !targetSprintId)) {
      const nextSprint = await (Sprint as any)
        .findOne({
          _id: { $ne: req.params.id },
          organizationId,
          status: { $in: ["ACTIVE", "PLANNED"] },
        })
        .sort({ startDate: 1, createdAt: 1 });

      if (nextSprint) {
        targetSprintId = nextSprint._id.toString();
        finalResolution = "next_sprint";
      } else {
        finalResolution = "backlog";
      }
    }

    // Snapshot metrics BEFORE moving incomplete tasks off the sprint.
    const sprintTasks = await (Task as any)
      .find({ sprintId: req.params.id, organizationId })
      .select("status storyPoints")
      .lean();

    const completedAt = new Date();
    const metrics = buildSprintMetricsSnapshot(sprintTasks, { completedAt });

    if (finalResolution === "backlog") {
      await (Task as any).updateMany(
        { sprintId: req.params.id, organizationId, status: { $ne: "done" } },
        { $set: { sprintId: null } }
      );
    } else if (finalResolution === "next_sprint" && targetSprintId) {
      await (Task as any).updateMany(
        { sprintId: req.params.id, organizationId, status: { $ne: "done" } },
        { $set: { sprintId: targetSprintId } }
      );
    }

    // Done tasks stay on this sprint for historical attribution.
    sprint.status = "COMPLETED";
    sprint.endDate = completedAt;
    sprint.metrics = {
      committedPoints: metrics.committedPoints,
      completedPoints: metrics.completedPoints,
      carryOverCount: metrics.carryOverCount,
      carryOverPoints: metrics.carryOverPoints,
      completedAt,
    };
    if (typeof retrospective === "string") {
      sprint.retrospective = retrospective.trim().slice(0, 5000);
    }
    await sprint.save();

    const saved = sprint.toObject ? sprint.toObject() : sprint;
    broadcastSprintUpdated(organizationId);
    broadcastTaskUpdated(organizationId);
    await logSprintActivity(req, organizationId, "sprint_completed", {
      sprintId: req.params.id,
      name: sprint.name,
      resolution: finalResolution,
      completedPoints: metrics.completedPoints,
      carryOverCount: metrics.carryOverCount,
    });
    res.json({
      message: "Sprint completed successfully",
      ...formatSprint(saved),
      resolution: finalResolution,
      nextSprintId: targetSprintId || null,
    });
  } catch (error) {
    console.error("[sprints] complete failed:", error);
    res.status(500).json({ error: "Failed to complete sprint" });
  }
};

export const getBurndown: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const sprint = await loadSprintForOrg(req.params.id, ctx.org._id);
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });

    if (!sprint.startDate || !sprint.endDate) {
      return res.json({
        days: [],
        initialPoints: 0,
        currentRemaining: null,
        caption: "Set sprint start and end dates to see burndown.",
        limitations: [],
      });
    }

    const sprintId = req.params.id;
    const history = await (TaskHistory as any)
      .find({
        organizationId: ctx.org._id,
        $or: [
          { sprintId },
          { action: "SPRINT_CHANGE", toValue: sprintId },
          { action: "SPRINT_CHANGE", fromValue: sprintId },
        ],
      })
      .sort({ timestamp: 1 })
      .lean();

    const historyTaskIds = [
      ...new Set(
        (history as any[])
          .map((h) => h.taskId?.toString?.() || String(h.taskId))
          .filter(Boolean)
      ),
    ];

    const tasksOnSprint = await (Task as any)
      .find({ sprintId, organizationId: ctx.org._id })
      .select("_id storyPoints status sprintId")
      .lean();

    const orphanIds = historyTaskIds.filter(
      (id) => !(tasksOnSprint as any[]).some((t) => t._id.toString() === id)
    );

    const orphanTasks =
      orphanIds.length > 0
        ? await (Task as any)
            .find({ _id: { $in: orphanIds }, organizationId: ctx.org._id })
            .select("_id storyPoints status sprintId")
            .lean()
        : [];

    const taskSeeds = [...tasksOnSprint, ...orphanTasks].map((t: any) => ({
      id: t._id.toString(),
      storyPoints: t.storyPoints,
      status: t.status,
      sprintId: t.sprintId ? t.sprintId.toString() : null,
    }));

    const freezeAt =
      sprint.status === "COMPLETED"
        ? sprint.metrics?.completedAt || sprint.endDate
        : null;

    const committedBaseline =
      sprint.metrics?.committedPoints != null ? Number(sprint.metrics.committedPoints) : null;

    const series = computeBurndownSeries({
      sprintId,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
      freezeAt,
      committedBaseline,
      tasks: taskSeeds,
      history: (history as any[]).map((h) => ({
        taskId: h.taskId?.toString?.() || String(h.taskId),
        action: h.action,
        fromValue: h.fromValue,
        toValue: h.toValue,
        timestamp: h.timestamp,
      })),
    });

    res.json(series);
  } catch (error) {
    console.error("[sprints] burndown failed:", error);
    res.status(500).json({ error: "Failed to calculate burndown" });
  }
};

/** Burnup: cumulative completed vs scope total over sprint dates (AGILE-P2-004). */
export const getBurnup: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const sprint = await loadSprintForOrg(req.params.id, ctx.org._id);
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });

    if (!sprint.startDate || !sprint.endDate) {
      return res.json({
        days: [],
        caption: "Set sprint start and end dates to see burnup.",
      });
    }

    // Reuse burndown series — remaining + initial implies completed & scope
    const sprintId = req.params.id;
    const history = await (TaskHistory as any)
      .find({
        organizationId: ctx.org._id,
        $or: [
          { sprintId },
          { action: "SPRINT_CHANGE", toValue: sprintId },
          { action: "SPRINT_CHANGE", fromValue: sprintId },
        ],
      })
      .sort({ timestamp: 1 })
      .lean();

    const historyTaskIds = [
      ...new Set(
        (history as any[])
          .map((h) => h.taskId?.toString?.() || String(h.taskId))
          .filter(Boolean)
      ),
    ];

    const tasksOnSprint = await (Task as any)
      .find({ sprintId, organizationId: ctx.org._id })
      .select("_id storyPoints status sprintId")
      .lean();

    const orphanIds = historyTaskIds.filter(
      (id) => !(tasksOnSprint as any[]).some((t) => t._id.toString() === id)
    );
    const orphanTasks =
      orphanIds.length > 0
        ? await (Task as any)
            .find({ _id: { $in: orphanIds }, organizationId: ctx.org._id })
            .select("_id storyPoints status sprintId")
            .lean()
        : [];

    const taskSeeds = [...tasksOnSprint, ...orphanTasks].map((t: any) => ({
      id: t._id.toString(),
      storyPoints: t.storyPoints,
      status: t.status,
      sprintId: t.sprintId ? t.sprintId.toString() : null,
    }));

    const freezeAt =
      sprint.status === "COMPLETED"
        ? sprint.metrics?.completedAt || sprint.endDate
        : null;
    const committedBaseline =
      sprint.metrics?.committedPoints != null ? Number(sprint.metrics.committedPoints) : null;

    const series = computeBurndownSeries({
      sprintId,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
      freezeAt,
      committedBaseline,
      tasks: taskSeeds,
      history: (history as any[]).map((h) => ({
        taskId: h.taskId?.toString?.() || String(h.taskId),
        action: h.action,
        fromValue: h.fromValue,
        toValue: h.toValue,
        timestamp: h.timestamp,
      })),
    });

    const days = (series.days || []).map((d: any) => {
      const remaining = Number(d.remainingPoints ?? 0);
      const idealRemaining = Number(d.idealPoints ?? 0);
      const scope = Number(series.initialPoints ?? remaining);
      const completed =
        d.remainingPoints == null ? null : Math.max(0, scope - remaining);
      return {
        date: d.date,
        scopeTotal: scope,
        completedCumulative: completed,
        idealCompleted: Math.max(0, scope - idealRemaining),
      };
    });

    res.json({
      days,
      caption: "Burnup: completed points vs sprint scope over time.",
      initialPoints: series.initialPoints,
    });
  } catch (error) {
    console.error("[sprints] burnup failed:", error);
    res.status(500).json({ error: "Failed to calculate burnup" });
  }
};

export const deleteSprint: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (!assertModule(ctx, res, "sprints")) return;

    const organizationId = ctx.org._id;
    const sprint = await loadSprintDocForOrg(req.params.id, organizationId);
    if (!sprint) return res.status(404).json({ error: "Sprint not found" });

    await (Task as any).updateMany(
      { sprintId: req.params.id, organizationId },
      { $set: { sprintId: null } }
    );
    await (Sprint as any).deleteOne({ _id: req.params.id, organizationId });

    broadcastSprintUpdated(organizationId);
    broadcastTaskUpdated(organizationId);
    await logSprintActivity(req, organizationId, "sprint_deleted", {
      sprintId: req.params.id,
      name: sprint.name,
    });
    res.json({ message: "Sprint deleted successfully" });
  } catch (error) {
    console.error("[sprints] deleteSprint error:", error);
    res.status(500).json({ error: "Failed to delete sprint" });
  }
};
