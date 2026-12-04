import cron from "node-cron";
import { Organization } from "../models";

/**
 * Video minute reset:
 * - Paid Stripe orgs: reset on invoice.paid (subscription renewal)
 * - Free / trial / Starter: reset on 1st of month UTC
 */
export class VideoBillingService {
  static init() {
    console.log("⏰ VideoBillingService: scheduling monthly video usage reset (non-Stripe orgs)...");

    cron.schedule("0 4 1 * *", async () => {
      try {
        const result = await Organization.updateMany(
          {
            $or: [
              { "subscription.stripeSubscriptionId": { $exists: false } },
              { "subscription.stripeSubscriptionId": null },
              { "subscription.plan": "starter" },
            ],
          },
          { $set: { "usage.videoMinutesUsed": 0 } }
        );
        console.log(
          `[VideoBillingService] Reset videoMinutesUsed for ${result.modifiedCount} non-Stripe organization(s)`
        );
      } catch (err) {
        console.error("[VideoBillingService] monthly reset error:", err);
      }
    });
  }
}
