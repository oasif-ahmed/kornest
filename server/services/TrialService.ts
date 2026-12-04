import cron from "node-cron";
import { Organization, Sprint } from "../models";
import {
  applyPlanToOrganization,
  ensureOrganizationBilling,
} from "../lib/orgSubscription";
import { TRIAL_GRACE_DAYS } from "../lib/subscriptionAccess";

export class TrialService {
  static init() {
    console.log("⏰ TrialService: scheduling daily trial expiry check...");
    cron.schedule("15 3 * * *", async () => {
      try {
        await TrialService.processExpiredTrials();
      } catch (err) {
        console.error("[TrialService] processExpiredTrials error:", err);
      }
    });
  }

  static async processExpiredTrials(): Promise<number> {
    const now = new Date();
    const graceMs = TRIAL_GRACE_DAYS * 24 * 60 * 60 * 1000;

    const trialingOrgs = await Organization.find({
      "subscription.status": "trialing",
      "subscription.trialEndsAt": { $exists: true, $ne: null },
    });

    let downgraded = 0;

    for (const org of trialingOrgs) {
      const trialEnd = new Date(org.subscription.trialEndsAt!);
      const downgradeAt = new Date(trialEnd.getTime() + graceMs);
      if (now < downgradeAt) continue;

      applyPlanToOrganization(org, "starter");
      org.subscription.status = "active";
      await org.save();
      await TrialService.normalizeSprintsForStarter(org._id);
      downgraded++;
      console.log(`[TrialService] Downgraded org ${org.name} (${org._id}) to Starter`);
    }

    if (downgraded > 0) {
      console.log(`[TrialService] Downgraded ${downgraded} organization(s)`);
    }
    return downgraded;
  }

  /** Keep one ACTIVE sprint; complete the rest after downgrade from trial. */
  static async normalizeSprintsForStarter(organizationId: any): Promise<void> {
    const orgId = organizationId.toString();
    const activeSprints = await Sprint.find({
      organizationId: orgId,
      status: "ACTIVE",
    }).sort({ updatedAt: -1 });

    if (activeSprints.length <= 1) return;

    const [, ...extras] = activeSprints;
    for (const sprint of extras) {
      sprint.status = "COMPLETED";
      await sprint.save();
    }
  }
}
