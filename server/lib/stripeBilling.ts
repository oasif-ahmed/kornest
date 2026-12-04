import Stripe from "stripe";
import mongoose from "mongoose";
import { SubscriptionStatus } from "../constants/plans";
import { Organization, User } from "../models";
import { applyPlanToOrganization } from "./orgSubscription";
import { getStripe, isStripeConfigured } from "./stripe";
import { getStripePriceEnvValue } from "../../shared/stripeEnv";
import { getRuntimeEnvSuffix } from "../../shared/runtimeEnv";
import { EmailService } from "../services/EmailService";
import { logOrgActivity } from "./orgActivityLog";

export type BillingInterval = "monthly" | "annual";
export type PaidPlanId = "team" | "business";

const PRICE_ENV_KEYS: Record<PaidPlanId, Record<BillingInterval, string>> = {
  team: {
    monthly: "STRIPE_PRICE_TEAM_MONTHLY",
    annual: "STRIPE_PRICE_TEAM_ANNUAL",
  },
  business: {
    monthly: "STRIPE_PRICE_BUSINESS_MONTHLY",
    annual: "STRIPE_PRICE_BUSINESS_ANNUAL",
  },
};

export function getStripePriceId(
  plan: PaidPlanId,
  interval: BillingInterval
): string {
  const envKey = PRICE_ENV_KEYS[plan][interval];
  const priceId = getStripePriceEnvValue(envKey);
  if (!priceId) {
    throw new Error(
      `${envKey}_${getRuntimeEnvSuffix()} (or ${envKey}) is not configured`
    );
  }
  return priceId;
}

export function planFromStripePriceId(priceId: string): PaidPlanId | null {
  const teamMonthly = getStripePriceEnvValue("STRIPE_PRICE_TEAM_MONTHLY");
  const teamAnnual = getStripePriceEnvValue("STRIPE_PRICE_TEAM_ANNUAL");
  const businessMonthly = getStripePriceEnvValue("STRIPE_PRICE_BUSINESS_MONTHLY");
  const businessAnnual = getStripePriceEnvValue("STRIPE_PRICE_BUSINESS_ANNUAL");

  if (priceId === teamMonthly || priceId === teamAnnual) return "team";
  if (priceId === businessMonthly || priceId === businessAnnual) return "business";
  return null;
}

export function mapStripeSubscriptionStatus(
  status: Stripe.Subscription.Status
): SubscriptionStatus {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    case "incomplete":
    case "paused":
    default:
      return "past_due";
  }
}

function subscriptionPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const end = subscription.items?.data?.[0]?.current_period_end;
  if (typeof end === "number" && end > 0) {
    return new Date(end * 1000);
  }
  return null;
}

function primarySubscriptionItem(subscription: Stripe.Subscription) {
  return subscription.items.data[0] ?? null;
}

export function applyStripeSubscriptionToOrg(
  org: any,
  subscription: Stripe.Subscription,
  customerId?: string | null
): void {
  const item = primarySubscriptionItem(subscription);
  const priceId = item?.price?.id;
  const planId = priceId ? planFromStripePriceId(priceId) : null;

  if (planId) {
    applyPlanToOrganization(org, planId);
  }

  org.subscription.status = mapStripeSubscriptionStatus(subscription.status);
  org.subscription.currentPeriodEnd = subscriptionPeriodEnd(subscription);

  if (customerId) {
    org.subscription.stripeCustomerId = customerId;
  } else if (typeof subscription.customer === "string") {
    org.subscription.stripeCustomerId = subscription.customer;
  }

  org.subscription.stripeSubscriptionId = subscription.id;

  org.subscription.cancelAtPeriodEnd = Boolean(subscription.cancel_at_period_end);
  if (subscription.cancel_at) {
    org.subscription.cancelAt = new Date(subscription.cancel_at * 1000);
  } else if (subscription.cancel_at_period_end) {
    org.subscription.cancelAt = subscriptionPeriodEnd(subscription) ?? undefined;
  } else {
    org.subscription.cancelAt = undefined;
  }

  if (org.subscription.status === "active" && !subscription.cancel_at_period_end) {
    org.subscription.trialEndsAt = undefined;
  }
}

/**
 * Sync Stripe subscription price when platform admin changes team ↔ business.
 * Keeps billing interval (monthly/annual) from the existing subscription.
 */
export async function updateStripeSubscriptionPlanForOrg(
  org: any,
  newPlan: PaidPlanId
): Promise<void> {
  if (!isStripeConfigured()) return;

  const subId = org.subscription?.stripeSubscriptionId;
  if (!subId) return;

  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(subId);
  const item = primarySubscriptionItem(subscription);
  if (!item?.id) {
    throw new Error("Stripe subscription has no billable items");
  }

  const interval = item.price?.recurring?.interval;
  const billingInterval: BillingInterval =
    interval === "year" ? "annual" : "monthly";
  const newPriceId = getStripePriceId(newPlan, billingInterval);
  const currentPriceId = item.price?.id;

  let updated = subscription;
  if (currentPriceId !== newPriceId) {
    updated = await stripe.subscriptions.update(subId, {
      items: [{ id: item.id, price: newPriceId }],
      proration_behavior: "create_prorations",
      metadata: {
        ...(subscription.metadata ?? {}),
        organizationId: org._id?.toString(),
        plan: newPlan,
      },
    });
    console.log(
      `[stripe] admin plan change org ${org._id} → ${newPlan} (${billingInterval})`
    );
  }

  applyStripeSubscriptionToOrg(org, updated);
}

export function downgradeOrgToStarter(org: any): void {
  applyPlanToOrganization(org, "starter");
  org.subscription.status = "active";
  org.subscription.stripeSubscriptionId = undefined;
  org.subscription.currentPeriodEnd = undefined;
  org.subscription.cancelAtPeriodEnd = false;
  org.subscription.cancelAt = undefined;
  org.subscription.trialEndsAt = undefined;
}

export async function findOrgByStripeSubscription(
  subscriptionId: string
): Promise<any | null> {
  return Organization.findOne({
    "subscription.stripeSubscriptionId": subscriptionId,
  } as any);
}

export async function findOrgByStripeCustomer(
  customerId: string
): Promise<any | null> {
  return Organization.findOne({
    "subscription.stripeCustomerId": customerId,
  } as any);
}

export async function syncOrganizationFromStripeSubscriptionId(
  subscriptionId: string
): Promise<any | null> {
  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const org = await findOrgByStripeSubscription(subscriptionId);
  if (!org) return null;

  applyStripeSubscriptionToOrg(org, subscription);
  await org.save();
  return org;
}

export async function handleCheckoutSessionCompleted(
  session: Stripe.Checkout.Session
): Promise<void> {
  const organizationId =
    session.metadata?.organizationId || session.client_reference_id || undefined;
  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;

  if (!organizationId || !subscriptionId) {
    console.warn("[stripe] checkout.session.completed missing metadata", {
      organizationId,
      subscriptionId,
      sessionId: session.id,
    });
    return;
  }

  const org = await Organization.findById(organizationId as any);
  if (!org) {
    console.warn("[stripe] org not found for checkout", organizationId);
    return;
  }

  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id;

  const previousPlan = org.subscription?.plan;
  applyStripeSubscriptionToOrg(org, subscription, customerId ?? null);
  await org.save();
  void logOrgActivity({
    organizationId: org._id,
    action: "plan_changed",
    details: {
      from: previousPlan,
      to: org.subscription?.plan,
      status: org.subscription?.status,
      via: "checkout",
    },
    source: "stripe",
  });
  console.log(
    `[stripe] org ${organizationId} synced → plan=${org.subscription.plan} status=${org.subscription.status}`
  );
}

/** Confirm a completed Checkout Session via API (fallback when webhooks don't fire locally). */
export async function confirmCheckoutSessionForOrg(
  sessionId: string,
  organizationId: string
): Promise<{ applied: boolean; plan?: string; error?: string }> {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);

  const sessionOrgId =
    session.metadata?.organizationId || session.client_reference_id || undefined;

  if (!sessionOrgId || sessionOrgId !== organizationId) {
    return { applied: false, error: "Checkout session does not belong to this organization" };
  }

  if (session.status !== "complete") {
    return {
      applied: false,
      error: `Checkout not complete yet (status: ${session.status ?? "unknown"})`,
    };
  }

  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
    return {
      applied: false,
      error: `Payment not completed (status: ${session.payment_status ?? "unknown"})`,
    };
  }

  await handleCheckoutSessionCompleted(session);

  const org = await Organization.findById(organizationId as any);
  return {
    applied: true,
    plan: org?.subscription?.plan ?? session.metadata?.plan ?? undefined,
  };
}

async function findOrgForSubscription(
  subscription: Stripe.Subscription
): Promise<any | null> {
  let org = await findOrgByStripeSubscription(subscription.id);
  if (org) return org;

  const orgId = subscription.metadata?.organizationId;
  if (orgId) {
    org = await Organization.findById(orgId as any);
    if (org) return org;
  }

  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer?.id;
  if (customerId) {
    return findOrgByStripeCustomer(customerId);
  }

  return null;
}

export async function handleSubscriptionUpdated(
  subscription: Stripe.Subscription
): Promise<void> {
  const org = await findOrgForSubscription(subscription);
  if (!org) {
    console.warn("[stripe] subscription.updated — org not found", subscription.id);
    return;
  }

  if (org.subscription?.plan === "enterprise") {
    return;
  }

  if (
    subscription.status === "canceled" ||
    subscription.status === "incomplete_expired"
  ) {
    const previousPlan = org.subscription?.plan;
    downgradeOrgToStarter(org);
    await org.save();
    void logOrgActivity({
      organizationId: org._id,
      action: "plan_changed",
      details: {
        from: previousPlan,
        to: "starter",
        reason: subscription.status,
        via: "subscription_updated",
      },
      source: "stripe",
    });
    console.log(`[stripe] org ${org._id} downgraded to starter (subscription canceled)`);
    return;
  }

  const previousPlan = org.subscription?.plan;
  const previousStatus = org.subscription?.status;
  applyStripeSubscriptionToOrg(org, subscription);
  await org.save();
  if (
    previousPlan !== org.subscription?.plan ||
    previousStatus !== org.subscription?.status
  ) {
    void logOrgActivity({
      organizationId: org._id,
      action: "plan_changed",
      details: {
        from: previousPlan,
        to: org.subscription?.plan,
        fromStatus: previousStatus,
        toStatus: org.subscription?.status,
        via: "subscription_updated",
      },
      source: "stripe",
    });
  }
  console.log(
    `[stripe] org ${org._id} synced → plan=${org.subscription.plan} status=${org.subscription.status}`
  );
}

export async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription
): Promise<void> {
  const org = await findOrgByStripeSubscription(subscription.id);
  if (!org) return;

  const previousPlan = org.subscription?.plan;
  downgradeOrgToStarter(org);
  await org.save();
  void logOrgActivity({
    organizationId: org._id,
    action: "plan_changed",
    details: {
      from: previousPlan,
      to: "starter",
      reason: "subscription_deleted",
      via: "subscription_deleted",
    },
    source: "stripe",
  });
}

export async function handleInvoicePaymentFailed(
  invoice: Stripe.Invoice
): Promise<void> {
  const parentSub = invoice.parent?.subscription_details?.subscription;
  const subscriptionId =
    typeof parentSub === "string" ? parentSub : parentSub?.id;

  if (!subscriptionId) return;

  const org = await findOrgByStripeSubscription(subscriptionId);
  if (!org) return;

  org.subscription.status = "past_due";
  await org.save();
}

/** Reset video pool on subscription renewal + email receipt to org owner. */
export async function handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
  const parentSub = invoice.parent?.subscription_details?.subscription;
  const subscriptionId =
    typeof parentSub === "string" ? parentSub : parentSub?.id;

  if (!subscriptionId) return;

  let org = await findOrgByStripeSubscription(subscriptionId);
  if (!org) {
    const stripe = getStripe();
    try {
      const sub = await stripe.subscriptions.retrieve(subscriptionId);
      org = await findOrgForSubscription(sub);
    } catch {
      return;
    }
  }
  if (!org) return;

  const billingReason = invoice.billing_reason;
  if (
    billingReason === "subscription_cycle" ||
    billingReason === "subscription_create"
  ) {
    if (!org.usage) org.usage = { storageUsedBytes: 0, videoMinutesUsed: 0, seatCount: 1 };
    org.usage.videoMinutesUsed = 0;
    await org.save();
    console.log(`[stripe] reset video minutes for org ${org._id} (invoice.paid)`);
  }

  const amountPaid = invoice.amount_paid ?? 0;
  if (amountPaid <= 0) return;

  const ownerId = org.ownerId;
  const owner = ownerId ? await User.findById(ownerId).lean() : null;
  const to = owner?.email;
  if (!to) return;

  const currency = (invoice.currency ?? "usd").toUpperCase();
  const amount = (amountPaid / 100).toFixed(2);

  await EmailService.sendPaymentReceipt(to, {
    amount,
    currency,
    organizationName: org.name,
    plan: org.subscription?.plan ?? "team",
    invoiceId: invoice.number ?? invoice.id,
    invoiceUrl: invoice.hosted_invoice_url ?? undefined,
    periodEnd: org.subscription?.currentPeriodEnd ?? undefined,
  });
  console.log(`[stripe] payment receipt emailed to ${to} for org ${org._id}`);
}

/** Cancel Stripe subscription linked to org (e.g. platform admin downgrade to Starter). */
export async function cancelStripeSubscriptionIfPresent(org: any): Promise<boolean> {
  const subId = org.subscription?.stripeSubscriptionId;
  if (!subId || !isStripeConfigured()) return false;

  const stripe = getStripe();
  try {
    await stripe.subscriptions.cancel(subId);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== "resource_missing") throw err;
  }

  org.subscription.stripeSubscriptionId = undefined;
  org.subscription.currentPeriodEnd = undefined;
  org.subscription.cancelAtPeriodEnd = false;
  org.subscription.cancelAt = undefined;
  return true;
}

/** Cancel every Stripe subscription for the org's customer (admin Starter override). */
export async function cancelAllStripeSubscriptionsForOrg(org: any): Promise<void> {
  if (!isStripeConfigured()) return;

  const stripe = getStripe();
  const customerId = org.subscription?.stripeCustomerId;

  if (customerId) {
    const { data: subs } = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 25,
    });
    for (const sub of subs) {
      if (sub.status === "canceled" || sub.status === "incomplete_expired") continue;
      try {
        await stripe.subscriptions.cancel(sub.id);
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code !== "resource_missing") throw err;
      }
    }
  } else if (org.subscription?.stripeSubscriptionId) {
    await cancelStripeSubscriptionIfPresent(org);
    return;
  }

  org.subscription.stripeSubscriptionId = undefined;
  org.subscription.currentPeriodEnd = undefined;
  org.subscription.cancelAtPeriodEnd = false;
  org.subscription.cancelAt = undefined;
}

const ACTIVE_STRIPE_STATUSES = new Set(["active", "trialing", "past_due"]);

/**
 * Before new checkout: drop stale subscription ids, or block if Stripe still has an active sub.
 */
export async function reconcileStripeSubscriptionBeforeCheckout(
  org: any
): Promise<string | null> {
  const subId = org.subscription?.stripeSubscriptionId;
  if (!subId) return null;

  if (!isStripeConfigured()) {
    return "Stripe billing is not configured";
  }

  const stripe = getStripe();
  try {
    const sub = await stripe.subscriptions.retrieve(subId);

    if (sub.status === "canceled" || sub.status === "incomplete_expired") {
      org.subscription.stripeSubscriptionId = undefined;
      org.subscription.currentPeriodEnd = undefined;
      await org.save();
      console.log(`[stripe] cleared canceled subscription ${subId} for org ${org._id}`);
      return null;
    }

    if (ACTIVE_STRIPE_STATUSES.has(sub.status)) {
      return (
        "You already have an active Stripe subscription for this organization. " +
        "Cancel it in Stripe Dashboard (or ask platform admin) before starting a new checkout."
      );
    }

    return null;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "resource_missing") {
      org.subscription.stripeSubscriptionId = undefined;
      org.subscription.currentPeriodEnd = undefined;
      await org.save();
      console.log(`[stripe] cleared missing subscription ${subId} for org ${org._id}`);
      return null;
    }
    throw err;
  }
}

export async function getOrCreateStripeCustomer(
  org: any,
  email: string
): Promise<string> {
  if (org.subscription?.stripeCustomerId) {
    return org.subscription.stripeCustomerId;
  }

  const stripe = getStripe();
  const customer = await stripe.customers.create({
    email,
    name: org.name,
    metadata: {
      organizationId: org._id.toString(),
    },
  });

  org.subscription.stripeCustomerId = customer.id;
  await org.save();
  return customer.id;
}

const LIVE_STRIPE_STATUSES = new Set(["active", "trialing", "past_due"]);

/**
 * Pull subscription state from Stripe (fixes missed webhooks + stale plan in DB).
 */
export async function reconcileOrganizationWithStripe(
  organizationId: mongoose.Types.ObjectId | string
): Promise<void> {
  if (!isStripeConfigured()) return;

  const org = await Organization.findById(organizationId as any);
  if (!org) return;

  // Enterprise is assigned manually — do not overwrite from Stripe reconciliation.
  if (org.subscription?.plan === "enterprise") return;

  const customerId = org.subscription?.stripeCustomerId;
  const stripe = getStripe();

  if (!customerId) {
    const subId = org.subscription?.stripeSubscriptionId;
    if (!subId) return;
    if (org.subscription?.plan === "starter") {
      downgradeOrgToStarter(org);
      await org.save();
      return;
    }
    try {
      const sub = await stripe.subscriptions.retrieve(subId);
      if (sub.status === "canceled" || sub.status === "incomplete_expired") {
        downgradeOrgToStarter(org);
        await org.save();
      } else {
        applyStripeSubscriptionToOrg(org, sub);
        await org.save();
      }
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "resource_missing") {
        downgradeOrgToStarter(org);
        await org.save();
      }
    }
    return;
  }

  const { data: subs } = await stripe.subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 25,
  });

  const live = subs.filter(
    (s) => LIVE_STRIPE_STATUSES.has(s.status) && !s.cancel_at_period_end
  );
  const canceling = subs.filter(
    (s) => s.status === "active" && s.cancel_at_period_end
  );

  // Platform admin Starter — never re-upgrade from cancel-at-period-end subs
  if (org.subscription?.plan === "starter") {
    if (live.length > 0) {
      const newest = live.sort((a, b) => b.created - a.created)[0];
      applyStripeSubscriptionToOrg(org, newest, customerId);
      await org.save();
      console.log(
        `[stripe] reconciled org ${organizationId} → plan=${org.subscription.plan} (live sub)`
      );
      return;
    }
    downgradeOrgToStarter(org);
    await org.save();
    return;
  }

  const trackedId = org.subscription?.stripeSubscriptionId;
  let primary =
    trackedId ? subs.find((s) => s.id === trackedId) : undefined;

  if (!primary || primary.status === "canceled") {
    if (live.length > 0) {
      primary = live.sort((a, b) => b.created - a.created)[0];
    } else if (canceling.length > 0) {
      primary = canceling.sort(
        (a, b) => (a.cancel_at ?? 0) - (b.cancel_at ?? 0)
      )[0];
    } else {
      primary = undefined;
    }
  }

  if (!primary) {
    if (
      org.subscription?.plan !== "starter" ||
      org.subscription?.stripeSubscriptionId
    ) {
      downgradeOrgToStarter(org);
      await org.save();
      console.log(`[stripe] reconciled org ${organizationId} → starter (no subs)`);
    }
    return;
  }

  if (
    primary.status === "canceled" ||
    primary.status === "incomplete_expired"
  ) {
    downgradeOrgToStarter(org);
    await org.save();
    console.log(`[stripe] reconciled org ${organizationId} → starter (canceled)`);
    return;
  }

  applyStripeSubscriptionToOrg(org, primary, customerId);
  await org.save();
  console.log(
    `[stripe] reconciled org ${organizationId} → plan=${org.subscription.plan}` +
      (org.subscription.cancelAtPeriodEnd ? " (cancels at period end)" : "")
  );
}

/** Sync Stripe subscription quantity to current org member count (per-seat billing). */
export async function syncStripeSubscriptionQuantity(
  organizationId: mongoose.Types.ObjectId | string,
  seatCount?: number
): Promise<void> {
  if (!isStripeConfigured()) return;

  const org = await Organization.findById(organizationId as any);
  if (!org?.subscription?.stripeSubscriptionId) return;

  const plan = org.subscription.plan;
  if (plan !== "team" && plan !== "business") return;

  const status = org.subscription.status;
  if (!["active", "past_due", "trialing"].includes(status ?? "")) return;

  const quantity = Math.max(1, seatCount ?? org.usage?.seatCount ?? 1);
  const stripe = getStripe();
  const subscription = await stripe.subscriptions.retrieve(
    org.subscription.stripeSubscriptionId
  );
  const item = subscription.items.data[0];
  if (!item?.id) return;

  const currentQty = item.quantity ?? 0;
  if (currentQty === quantity) return;

  await stripe.subscriptions.update(org.subscription.stripeSubscriptionId, {
    items: [{ id: item.id, quantity }],
    proration_behavior: "create_prorations",
  });
  console.log(
    `[stripe] org ${organizationId} seat quantity ${currentQty} → ${quantity}`
  );
}

export interface BillingInvoiceSummary {
  id: string;
  number: string | null;
  status: string;
  amountPaidCents: number;
  amountDueCents: number;
  currency: string;
  createdAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
}

/** All Stripe invoices for an organization (paginated, newest first). */
export async function listOrganizationStripeInvoices(
  organizationId: mongoose.Types.ObjectId | string,
  limit = 24
): Promise<BillingInvoiceSummary[]> {
  if (!isStripeConfigured()) return [];

  const org = await Organization.findById(organizationId as any);
  const customerId = org?.subscription?.stripeCustomerId;
  if (!customerId) return [];

  const stripe = getStripe();
  const { data } = await stripe.invoices.list({
    customer: customerId,
    limit: Math.min(Math.max(1, limit), 100),
  });

  return data.map((inv) => ({
    id: inv.id,
    number: inv.number,
    status: inv.status ?? "unknown",
    amountPaidCents: inv.amount_paid ?? 0,
    amountDueCents: inv.amount_due ?? 0,
    currency: inv.currency ?? "usd",
    createdAt: new Date(inv.created * 1000).toISOString(),
    periodStart: inv.period_start
      ? new Date(inv.period_start * 1000).toISOString()
      : null,
    periodEnd: inv.period_end
      ? new Date(inv.period_end * 1000).toISOString()
      : null,
    hostedInvoiceUrl: inv.hosted_invoice_url ?? null,
    invoicePdfUrl: inv.invoice_pdf ?? null,
  }));
}
