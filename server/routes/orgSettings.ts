import { RequestHandler } from "express";
import { z } from "zod";
import { Organization } from "../models";
import { requireOrgAdmin } from "../lib/orgAdminAuth";
import { requireOrgContext, assertWriteAccess } from "../lib/featureGate";
import { normalizeWipLimits } from "../../shared/wipLimits";
import { normalizeWorkflowStatuses } from "../../shared/workflow";
import { normalizeAutomationRules, MAX_AUTOMATION_RULES } from "../../shared/automationRules";
import { actorDisplayName, logOrgActivity } from "../lib/orgActivityLog";

function formatOrgSettings(org: any) {
  const settings = org.settings && typeof org.settings === "object" ? org.settings : {};
  return {
    wipLimits: normalizeWipLimits(settings.wipLimits),
    wipEnforce: settings.wipEnforce === true,
    swimlaneDefault: settings.swimlaneDefault || "none",
    automation: {
      notifyOnStatusChange: settings.automation?.notifyOnStatusChange !== false,
      assignOnReview: settings.automation?.assignOnReview === true,
    },
    automationRules: normalizeAutomationRules(settings.automationRules),
    workflow: {
      statuses: normalizeWorkflowStatuses(settings.workflow?.statuses),
    },
    sprintTemplate: {
      durationDays: Number(settings.sprintTemplate?.durationDays) || 14,
      defaultGoal: settings.sprintTemplate?.defaultGoal || "",
    },
  };
}

/** Any org member can read board settings. */
export const getOrgAgileSettings: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    const org = await (Organization as any).findById(ctx.org._id).lean();
    if (!org) return res.status(404).json({ error: "Organization not found" });
    res.json(formatOrgSettings(org));
  } catch (error) {
    console.error("[org-settings] get:", error);
    res.status(500).json({ error: "Failed to fetch settings" });
  }
};

const patchSchema = z.object({
  wipLimits: z
    .object({
      todo: z.number().nullable().optional(),
      "in-progress": z.number().nullable().optional(),
      review: z.number().nullable().optional(),
      done: z.number().nullable().optional(),
    })
    .optional(),
  wipEnforce: z.boolean().optional(),
  swimlaneDefault: z.enum(["none", "assignee", "priority", "epic", "project"]).optional(),
  automation: z
    .object({
      notifyOnStatusChange: z.boolean().optional(),
      assignOnReview: z.boolean().optional(),
    })
    .optional(),
  automationRules: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name: z.string().min(1).max(80),
        enabled: z.boolean(),
        trigger: z.object({
          type: z.literal("status_change"),
          toStatus: z.string().optional(),
        }),
        actions: z
          .array(
            z.object({
              type: z.enum(["notify_assignees", "assign", "set_priority"]),
              userId: z.string().optional(),
              priority: z.enum(["low", "medium", "high"]).optional(),
            })
          )
          .min(1)
          .max(3),
      })
    )
    .max(MAX_AUTOMATION_RULES)
    .optional(),
  workflow: z
    .object({
      statuses: z
        .array(
          z.object({
            key: z.enum(["todo", "in-progress", "review", "done"]),
            label: z.string().min(1).max(40),
            visible: z.boolean().optional(),
          })
        )
        .optional(),
    })
    .optional(),
  sprintTemplate: z
    .object({
      durationDays: z.number().min(1).max(90).optional(),
      defaultGoal: z.string().max(500).optional(),
    })
    .optional(),
});

/** Admin/owner updates agile board settings (AGILE-P2 / P3). */
export const patchOrgAgileSettings: RequestHandler = async (req, res) => {
  try {
    const admin = await requireOrgAdmin(req, res);
    if (!admin) return;
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = patchSchema.parse(req.body);
    const org = await (Organization as any).findById(ctx.org._id);
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const settings = { ...(org.settings || {}) };
    if (data.wipLimits !== undefined) {
      settings.wipLimits = normalizeWipLimits({
        ...settings.wipLimits,
        ...data.wipLimits,
      });
    }
    if (data.wipEnforce !== undefined) settings.wipEnforce = data.wipEnforce;
    if (data.swimlaneDefault !== undefined) settings.swimlaneDefault = data.swimlaneDefault;
    if (data.automation !== undefined) {
      settings.automation = { ...(settings.automation || {}), ...data.automation };
    }
    if (data.automationRules !== undefined) {
      settings.automationRules = normalizeAutomationRules(data.automationRules);
    }
    if (data.workflow?.statuses !== undefined) {
      settings.workflow = {
        ...(settings.workflow || {}),
        statuses: normalizeWorkflowStatuses(data.workflow.statuses),
      };
    }
    if (data.sprintTemplate !== undefined) {
      settings.sprintTemplate = {
        ...(settings.sprintTemplate || {}),
        ...data.sprintTemplate,
      };
    }

    org.settings = settings;
    org.markModified("settings");
    await org.save();

    void logOrgActivity({
      organizationId: ctx.org._id,
      action: "agile_settings_changed",
      actorUserId: admin.userId,
      actorEmail: admin.user.email,
      actorName: actorDisplayName(admin.user),
      details: { keys: Object.keys(data) },
    });

    res.json(formatOrgSettings(org.toObject ? org.toObject() : org));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[org-settings] patch:", error);
    res.status(500).json({ error: "Failed to update settings" });
  }
};
