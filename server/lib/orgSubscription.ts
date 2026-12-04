import mongoose from "mongoose";
import {
  getPlanConfig,
  getNewOrganizationBillingFields,
  PlanId,
} from "../constants/plans";
import { getAccessFlags } from "./subscriptionAccess";
import { Organization, User } from "../models";

export async function ensureOrganizationBilling(org: any): Promise<any> {
  const defaults = getNewOrganizationBillingFields();
  let changed = false;

  if (!org.subscription?.plan) {
    org.subscription = { ...defaults.subscription };
    changed = true;
  } else {
    const plan = getPlanConfig(org.subscription.plan as PlanId);
    if (!org.subscription.limits?.storageBytes) {
      org.subscription.limits = { ...plan.limits, modules: [...plan.limits.modules] };
      org.subscription.seatLimit = org.subscription.seatLimit ?? plan.seatLimit;
      changed = true;
    } else {
      if (org.subscription.limits.maxActiveSprints == null) {
        org.subscription.limits.maxActiveSprints = plan.limits.maxActiveSprints;
        changed = true;
      }
      if (org.subscription.limits.canCompleteSprint == null) {
        org.subscription.limits.canCompleteSprint = plan.limits.canCompleteSprint;
        changed = true;
      }
      // Keep Starter sprint gates in sync with plan template (access already uses plan limits)
      if (
        plan.plan === "starter" &&
        (org.subscription.limits.maxActiveSprints !== plan.limits.maxActiveSprints ||
          org.subscription.limits.canCompleteSprint !== plan.limits.canCompleteSprint)
      ) {
        org.subscription.limits.maxActiveSprints = plan.limits.maxActiveSprints;
        org.subscription.limits.canCompleteSprint = plan.limits.canCompleteSprint;
        changed = true;
      }
      if (
        plan.plan === "starter" &&
        !org.subscription.limits.modules?.includes("sprints")
      ) {
        org.subscription.limits.modules = [...plan.limits.modules];
        changed = true;
      }
      // Teams must always be available (invite gated separately by seats/status)
      const modules: string[] = org.subscription.limits.modules ?? [];
      if (!modules.includes("teams")) {
        org.subscription.limits.modules = [...modules, "teams"];
        changed = true;
      }
    }
    if (!org.subscription.status) {
      org.subscription.status = "active";
      changed = true;
    }
  }

  if (!org.usage) {
    org.usage = { ...defaults.usage };
    changed = true;
  } else {
    if (org.usage.storageUsedBytes == null) {
      org.usage.storageUsedBytes = 0;
      changed = true;
    }
    if (org.usage.videoMinutesUsed == null) {
      org.usage.videoMinutesUsed = 0;
      changed = true;
    }
    if (org.usage.seatCount == null) {
      org.usage.seatCount = 1;
      changed = true;
    }
  }

  if (changed && typeof org.save === "function") {
    await org.save();
  }

  return org;
}

export async function syncOrganizationSeatCount(
  organizationId: mongoose.Types.ObjectId | string
): Promise<number> {
  const orgId =
    typeof organizationId === "string"
      ? new mongoose.Types.ObjectId(organizationId)
      : organizationId;

  const count = await User.countDocuments({ organizationId: orgId });
  await Organization.updateOne(
    { _id: orgId },
    { $set: { "usage.seatCount": count } }
  );

  try {
    const { syncStripeSubscriptionQuantity } = await import("./stripeBilling");
    await syncStripeSubscriptionQuantity(organizationId, count);
  } catch (err) {
    console.error("[billing] Stripe seat quantity sync failed:", err);
  }

  return count;
}

export function applyPlanToOrganization(org: any, planId: PlanId): void {
  const plan = getPlanConfig(planId);
  if (!org.subscription) {
    org.subscription = getNewOrganizationBillingFields().subscription;
  }
  org.subscription.plan = plan.plan;
  org.subscription.seatLimit = plan.seatLimit;
  org.subscription.limits = {
    ...plan.limits,
    modules: [...plan.limits.modules],
    maxActiveSprints: plan.limits.maxActiveSprints,
    canCompleteSprint: plan.limits.canCompleteSprint,
  };
}

export function formatBillingResponse(org: any) {
  const sub = org.subscription ?? getNewOrganizationBillingFields().subscription;
  const usage = org.usage ?? getNewOrganizationBillingFields().usage;
  const storageLimit = sub.limits?.storageBytes ?? 0;
  const storageUsed = usage.storageUsedBytes ?? 0;

  return {
    organizationId: org._id?.toString() ?? org.id,
    organizationName: org.name,
    subscription: {
      plan: sub.plan,
      status: sub.status,
      seatLimit: sub.seatLimit,
      limits: sub.limits,
      trialEndsAt: sub.trialEndsAt ?? null,
      currentPeriodEnd: sub.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: Boolean(sub.cancelAtPeriodEnd),
      cancelAt: sub.cancelAt ?? null,
      hasStripeSubscription: Boolean(
        sub.stripeSubscriptionId &&
          (sub.plan === "team" || sub.plan === "business") &&
          ["active", "past_due", "trialing"].includes(sub.status ?? "")
      ),
      hasScheduledCancellation: Boolean(
        sub.cancelAtPeriodEnd && (sub.cancelAt || sub.currentPeriodEnd)
      ),
    },
    usage: {
      storageUsedBytes: storageUsed,
      storageLimitBytes: storageLimit,
      storageUsedPercent:
        storageLimit > 0
          ? Math.min(100, Math.round((storageUsed / storageLimit) * 10000) / 100)
          : 0,
      videoMinutesUsed: usage.videoMinutesUsed ?? 0,
      videoMinutesLimit: sub.limits?.videoMinutesPerMonth ?? 0,
      seatCount: usage.seatCount ?? 0,
    },
    access: getAccessFlags(org),
  };
}
