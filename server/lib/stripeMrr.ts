import { getStripe, isStripeConfigured } from "./stripe";

export interface StripeBillingMetrics {
  connected: boolean;
  mrrCents: number;
  activeSubscriptions: number;
  cancelingSubscriptions: number;
  currency: string;
}

function monthlyAmountCents(
  unitAmount: number,
  quantity: number,
  interval: string | undefined
): number {
  const total = unitAmount * quantity;
  if (interval === "year") return Math.round(total / 12);
  if (interval === "week") return Math.round(total * (52 / 12));
  if (interval === "day") return Math.round(total * 30);
  return total;
}

/** Platform-wide MRR from Stripe active subscriptions. */
export async function getStripeBillingMetrics(): Promise<StripeBillingMetrics> {
  if (!isStripeConfigured()) {
    return {
      connected: false,
      mrrCents: 0,
      activeSubscriptions: 0,
      cancelingSubscriptions: 0,
      currency: "usd",
    };
  }

  const stripe = getStripe();
  let mrrCents = 0;
  let activeSubscriptions = 0;
  let cancelingSubscriptions = 0;
  let currency = "usd";
  let hasMore = true;
  let startingAfter: string | undefined;

  while (hasMore) {
    const page = await stripe.subscriptions.list({
      status: "active",
      limit: 100,
      starting_after: startingAfter,
    });

    for (const sub of page.data) {
      if (sub.cancel_at_period_end) {
        cancelingSubscriptions++;
        continue;
      }
      activeSubscriptions++;
      for (const item of sub.items.data) {
        const price = item.price;
        if (!price?.unit_amount) continue;
        currency = price.currency ?? currency;
        mrrCents += monthlyAmountCents(
          price.unit_amount,
          item.quantity ?? 1,
          price.recurring?.interval
        );
      }
    }

    hasMore = page.has_more;
    startingAfter = page.data.length
      ? page.data[page.data.length - 1].id
      : undefined;
  }

  return {
    connected: true,
    mrrCents,
    activeSubscriptions,
    cancelingSubscriptions,
    currency,
  };
}

export function maskStripeId(id: string | undefined | null): string | null {
  if (!id) return null;
  if (id.length <= 8) return id;
  return `${id.slice(0, 7)}…${id.slice(-4)}`;
}

export async function getOrgStripeBillingSummary(org: any) {
  if (!isStripeConfigured() || !org.subscription?.stripeSubscriptionId) {
    return null;
  }

  try {
    const stripe = getStripe();
    const sub = await stripe.subscriptions.retrieve(
      org.subscription.stripeSubscriptionId
    );
    const item = sub.items.data[0];
    const price = item?.price;
    const unitAmount = price?.unit_amount ?? 0;
    const quantity = item?.quantity ?? 1;
    const interval = price?.recurring?.interval;

    return {
      customerId: maskStripeId(org.subscription.stripeCustomerId),
      subscriptionId: maskStripeId(sub.id),
      status: sub.status,
      cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
      interval: interval ?? null,
      quantity,
      amountCents: unitAmount * quantity,
      monthlyAmountCents: monthlyAmountCents(unitAmount, quantity, interval),
      currency: price?.currency ?? "usd",
    };
  } catch {
    return null;
  }
}
