import mongoose from "mongoose";
import { LeaveBalance } from "../models/LeaveBalance";
import { LeaveBalanceEvent } from "../models/LeaveBalanceEvent";

export const STANDARD_LEAVE_KEYS = ["annual", "sick", "casual", "parental"] as const;

export function getRemainingDays(balance: Record<string, unknown>, leaveType: string): number {
  if (leaveType === "annual") {
    return Math.max(0, (balance.annualTotal as number) - (balance.annualUsed as number));
  }
  if (leaveType === "sick") {
    return Math.max(0, (balance.sickTotal as number) - (balance.sickUsed as number));
  }
  if (leaveType === "casual") {
    return Math.max(0, (balance.casualTotal as number) - (balance.casualUsed as number));
  }
  if (leaveType === "parental") {
    return Math.max(0, (balance.parentalTotal as number) - (balance.parentalUsed as number));
  }
  const extras = (balance.extraEntitlements as Array<{ policyKey: string; totalDays: number; usedDays?: number }>) ?? [];
  const extra = extras.find((item) => item.policyKey === leaveType);
  if (extra) return Math.max(0, (extra.totalDays ?? 0) - (extra.usedDays ?? 0));
  return 0;
}

export function deductLeaveFromBalance(balance: Record<string, unknown>, leaveType: string, days: number) {
  if (leaveType === "annual") (balance as { annualUsed: number }).annualUsed += days;
  else if (leaveType === "sick") (balance as { sickUsed: number }).sickUsed += days;
  else if (leaveType === "casual") (balance as { casualUsed: number }).casualUsed += days;
  else if (leaveType === "parental") (balance as { parentalUsed: number }).parentalUsed += days;
  else {
    const extras = (balance.extraEntitlements as Array<{ policyKey: string; usedDays?: number }>) ?? [];
    const extra = extras.find((item) => item.policyKey === leaveType);
    if (extra) extra.usedDays = (extra.usedDays ?? 0) + days;
  }
}

export async function logLeaveBalanceEvent(options: {
  organizationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  leaveType: string;
  eventType: "deduction" | "adjustment" | "policy_sync" | "reversal" | "accrual" | "carry_forward";
  delta: number;
  balanceAfter?: number;
  actorId?: mongoose.Types.ObjectId | string;
  requestId?: mongoose.Types.ObjectId | string;
  note?: string;
}) {
  await LeaveBalanceEvent.create({
    organizationId: options.organizationId,
    userId: options.userId,
    leaveType: options.leaveType,
    eventType: options.eventType,
    delta: options.delta,
    balanceAfter: options.balanceAfter,
    actorId: options.actorId,
    requestId: options.requestId,
    note: options.note,
  });
}

export function restoreLeaveToBalance(balance: Record<string, unknown>, leaveType: string, days: number) {
  if (leaveType === "annual") {
    (balance as { annualUsed: number }).annualUsed = Math.max(
      0,
      (balance as { annualUsed: number }).annualUsed - days
    );
  } else if (leaveType === "sick") {
    (balance as { sickUsed: number }).sickUsed = Math.max(
      0,
      (balance as { sickUsed: number }).sickUsed - days
    );
  } else if (leaveType === "casual") {
    (balance as { casualUsed: number }).casualUsed = Math.max(
      0,
      (balance as { casualUsed: number }).casualUsed - days
    );
  } else if (leaveType === "parental") {
    (balance as { parentalUsed: number }).parentalUsed = Math.max(
      0,
      (balance as { parentalUsed: number }).parentalUsed - days
    );
  } else {
    const extras = (balance.extraEntitlements as Array<{ policyKey: string; usedDays?: number }>) ?? [];
    const extra = extras.find((item) => item.policyKey === leaveType);
    if (extra) extra.usedDays = Math.max(0, (extra.usedDays ?? 0) - days);
  }
}

export async function deductLeaveWithAudit(options: {
  balance: InstanceType<typeof LeaveBalance>;
  leaveType: string;
  days: number;
  organizationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  actorId?: mongoose.Types.ObjectId | string;
  requestId?: mongoose.Types.ObjectId | string;
}) {
  const remainingBefore = getRemainingDays(options.balance.toObject(), options.leaveType);
  if (options.days > remainingBefore) {
    throw new Error("INSUFFICIENT_BALANCE");
  }
  deductLeaveFromBalance(options.balance, options.leaveType, options.days);
  await options.balance.save();
  const remainingAfter = getRemainingDays(options.balance.toObject(), options.leaveType);
  await logLeaveBalanceEvent({
    organizationId: options.organizationId,
    userId: options.userId,
    leaveType: options.leaveType,
    eventType: "deduction",
    delta: -options.days,
    balanceAfter: remainingAfter,
    actorId: options.actorId,
    requestId: options.requestId,
  });
}

export async function restoreLeaveWithAudit(options: {
  balance: InstanceType<typeof LeaveBalance>;
  leaveType: string;
  days: number;
  organizationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  actorId?: mongoose.Types.ObjectId | string;
  requestId?: mongoose.Types.ObjectId | string;
  note?: string;
}) {
  restoreLeaveToBalance(options.balance, options.leaveType, options.days);
  await options.balance.save();
  const remainingAfter = getRemainingDays(options.balance.toObject(), options.leaveType);
  await logLeaveBalanceEvent({
    organizationId: options.organizationId,
    userId: options.userId,
    leaveType: options.leaveType,
    eventType: "reversal",
    delta: options.days,
    balanceAfter: remainingAfter,
    actorId: options.actorId,
    requestId: options.requestId,
    note: options.note ?? "Approved leave cancelled — balance restored",
  });
}
