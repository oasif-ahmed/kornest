import { RequestHandler } from "express";
import mongoose from "mongoose";
import { Task, TaskHistory, Sprint } from "../models";
import { requireOrgContext } from "../lib/featureGate";
import { requireOrgAdmin } from "../lib/orgAdminAuth";
import { computeFlowMetrics } from "../../shared/flowMetrics";
import { simulateThroughputForecast } from "../../shared/monteCarlo";
import { sprintCompletedPoints } from "../../shared/sprintMetrics";

function csvEscape(value: unknown): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Median cycle/lead time for done tasks in last N completed sprints (AGILE-P2-005). */
export const getFlowMetrics: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const lastN = Math.min(Math.max(parseInt(String(req.query.lastN || "6"), 10) || 6, 1), 20);

    const completedSprints = await (Sprint as any)
      .find({ organizationId: ctx.org._id, status: "COMPLETED" })
      .sort({ endDate: -1, createdAt: -1 })
      .limit(lastN)
      .select("_id")
      .lean();

    const sprintIds = completedSprints.map((s: any) => s._id);
    if (sprintIds.length === 0) {
      return res.json({
        sampleSize: 0,
        medianCycleDays: null,
        medianLeadDays: null,
        avgCycleDays: null,
        avgLeadDays: null,
        sprintSample: 0,
      });
    }

    const doneTasks = await (Task as any)
      .find({
        organizationId: ctx.org._id,
        status: "done",
        $or: [{ sprintId: { $in: sprintIds } }, { metrics: { $exists: false } }],
      })
      .select("_id createdAt status sprintId")
      .lean();

    const taskIds = doneTasks.map((t: any) => t._id);
    const history = await (TaskHistory as any)
      .find({
        organizationId: ctx.org._id,
        taskId: { $in: taskIds },
        action: "STATUS_CHANGE",
      })
      .select("taskId action fromValue toValue createdAt")
      .lean();

    const metrics = computeFlowMetrics(
      doneTasks.map((t: any) => ({
        id: t._id.toString(),
        createdAt: t.createdAt,
        status: t.status,
      })),
      history.map((h: any) => ({
        taskId: h.taskId?.toString?.() || String(h.taskId),
        action: h.action,
        fromValue: h.fromValue,
        toValue: h.toValue,
        createdAt: h.createdAt,
      }))
    );

    res.json({ ...metrics, sprintSample: sprintIds.length });
  } catch (error) {
    console.error("[reports] flow-metrics:", error);
    res.status(500).json({ error: "Failed to compute flow metrics" });
  }
};

/** Monte Carlo forecast from completed sprint velocities (AGILE-P3-004). */
export const getForecast: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const lastN = Math.min(Math.max(parseInt(String(req.query.lastN || "6"), 10) || 6, 1), 20);
    const remainingPoints = Math.max(
      0,
      parseFloat(String(req.query.remainingPoints ?? "0")) || 0
    );
    const projectId =
      typeof req.query.projectId === "string" && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : null;

    const sprintFilter: Record<string, unknown> = {
      organizationId: ctx.org._id,
      status: "COMPLETED",
    };
    if (projectId) {
      if (!mongoose.Types.ObjectId.isValid(projectId)) {
        return res.status(400).json({ error: "Invalid projectId" });
      }
      const oid = new mongoose.Types.ObjectId(projectId);
      sprintFilter.$or = [
        { projectId: oid },
        { projectIds: oid },
        { projectId: null },
        { projectId: { $exists: false } },
      ];
    }

    const completed = await (Sprint as any)
      .find(sprintFilter)
      .sort({ endDate: -1, createdAt: -1 })
      .limit(lastN)
      .lean();

    const historicalCompletedPoints = completed
      .map((s: any) => sprintCompletedPoints(s))
      .filter((n: number) => Number.isFinite(n));

    let sprintLengthDays = 14;
    const withDates = completed.find((s: any) => s.startDate && s.endDate);
    if (withDates) {
      const ms =
        new Date(withDates.endDate).getTime() - new Date(withDates.startDate).getTime();
      if (ms > 0) sprintLengthDays = Math.max(1, Math.round(ms / (24 * 60 * 60 * 1000)));
    }

    let remaining = remainingPoints;
    if (!Object.prototype.hasOwnProperty.call(req.query, "remainingPoints")) {
      const openFilter: Record<string, unknown> = {
        organizationId: ctx.org._id,
        status: { $ne: "done" },
      };
      if (projectId) openFilter.projectId = new mongoose.Types.ObjectId(projectId);
      const openTasks = await (Task as any).find(openFilter).select("storyPoints").lean();
      remaining = openTasks.reduce(
        (sum: number, t: any) => sum + (Number(t.storyPoints) || 0),
        0
      );
    }

    const forecast = simulateThroughputForecast({
      historicalCompletedPoints,
      remainingPoints: remaining,
      sprintLengthDays,
      trials: 5000,
    });

    res.json({
      ...forecast,
      remainingPoints: remaining,
      velocitySamples: historicalCompletedPoints,
    });
  } catch (error) {
    console.error("[reports] forecast:", error);
    res.status(500).json({ error: "Failed to compute forecast" });
  }
};

/** Compliance CSV of tasks (AGILE-P3-007). Admin only. */
export const exportTasksCsv: RequestHandler = async (req, res) => {
  try {
    const admin = await requireOrgAdmin(req, res);
    if (!admin) return;
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const projectId =
      typeof req.query.projectId === "string" && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : null;
    const from = typeof req.query.from === "string" ? new Date(req.query.from) : null;
    const to = typeof req.query.to === "string" ? new Date(req.query.to) : null;

    const filter: Record<string, unknown> = { organizationId: ctx.org._id };
    if (projectId) {
      if (!mongoose.Types.ObjectId.isValid(projectId)) {
        return res.status(400).json({ error: "Invalid projectId" });
      }
      filter.projectId = new mongoose.Types.ObjectId(projectId);
    }
    if (from && !Number.isNaN(from.getTime())) {
      filter.createdAt = { ...(filter.createdAt as object), $gte: from };
    }
    if (to && !Number.isNaN(to.getTime())) {
      filter.createdAt = { ...(filter.createdAt as object), $lte: to };
    }

    const [tasks, sprints] = await Promise.all([
      (Task as any)
        .find(filter)
        .select(
          "title type status priority storyPoints sprintId projectId assignees labels isBlocked createdAt updatedAt"
        )
        .lean(),
      (Sprint as any).find({ organizationId: ctx.org._id }).select("name").lean(),
    ]);

    const sprintName = new Map(
      sprints.map((s: any) => [s._id.toString(), s.name as string])
    );

    const header = [
      "taskId",
      "title",
      "type",
      "status",
      "priority",
      "storyPoints",
      "sprint",
      "projectId",
      "assignees",
      "isBlocked",
      "createdAt",
      "updatedAt",
    ];
    const lines = [header.join(",")];
    for (const t of tasks) {
      const id = t._id.toString();
      lines.push(
        [
          csvEscape(id),
          csvEscape(t.title),
          csvEscape(t.type),
          csvEscape(t.status),
          csvEscape(t.priority),
          csvEscape(t.storyPoints ?? 0),
          csvEscape(t.sprintId ? sprintName.get(t.sprintId.toString()) || t.sprintId : ""),
          csvEscape(t.projectId?.toString?.() || ""),
          csvEscape((t.assignees || []).join(";")),
          csvEscape(t.isBlocked ? "true" : "false"),
          csvEscape(t.createdAt ? new Date(t.createdAt).toISOString() : ""),
          csvEscape(t.updatedAt ? new Date(t.updatedAt).toISOString() : ""),
        ].join(",")
      );
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="kornest-tasks-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(lines.join("\n"));
  } catch (error) {
    console.error("[reports] export csv:", error);
    res.status(500).json({ error: "Failed to export tasks" });
  }
};

/**
 * Escaped defects: bugs created after a sprint completed (AGILE-P3-007).
 * Heuristic — bugs opened within 30 days after sprint metrics.completedAt.
 */
export const getEscapedDefects: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const lastN = Math.min(Math.max(parseInt(String(req.query.lastN || "6"), 10) || 6, 1), 20);
    const projectId =
      typeof req.query.projectId === "string" && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : null;

    const sprintFilter: Record<string, unknown> = {
      organizationId: ctx.org._id,
      status: "COMPLETED",
      "metrics.completedAt": { $exists: true },
    };
    if (projectId && mongoose.Types.ObjectId.isValid(projectId)) {
      const oid = new mongoose.Types.ObjectId(projectId);
      sprintFilter.$or = [{ projectId: oid }, { projectIds: oid }];
    }

    const completed = await (Sprint as any)
      .find(sprintFilter)
      .sort({ "metrics.completedAt": -1 })
      .limit(lastN)
      .lean();

    const items: {
      bugId: string;
      title: string;
      detectedAt: string;
      relatedSprintId: string;
      relatedSprintName: string;
      daysAfterComplete: number;
    }[] = [];

    for (const sprint of completed) {
      const completedAt = new Date(sprint.metrics?.completedAt || sprint.endDate);
      if (Number.isNaN(completedAt.getTime())) continue;
      const windowEnd = new Date(completedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

      const bugFilter: Record<string, unknown> = {
        organizationId: ctx.org._id,
        type: "bug",
        createdAt: { $gt: completedAt, $lte: windowEnd },
      };
      if (sprint.projectId) {
        bugFilter.projectId = sprint.projectId;
      }

      const bugs = await (Task as any)
        .find(bugFilter)
        .select("title createdAt")
        .limit(100)
        .lean();

      for (const bug of bugs) {
        const detectedAt = new Date(bug.createdAt);
        const daysAfterComplete = Math.max(
          0,
          Math.round((detectedAt.getTime() - completedAt.getTime()) / (24 * 60 * 60 * 1000))
        );
        items.push({
          bugId: bug._id.toString(),
          title: bug.title,
          detectedAt: detectedAt.toISOString(),
          relatedSprintId: sprint._id.toString(),
          relatedSprintName: sprint.name,
          daysAfterComplete,
        });
      }
    }

    items.sort((a, b) => b.detectedAt.localeCompare(a.detectedAt));

    res.json({
      count: items.length,
      items: items.slice(0, 200),
      sprintSample: completed.length,
      windowDays: 30,
    });
  } catch (error) {
    console.error("[reports] escaped-defects:", error);
    res.status(500).json({ error: "Failed to compute escaped defects" });
  }
};
