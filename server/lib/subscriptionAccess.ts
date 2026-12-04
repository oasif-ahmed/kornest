import {
  getPlanConfig,
  PlanId,
  TRIAL_LENGTH_DAYS,
  MIN_TRIAL_LENGTH_DAYS,
  MAX_TRIAL_LENGTH_DAYS,
} from "../constants/plans";

export const TRIAL_GRACE_DAYS = 7;
export { TRIAL_LENGTH_DAYS, MIN_TRIAL_LENGTH_DAYS, MAX_TRIAL_LENGTH_DAYS };

export function getEffectiveLimits(org: any) {
  const planId = (org.subscription?.plan ?? "starter") as PlanId;
  const plan = getPlanConfig(planId);
  const stored = org.subscription?.limits ?? {};
  return {
    ...plan.limits,
    modules: stored.modules?.length ? stored.modules : plan.limits.modules,
    maxActiveSprints: plan.limits.maxActiveSprints,
    canCompleteSprint: plan.limits.canCompleteSprint,
  };
}

export function hasModule(org: any, module: string): boolean {
  return getEffectiveLimits(org).modules.includes(module);
}

export function isTrialGraceReadOnly(org: any): boolean {
  const sub = org.subscription ?? {};
  if (sub.status !== "trialing" || !sub.trialEndsAt) return false;
  const trialEnd = new Date(sub.trialEndsAt);
  const now = new Date();
  if (now <= trialEnd) return false;
  const graceEnd = new Date(trialEnd);
  graceEnd.setDate(graceEnd.getDate() + TRIAL_GRACE_DAYS);
  return now <= graceEnd;
}

export function isReadOnlyOrg(org: any): boolean {
  if (org.subscription?.status === "past_due") return true;
  return isTrialGraceReadOnly(org);
}

export function getAccessFlags(org: any) {
  const limits = getEffectiveLimits(org);
  return {
    modules: limits.modules,
    maxActiveSprints: limits.maxActiveSprints,
    canCompleteSprint: limits.canCompleteSprint,
    isReadOnly: isReadOnlyOrg(org),
    isTrialGraceReadOnly: isTrialGraceReadOnly(org),
    plan: org.subscription?.plan ?? "starter",
    status: org.subscription?.status ?? "active",
    trialEndsAt: org.subscription?.trialEndsAt ?? null,
  };
}
