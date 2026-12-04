import cron from "node-cron";
import mongoose from "mongoose";
import { LeaveBalance, LeavePolicy, Organization } from "../models";
import { getFyStartMonth } from "../lib/leaveProRate";
import { getRemainingDays, logLeaveBalanceEvent } from "../lib/leaveBalance";

function bumpTotal(balance: any, leaveType: string, delta: number) {
  if (leaveType === "annual") balance.annualTotal = (balance.annualTotal ?? 0) + delta;
  else if (leaveType === "sick") balance.sickTotal = (balance.sickTotal ?? 0) + delta;
  else if (leaveType === "casual") balance.casualTotal = (balance.casualTotal ?? 0) + delta;
  else if (leaveType === "parental") balance.parentalTotal = (balance.parentalTotal ?? 0) + delta;
  else {
    const extras = balance.extraEntitlements ?? [];
    const extra = extras.find((e: any) => e.policyKey === leaveType);
    if (extra) extra.totalDays = (extra.totalDays ?? 0) + delta;
  }
}

function setTotal(balance: any, leaveType: string, total: number) {
  if (leaveType === "annual") balance.annualTotal = total;
  else if (leaveType === "sick") balance.sickTotal = total;
  else if (leaveType === "casual") balance.casualTotal = total;
  else if (leaveType === "parental") balance.parentalTotal = total;
  else {
    const extras = balance.extraEntitlements ?? [];
    const extra = extras.find((e: any) => e.policyKey === leaveType);
    if (extra) extra.totalDays = total;
  }
}

function resetUsed(balance: any, leaveType: string) {
  if (leaveType === "annual") balance.annualUsed = 0;
  else if (leaveType === "sick") balance.sickUsed = 0;
  else if (leaveType === "casual") balance.casualUsed = 0;
  else if (leaveType === "parental") balance.parentalUsed = 0;
  else {
    const extras = balance.extraEntitlements ?? [];
    const extra = extras.find((e: any) => e.policyKey === leaveType);
    if (extra) extra.usedDays = 0;
  }
}

/**
 * Monthly accrual + FY carry-forward (LEAVE-P2-001, LEAVE-P2-002).
 */
export class LeaveAccrualService {
  static init() {
    console.log("⏰ LeaveAccrualService: scheduling monthly accrual + daily FY carry check...");
    // 1st of each month at 04:30 UTC — monthly accrual
    cron.schedule("30 4 1 * *", async () => {
      try {
        await LeaveAccrualService.runMonthlyAccrual();
      } catch (err) {
        console.error("[LeaveAccrualService] monthly accrual error:", err);
      }
    });
    // Daily FY boundary check at 04:45
    cron.schedule("45 4 * * *", async () => {
      try {
        await LeaveAccrualService.runCarryForwardIfFyStart();
      } catch (err) {
        console.error("[LeaveAccrualService] carry-forward error:", err);
      }
    });
  }

  static async runMonthlyAccrual(asOf = new Date()) {
    const orgs = await Organization.find({}).select("_id settings").lean();
    let updated = 0;
    for (const org of orgs) {
      const settings = (org as any).settings || {};
      if (settings.leaveAccrualEnabled !== true) continue;
      updated += await LeaveAccrualService.accrueForOrg(org._id, settings, asOf);
    }
    if (updated > 0) {
      console.log(`[LeaveAccrualService] Accrued balances for ${updated} user-policy row(s)`);
    }
  }

  static async accrueForOrg(
    organizationId: mongoose.Types.ObjectId,
    settings: Record<string, unknown>,
    asOf: Date
  ): Promise<number> {
    const policies = await LeavePolicy.find({
      organizationId,
      isActive: { $ne: false },
      isUnpaid: { $ne: true },
    }).lean();
    if (policies.length === 0) return 0;

    const balances = await LeaveBalance.find({ organizationId });
    let count = 0;

    for (const balance of balances) {
      let dirty = false;
      for (const policy of policies) {
        const monthly = Math.round(((policy.totalDays ?? 0) / 12) * 2) / 2;
        if (monthly <= 0) continue;

        const remaining = getRemainingDays(balance.toObject(), policy.key);
        const used =
          policy.key === "annual"
            ? balance.annualUsed
            : policy.key === "sick"
              ? balance.sickUsed
              : policy.key === "casual"
                ? balance.casualUsed
                : policy.key === "parental"
                  ? balance.parentalUsed
                  : (balance.extraEntitlements || []).find((e: any) => e.policyKey === policy.key)
                      ?.usedDays ?? 0;
        const currentTotal = remaining + (used as number);
        // Cap at policy annual entitlement (don't accrue past yearly max unless carry already exceeded)
        const cap = Math.max(policy.totalDays ?? 0, currentTotal);
        const nextTotal = Math.min(cap, currentTotal + monthly);
        const delta = Math.round((nextTotal - currentTotal) * 2) / 2;
        if (delta <= 0) continue;

        bumpTotal(balance, policy.key, delta);
        dirty = true;
        count++;
        await logLeaveBalanceEvent({
          organizationId,
          userId: balance.userId,
          leaveType: policy.key,
          eventType: "accrual",
          delta,
          balanceAfter: getRemainingDays(balance.toObject(), policy.key),
          note: `Monthly accrual ${asOf.toISOString().slice(0, 7)}`,
        });
      }
      if (dirty) await balance.save();
    }
    return count;
  }

  static async runCarryForwardIfFyStart(asOf = new Date()) {
    const orgs = await Organization.find({}).select("_id settings").lean();
    let updated = 0;
    for (const org of orgs) {
      const settings = (org as any).settings || {};
      const fyStartMonth = getFyStartMonth(settings);
      // Run on the first calendar day of FY start month
      if (asOf.getDate() !== 1 || asOf.getMonth() + 1 !== fyStartMonth) continue;
      updated += await LeaveAccrualService.carryForwardForOrg(org._id, settings, asOf);
    }
    if (updated > 0) {
      console.log(`[LeaveAccrualService] Carry-forward applied to ${updated} balance row(s)`);
    }
  }

  static async carryForwardForOrg(
    organizationId: mongoose.Types.ObjectId,
    settings: Record<string, unknown>,
    asOf: Date
  ): Promise<number> {
    const policies = await LeavePolicy.find({
      organizationId,
      isActive: { $ne: false },
      isUnpaid: { $ne: true },
    }).lean();
    if (policies.length === 0) return 0;

    const balances = await LeaveBalance.find({ organizationId });
    let count = 0;

    for (const balance of balances) {
      let dirty = false;
      for (const policy of policies) {
        const remaining = getRemainingDays(balance.toObject(), policy.key);
        const carryCap = Math.max(0, policy.carryOverDays ?? 0);
        const carried = Math.min(remaining, carryCap);
        const forfeited = Math.max(0, remaining - carried);
        const newTotal = (policy.totalDays ?? 0) + carried;

        resetUsed(balance, policy.key);
        setTotal(balance, policy.key, newTotal);
        dirty = true;
        count++;

        await logLeaveBalanceEvent({
          organizationId,
          userId: balance.userId,
          leaveType: policy.key,
          eventType: "carry_forward",
          delta: carried,
          balanceAfter: newTotal,
          note:
            forfeited > 0
              ? `FY carry-forward ${carried} day(s); forfeited ${forfeited}`
              : `FY carry-forward ${carried} day(s)`,
        });
      }
      if (dirty) await balance.save();
    }
    return count;
  }
}
