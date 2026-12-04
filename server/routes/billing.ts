import { RequestHandler } from "express";
import { z } from "zod";
import { Organization } from "../models";
import { getUserFromReq } from "../lib/requestAuth";
import {
  ensureOrganizationBilling,
  formatBillingResponse,
  syncOrganizationSeatCount,
} from "../lib/orgSubscription";
import {
  getAppBaseUrl,
  getStripe,
  isStripeConfigured,
} from "../lib/stripe";
import { getStripeWebhookSecret } from "../../shared/stripeEnv";
import {
  BillingInterval,
  PaidPlanId,
  confirmCheckoutSessionForOrg,
  getOrCreateStripeCustomer,
  getStripePriceId,
  handleCheckoutSessionCompleted,
  handleInvoicePaymentFailed,
  handleInvoicePaid,
  handleSubscriptionDeleted,
  handleSubscriptionUpdated,
  reconcileStripeSubscriptionBeforeCheckout,
  reconcileOrganizationWithStripe,
  listOrganizationStripeInvoices,
} from "../lib/stripeBilling";

const checkoutSchema = z.object({
  plan: z.enum(["team", "business"]),
  interval: z.enum(["monthly", "annual"]),
});

const confirmSchema = z.object({
  sessionId: z.string().min(1),
});

function canManageBilling(user: any): boolean {
  return user?.role === "owner" || user?.role === "admin";
}

export const getBillingPlan: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const org = await Organization.findById(user.organizationId as any);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    await ensureOrganizationBilling(org);
    await syncOrganizationSeatCount(org._id);
    await reconcileOrganizationWithStripe(org._id);

    const refreshed = await Organization.findById(user.organizationId as any).lean();
    if (!refreshed) {
      return res.status(404).json({ error: "Organization not found" });
    }

    res.json(formatBillingResponse(refreshed));
  } catch (error) {
    console.error("[billing] getBillingPlan error:", error);
    res.status(500).json({ error: "Failed to fetch billing plan" });
  }
};

export const createBillingCheckout: RequestHandler = async (req, res) => {
  try {
    if (!isStripeConfigured()) {
      return res.status(503).json({ error: "Stripe billing is not configured" });
    }

    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!canManageBilling(user)) {
      return res.status(403).json({ error: "Only owners and admins can manage billing" });
    }

    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid plan or billing interval" });
    }

    const { plan, interval } = parsed.data as {
      plan: PaidPlanId;
      interval: BillingInterval;
    };

    const org = await Organization.findById(user.organizationId as any);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    await ensureOrganizationBilling(org);
    await syncOrganizationSeatCount(org._id);

    if (org.subscription?.plan === "enterprise") {
      return res.status(400).json({ error: "Enterprise billing is managed manually" });
    }

    const blockReason = await reconcileStripeSubscriptionBeforeCheckout(org);
    if (blockReason) {
      return res.status(409).json({ error: blockReason });
    }

    const seatCount = Math.max(1, org.usage?.seatCount ?? 1);
    const priceId = getStripePriceId(plan, interval);
    const customerId = await getOrCreateStripeCustomer(org, user.email);
    const appUrl = getAppBaseUrl();
    const stripe = getStripe();

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [{ price: priceId, quantity: seatCount }],
      allow_promotion_codes: true,
      client_reference_id: org._id.toString(),
      metadata: {
        organizationId: org._id.toString(),
        plan,
        interval,
      },
      subscription_data: {
        metadata: {
          organizationId: org._id.toString(),
          plan,
          interval,
        },
      },
      success_url: `${appUrl}/settings?tab=billing&checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/settings?tab=billing&checkout=canceled`,
    });

    if (!session.url) {
      return res.status(500).json({ error: "Failed to create checkout session" });
    }

    res.json({ url: session.url, sessionId: session.id });
  } catch (error) {
    console.error("[billing] createBillingCheckout error:", error);
    res.status(500).json({ error: "Failed to start checkout" });
  }
};

export const confirmBillingCheckout: RequestHandler = async (req, res) => {
  try {
    if (!isStripeConfigured()) {
      return res.status(503).json({ error: "Stripe billing is not configured" });
    }

    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!canManageBilling(user)) {
      return res.status(403).json({ error: "Only owners and admins can manage billing" });
    }

    const parsed = confirmSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "sessionId is required" });
    }

    const result = await confirmCheckoutSessionForOrg(
      parsed.data.sessionId,
      user.organizationId.toString()
    );

    if (!result.applied) {
      return res.status(400).json({ applied: false, error: result.error });
    }

    const refreshed = await Organization.findById(user.organizationId as any).lean();
    res.json({
      applied: true,
      plan: result.plan,
      billing: refreshed ? formatBillingResponse(refreshed) : undefined,
    });
  } catch (error) {
    console.error("[billing] confirmBillingCheckout error:", error);
    res.status(500).json({ error: "Failed to confirm checkout" });
  }
};

export const getBillingInvoices: RequestHandler = async (req, res) => {
  try {
    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!canManageBilling(user)) {
      return res.status(403).json({ error: "Only owners and admins can view invoices" });
    }

    if (!isStripeConfigured()) {
      return res.json({ invoices: [], stripeConnected: false });
    }

    const org = await Organization.findById(user.organizationId as any);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    await ensureOrganizationBilling(org);

    const limit = Math.min(
      100,
      Math.max(1, parseInt(String(req.query.limit ?? "24"), 10) || 24)
    );
    const invoices = await listOrganizationStripeInvoices(org._id, limit);

    res.json({ invoices, stripeConnected: true });
  } catch (error) {
    console.error("[billing] getBillingInvoices error:", error);
    res.status(500).json({ error: "Failed to fetch invoices" });
  }
};

export const createBillingPortal: RequestHandler = async (req, res) => {
  try {
    if (!isStripeConfigured()) {
      return res.status(503).json({ error: "Stripe billing is not configured" });
    }

    const user = await getUserFromReq(req);
    if (!user?.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!canManageBilling(user)) {
      return res.status(403).json({ error: "Only owners and admins can manage billing" });
    }

    const org = await Organization.findById(user.organizationId as any);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    await ensureOrganizationBilling(org);

    if (!org.subscription?.stripeCustomerId) {
      return res.status(400).json({
        error: "No billing account found. Subscribe to a paid plan first.",
      });
    }

    if (!org.subscription?.stripeSubscriptionId) {
      return res.status(400).json({
        error: "No active subscription. Upgrade to Team or Business first.",
      });
    }

    const appUrl = getAppBaseUrl();
    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: org.subscription.stripeCustomerId,
      return_url: `${appUrl}/settings?tab=billing&portal=return`,
    });

    if (!session.url) {
      return res.status(500).json({ error: "Failed to open billing portal" });
    }

    res.json({ url: session.url });
  } catch (error) {
    console.error("[billing] createBillingPortal error:", error);
    res.status(500).json({ error: "Failed to open billing portal" });
  }
};

export const handleStripeWebhook: RequestHandler = async (req, res) => {
  if (!isStripeConfigured()) {
    return res.status(503).json({ error: "Stripe billing is not configured" });
  }

  const signature = req.headers["stripe-signature"];
  if (!signature || typeof signature !== "string") {
    return res.status(400).json({ error: "Missing stripe-signature header" });
  }

  const webhookSecret = getStripeWebhookSecret();
  if (!webhookSecret) {
    return res.status(503).json({ error: "Stripe webhook secret is not configured" });
  }

  let event;

  try {
    const stripe = getStripe();
    const rawBody = req.body as Buffer;
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (error) {
    console.error("[billing] webhook signature error:", error);
    return res.status(400).json({ error: "Invalid webhook signature" });
  }

  try {
    console.log(`[billing] webhook received: ${event.type} (${event.id})`);

    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutSessionCompleted(
          event.data.object as import("stripe").Stripe.Checkout.Session
        );
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await handleSubscriptionUpdated(
          event.data.object as import("stripe").Stripe.Subscription
        );
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(
          event.data.object as import("stripe").Stripe.Subscription
        );
        break;
      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(
          event.data.object as import("stripe").Stripe.Invoice
        );
        break;
      case "invoice.paid":
        await handleInvoicePaid(
          event.data.object as import("stripe").Stripe.Invoice
        );
        break;
      default:
        console.log(`[billing] webhook ignored: ${event.type}`);
        break;
    }

    res.json({ received: true });
  } catch (error) {
    console.error("[billing] webhook handler error:", event.type, error);
    res.status(500).json({ error: "Webhook handler failed" });
  }
};
