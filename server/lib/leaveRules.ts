import mongoose from "mongoose";
import { LeavePolicy } from "../models";
import { calculateOrgWorkingDays } from "./leaveWorkingDays";

export type PolicyRuleConfig = {
  isUnpaid?: boolean;
  minNoticeDays?: number;
  maxConsecutiveDays?: number;
  requireDocumentAfterDays?: number;
};

export async function getPolicyRuleConfig(
  organizationId: mongoose.Types.ObjectId,
  leaveType: string
): Promise<PolicyRuleConfig & { policy: any | null }> {
  const policy = await LeavePolicy.findOne({
    organizationId,
    key: leaveType,
    isActive: { $ne: false },
  }).lean();

  return {
    policy,
    isUnpaid: !!(policy as any)?.isUnpaid || leaveType === "unpaid",
    minNoticeDays: Number((policy as any)?.minNoticeDays ?? 0) || 0,
    maxConsecutiveDays: Number((policy as any)?.maxConsecutiveDays ?? 0) || 0,
    requireDocumentAfterDays: Number((policy as any)?.requireDocumentAfterDays ?? 0) || 0,
  };
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Business-day notice from today to leave start (weekends excluded; holidays ignored for notice simplicity). */
export function countNoticeBusinessDays(from: Date, to: Date): number {
  let count = 0;
  const cur = startOfDay(from);
  const end = startOfDay(to);
  // Notice is days before start — count weekdays strictly before start
  cur.setDate(cur.getDate() + 1);
  while (cur < end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  // If start is today, notice = 0
  if (startOfDay(to).getTime() <= startOfDay(from).getTime()) return 0;
  // Also count if there's gap — if leave starts tomorrow, 0 full business days notice
  return count;
}

export async function enforceLeavePolicyRules(options: {
  organizationId: mongoose.Types.ObjectId;
  leaveType: string;
  start: Date;
  end: Date;
  totalDays: number;
  halfDay: boolean;
  supportingDocumentUrl?: string;
  asOf?: Date;
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const rules = await getPolicyRuleConfig(options.organizationId, options.leaveType);
  const asOf = options.asOf ?? new Date();

  if (rules.minNoticeDays > 0 && !options.halfDay) {
    const notice = countNoticeBusinessDays(asOf, options.start);
    // For same-day/next-day: use calendar days until start as fallback
    const calendarGap = Math.floor(
      (startOfDay(options.start).getTime() - startOfDay(asOf).getTime()) / (24 * 3600 * 1000)
    );
    const effectiveNotice = Math.max(notice, Math.max(0, calendarGap));
    if (effectiveNotice < rules.minNoticeDays) {
      return {
        ok: false,
        status: 400,
        error: `This leave type requires at least ${rules.minNoticeDays} day(s) advance notice (you have ${effectiveNotice}).`,
      };
    }
  }

  if (rules.maxConsecutiveDays > 0 && options.totalDays > rules.maxConsecutiveDays) {
    return {
      ok: false,
      status: 400,
      error: `Maximum ${rules.maxConsecutiveDays} consecutive day(s) allowed for this leave type (requested ${options.totalDays}).`,
    };
  }

  if (
    rules.requireDocumentAfterDays > 0 &&
    options.totalDays > rules.requireDocumentAfterDays &&
    !options.supportingDocumentUrl
  ) {
    return {
      ok: false,
      status: 400,
      error: `A supporting document is required for ${options.leaveType} leave longer than ${rules.requireDocumentAfterDays} day(s).`,
    };
  }

  // Sanity: if half day, range should span a single calendar day
  if (options.halfDay) {
    const working = await calculateOrgWorkingDays(options.organizationId, options.start, options.end);
    if (working > 1) {
      return {
        ok: false,
        status: 400,
        error: "Half-day leave must be on a single working day.",
      };
    }
  }

  return { ok: true };
}
