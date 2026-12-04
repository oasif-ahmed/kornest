export type PlanId = "starter" | "team" | "business" | "enterprise";

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled";

/** Fallback default when platform settings have no trialLengthDays. */
export const TRIAL_LENGTH_DAYS = 45;
export const MIN_TRIAL_LENGTH_DAYS = 1;
export const MAX_TRIAL_LENGTH_DAYS = 365;

export interface PlanLimits {
  storageBytes: number;
  videoMinutesPerMonth: number;
  maxMeetingParticipants: number;
  maxRooms: number;
  modules: string[];
  /** Max concurrent ACTIVE + PLANNED sprints. */
  maxActiveSprints: number;
  canCompleteSprint: boolean;
}

export interface PlanConfig {
  plan: PlanId;
  seatLimit: number;
  limits: PlanLimits;
}

export const PLANS: Record<Exclude<PlanId, "enterprise">, PlanConfig> = {
  starter: {
    plan: "starter",
    seatLimit: 5,
    limits: {
      storageBytes: 524_288_000, // 500 MB
      videoMinutesPerMonth: 0,
      maxMeetingParticipants: 0,
      maxRooms: 0,
      // teams is always included — invite limits use seats + subscription status
      modules: ["tasks", "backlog", "dashboard", "sprints", "teams"],
      // 3 open (ACTIVE + PLANNED) sprints; full complete loop — upgrade pressure via count
      maxActiveSprints: 3,
      canCompleteSprint: true,
    },
  },
  team: {
    plan: "team",
    seatLimit: 50,
    limits: {
      storageBytes: 10_737_418_240, // 10 GB
      videoMinutesPerMonth: 500,
      maxMeetingParticipants: 10,
      maxRooms: 3,
      modules: [
        "tasks",
        "backlog",
        "dashboard",
        "sprints",
        "chat",
        "docs",
        "noticeboard",
        "reports",
        "rooms",
        "teams",
      ],
      maxActiveSprints: 50,
      canCompleteSprint: true,
    },
  },
  business: {
    plan: "business",
    seatLimit: 200,
    limits: {
      storageBytes: 53_687_091_200, // 50 GB
      videoMinutesPerMonth: 2000,
      maxMeetingParticipants: 25,
      maxRooms: 10,
      modules: [
        "tasks",
        "backlog",
        "dashboard",
        "sprints",
        "chat",
        "docs",
        "noticeboard",
        "reports",
        "rooms",
        "teams",
        "leave",
        "recording",
      ],
      maxActiveSprints: 50,
      canCompleteSprint: true,
    },
  },
};

export function getPlanConfig(planId: PlanId): PlanConfig {
  if (planId === "enterprise") {
    return {
      plan: "enterprise",
      seatLimit: 500,
      limits: {
        storageBytes: 107_374_182_400, // 100 GB default for enterprise
        videoMinutesPerMonth: 10_000,
        maxMeetingParticipants: 50,
        maxRooms: 50,
        modules: PLANS.business.limits.modules,
        maxActiveSprints: 50,
        canCompleteSprint: true,
      },
    };
  }
  return PLANS[planId];
}

/** New signups: Business trial lasting `trialLengthDays` (platform-configurable). */
export function getTrialOrganizationBillingFields(
  trialLengthDays: number = TRIAL_LENGTH_DAYS
) {
  const business = PLANS.business;
  const parsed = Math.floor(Number(trialLengthDays));
  const days = Number.isFinite(parsed)
    ? Math.max(MIN_TRIAL_LENGTH_DAYS, Math.min(MAX_TRIAL_LENGTH_DAYS, parsed))
    : TRIAL_LENGTH_DAYS;
  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + days);

  return {
    subscription: {
      plan: business.plan,
      status: "trialing" as SubscriptionStatus,
      seatLimit: business.seatLimit,
      limits: { ...business.limits, modules: [...business.limits.modules] },
      trialEndsAt,
    },
    usage: {
      storageUsedBytes: 0,
      videoMinutesUsed: 0,
      seatCount: 1,
    },
  };
}

export function getNewOrganizationBillingFields() {
  const starter = PLANS.starter;
  return {
    subscription: {
      plan: starter.plan,
      status: "active" as SubscriptionStatus,
      seatLimit: starter.seatLimit,
      limits: { ...starter.limits, modules: [...starter.limits.modules] },
    },
    usage: {
      storageUsedBytes: 0,
      videoMinutesUsed: 0,
      seatCount: 1,
    },
  };
}
