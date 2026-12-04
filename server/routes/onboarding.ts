import { RequestHandler } from "express";
import { z } from "zod";
import { getUserFromReq } from "../lib/requestAuth";
import { isDevOnboardingResetAllowed } from "../lib/devEnvironment";
import { Organization } from "../models";
import {
  ONBOARDING_CORE_STEPS,
  ONBOARDING_OPTIONAL_STEPS,
  OnboardingProgress,
  OnboardingStep,
} from "../../shared/onboarding";

const ALL_STEPS = [...ONBOARDING_CORE_STEPS, ...ONBOARDING_OPTIONAL_STEPS, "done"];

const defaultProgress = (): OnboardingProgress => ({
  currentStep: "welcome",
  completedSteps: [],
  dismissedAt: null,
  createdTaskIds: [],
  createdSprintId: null,
  sampleTasksUsed: false,
});

function normalizeProgress(raw: any): OnboardingProgress {
  const base = defaultProgress();
  if (!raw || typeof raw !== "object") return base;

  const currentStep = ALL_STEPS.includes(raw.currentStep) ? raw.currentStep : base.currentStep;

  return {
    currentStep: currentStep as OnboardingStep,
    completedSteps: Array.isArray(raw.completedSteps)
      ? raw.completedSteps.filter((s: unknown) => typeof s === "string")
      : [],
    dismissedAt: raw.dismissedAt ? new Date(raw.dismissedAt).toISOString() : null,
    createdTaskIds: Array.isArray(raw.createdTaskIds)
      ? raw.createdTaskIds.filter((s: unknown) => typeof s === "string")
      : [],
    createdSprintId: typeof raw.createdSprintId === "string" ? raw.createdSprintId : null,
    sampleTasksUsed: Boolean(raw.sampleTasksUsed),
  };
}

/** Legacy orgs without explicit flag: still incomplete if clearly a new workspace. */
function isOnboardingComplete(org: any): boolean {
  if (org.onboardingCompleted === true) return true;
  if (org.onboardingCompleted === false) return false;

  const seatCount = org.usage?.seatCount ?? 1;
  const createdAt = org.createdAt ? new Date(org.createdAt) : null;
  if (seatCount <= 1 && createdAt) {
    const ageDays = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays <= 30) return false;
  }

  return true;
}

async function ensureOnboardingFlag(org: any): Promise<void> {
  if (org.onboardingCompleted === true || org.onboardingCompleted === false) return;
  if (!isOnboardingComplete(org)) {
    org.onboardingCompleted = false;
    if (!org.onboardingProgress?.currentStep) {
      org.onboardingProgress = {
        currentStep: "welcome",
        completedSteps: [],
        createdTaskIds: [],
        sampleTasksUsed: false,
      };
    }
    await org.save();
  }
}

function formatOnboardingResponse(org: any, isOwner: boolean) {
  const completed = isOwner ? isOnboardingComplete(org) : true;
  return {
    completed,
    isOwner,
    progress: completed
      ? { ...defaultProgress(), currentStep: "done" as OnboardingStep, completedSteps: [...ALL_STEPS] }
      : normalizeProgress(org.onboardingProgress),
  };
}

const patchSchema = z.object({
  currentStep: z.enum(ALL_STEPS as [string, ...string[]]).optional(),
  completeStep: z.enum(ALL_STEPS as [string, ...string[]]).optional(),
  dismissed: z.boolean().optional(),
  resume: z.boolean().optional(),
  markCompleted: z.boolean().optional(),
  createdTaskIds: z.array(z.string()).optional(),
  createdSprintId: z.string().nullable().optional(),
  sampleTasksUsed: z.boolean().optional(),
});

export const getOnboarding: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const org = await (Organization as any).findById(user.organizationId);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    const isOwner = user.role === "owner";
    if (isOwner) {
      await ensureOnboardingFlag(org);
    }

    res.json(formatOnboardingResponse(org, isOwner));
  } catch (error) {
    console.error("[onboarding] getOnboarding error:", error);
    res.status(500).json({ error: "Failed to fetch onboarding state" });
  }
};

export const patchOnboarding: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (user.role !== "owner") {
      return res.status(403).json({ error: "Only the organization owner can update onboarding" });
    }

    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid onboarding payload" });
    }

    const org = await (Organization as any).findById(user.organizationId);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    if (isOnboardingComplete(org) && !parsed.data.resume) {
      return res.json(formatOnboardingResponse(org, true));
    }

    const progress = normalizeProgress(org.onboardingProgress);
    const data = parsed.data;

    if (data.resume) {
      progress.dismissedAt = null;
    }

    if (data.dismissed) {
      progress.dismissedAt = new Date().toISOString();
    }

    if (data.currentStep) {
      progress.currentStep = data.currentStep as OnboardingStep;
    }

    if (data.completeStep) {
      if (!progress.completedSteps.includes(data.completeStep)) {
        progress.completedSteps.push(data.completeStep);
      }
    }

    if (data.createdTaskIds) {
      progress.createdTaskIds = data.createdTaskIds;
    }

    if (data.createdSprintId !== undefined) {
      progress.createdSprintId = data.createdSprintId;
    }

    if (data.sampleTasksUsed !== undefined) {
      progress.sampleTasksUsed = data.sampleTasksUsed;
    }

    org.onboardingProgress = progress as any;

    if (data.markCompleted) {
      org.onboardingCompleted = true;
      progress.currentStep = "done";
      progress.dismissedAt = null;
      org.onboardingProgress = progress as any;
    } else if (org.onboardingCompleted !== false) {
      org.onboardingCompleted = false;
    }

    await org.save();

    res.json(formatOnboardingResponse(org, true));
  } catch (error) {
    console.error("[onboarding] patchOnboarding error:", error);
    res.status(500).json({ error: "Failed to update onboarding" });
  }
};

/** Dev-only: reset org onboarding to step 1 (owner testing). */
export const resetOnboarding: RequestHandler = async (req, res) => {
  try {
    if (!isDevOnboardingResetAllowed()) {
      return res.status(404).json({ error: "Not found" });
    }

    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (user.role !== "owner") {
      return res.status(403).json({ error: "Only the organization owner can reset onboarding" });
    }

    const org = await (Organization as any).findById(user.organizationId);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    org.onboardingCompleted = false;
    org.onboardingProgress = {
      currentStep: "welcome",
      completedSteps: [],
      dismissedAt: undefined,
      createdTaskIds: [],
      createdSprintId: null,
      sampleTasksUsed: false,
    };
    await org.save();

    res.json(formatOnboardingResponse(org, true));
  } catch (error) {
    console.error("[onboarding] resetOnboarding error:", error);
    res.status(500).json({ error: "Failed to reset onboarding" });
  }
};
