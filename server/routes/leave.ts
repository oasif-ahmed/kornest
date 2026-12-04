import { RequestHandler } from "express";
import mongoose from "mongoose";
import { User, LeaveRequest, LeaveBalance, LeavePolicy, Team, HolidayCalendar, Organization } from "../models";
import { requireLeaveContext } from "../lib/leaveContext";
import {
  isLeaveAdmin,
  buildLeaveRequestFilter,
  getVisibleUserIds,
  userIdsToObjectIds,
  getDirectReportIds,
  isManagerWithReports,
} from "../lib/leaveAccess";
import {
  getRemainingDays,
  deductLeaveWithAudit,
  restoreLeaveWithAudit,
  logLeaveBalanceEvent,
} from "../lib/leaveBalance";
import {
  calculateOrgWorkingDays,
  calculateWorkingDays,
  toDateKey,
} from "../lib/leaveWorkingDays";
import { getFyStartMonth, proRateDays } from "../lib/leaveProRate";
import {
  resolveApprovalType,
  buildApprovalFlowForPolicy,
  buildApprovalPreviewSteps,
  resolveActiveDelegate,
  resolveValidReportTo,
} from "../lib/leaveApproval";
import { enforceLeavePolicyRules, getPolicyRuleConfig } from "../lib/leaveRules";

const STANDARD_LEAVE_KEYS = ["annual", "sick", "casual", "parental"] as const;

function serializePopulatedUser(user: any) {
  if (!user || typeof user !== "object") return user;
  return {
    ...user,
    id: user.id ?? user._id?.toString(),
  };
}

function normalizeObjectId(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const obj = value as { toString?: () => string; _id?: unknown };
    if (typeof obj.toString === "function" && obj.toString !== Object.prototype.toString) {
      const asString = obj.toString();
      if (asString && asString !== "[object Object]") return asString;
    }
    if (obj._id) return normalizeObjectId(obj._id);
  }
  return undefined;
}

function serializeLeaveRequest(request: any) {
  if (!request) return request;
  return {
    ...request,
    id: request.id ?? request._id?.toString(),
    userId: serializePopulatedUser(request.userId),
    handoverTo: serializePopulatedUser(request.handoverTo),
    reportTo: serializePopulatedUser(request.reportTo),
    approvalFlow: Array.isArray(request.approvalFlow)
      ? request.approvalFlow.map((step: any) => ({
          ...step,
          userId: normalizeObjectId(step.userId) ?? step.userId,
        }))
      : request.approvalFlow,
  };
}

const POLICY_CATEGORIES = ["annual", "sick", "casual", "parental", "other"] as const;

const DEFAULT_LEAVE_POLICIES = [
  {
    key: "annual",
    category: "annual",
    label: "Annual Leave",
    totalDays: 10,
    description: "Paid time off for rest and personal activities.",
    carryOverDays: 5,
    approvalType: "manager",
    isUnpaid: false,
    minNoticeDays: 3,
    maxConsecutiveDays: 10,
    requireDocumentAfterDays: 0,
    rules: [
      "Must apply at least 3 working days in advance for requests over 2 days.",
      "Maximum 10 consecutive days can be taken at once without HR approval.",
      "Unused days beyond carry-over limit are forfeited at year end.",
    ],
  },
  {
    key: "sick",
    category: "sick",
    label: "Sick Leave",
    totalDays: 10,
    description: "Paid leave for illness and medical recovery.",
    carryOverDays: 0,
    approvalType: "auto",
    isUnpaid: false,
    minNoticeDays: 0,
    maxConsecutiveDays: 0,
    requireDocumentAfterDays: 3,
    rules: [
      "Medical certificate required for absences exceeding 3 consecutive days.",
      "Notification must be made to manager by 9:00 AM on the day of absence.",
    ],
  },
  {
    key: "casual",
    category: "casual",
    label: "Casual Leave",
    totalDays: 5,
    description: "Short-notice leave for personal or urgent matters.",
    carryOverDays: 0,
    approvalType: "manager",
    isUnpaid: false,
    minNoticeDays: 0,
    maxConsecutiveDays: 0,
    requireDocumentAfterDays: 0,
    rules: [
      "Maximum 2 consecutive casual leave days without prior notice.",
      "Cannot be combined with annual leave in the same week.",
    ],
  },
  {
    key: "parental",
    category: "parental",
    label: "Parental Leave",
    totalDays: 90,
    description: "Parental leave for maternity, paternity, and adoption.",
    carryOverDays: 0,
    approvalType: "hr",
    isUnpaid: false,
    minNoticeDays: 0,
    maxConsecutiveDays: 0,
    requireDocumentAfterDays: 0,
    rules: [
      "Apply at least 30 days before the expected start date when possible.",
      "Supporting documentation may be required for HR review.",
    ],
  },
  {
    key: "unpaid",
    category: "other",
    label: "Unpaid Leave",
    totalDays: 0,
    description: "Leave without pay — does not deduct from leave balances.",
    carryOverDays: 0,
    approvalType: "manager",
    isUnpaid: true,
    minNoticeDays: 0,
    maxConsecutiveDays: 0,
    requireDocumentAfterDays: 0,
    rules: ["Does not deduct from paid leave balances."],
  },
] as const;

const ROLE_TIER_MULTIPLIERS = [
  { role: "Full-time", multiplier: 1 },
  { role: "Part-time", multiplier: 0.5 },
  { role: "Contract", multiplier: 0.67 },
  { role: "Intern", multiplier: 0.33 },
] as const;

const APPLICATION_RULES = [
  {
    title: "Advance notice required",
    description: "Minimum 3 working days notice for planned leave. Exceptions apply for emergencies.",
  },
  {
    title: "Manager approval required",
    description: "All leave except sick leave (3 days or fewer) must be approved by the direct manager.",
  },
] as const;

function roundDays(value: number) {
  return Math.max(0, Math.round(value * 10) / 10);
}

function resolvePolicyCategory(policy: { key?: string; category?: string }) {
  if (policy.category && POLICY_CATEGORIES.includes(policy.category as (typeof POLICY_CATEGORIES)[number])) {
    return policy.category;
  }
  if (policy.key && STANDARD_LEAVE_KEYS.includes(policy.key as (typeof STANDARD_LEAVE_KEYS)[number])) {
    return policy.key;
  }
  return "other";
}

function enrichPolicy(policy: any) {
  const defaults = DEFAULT_LEAVE_POLICIES.find((item) => item.key === policy.key);
  const category = resolvePolicyCategory(policy);
  return {
    id: policy.id ?? policy._id?.toString(),
    key: policy.key,
    category,
    label: policy.label,
    totalDays: policy.totalDays,
    description: policy.description ?? defaults?.description ?? "",
    carryOverDays: policy.carryOverDays ?? defaults?.carryOverDays ?? 0,
    approvalType: policy.approvalType ?? defaults?.approvalType ?? "manager",
    rules: policy.rules?.length ? policy.rules : defaults?.rules ?? [],
    isActive: policy.isActive ?? true,
    isUnpaid: policy.isUnpaid ?? defaults?.isUnpaid ?? false,
    minNoticeDays: policy.minNoticeDays ?? defaults?.minNoticeDays ?? 0,
    maxConsecutiveDays: policy.maxConsecutiveDays ?? defaults?.maxConsecutiveDays ?? 0,
    requireDocumentAfterDays: policy.requireDocumentAfterDays ?? defaults?.requireDocumentAfterDays ?? 0,
  };
}

/** Seed any standard leave policies (annual/sick/casual/parental/unpaid) that don't yet exist for the org. */
async function ensureDefaultLeavePolicies(organizationId: mongoose.Types.ObjectId) {
  const existing = await LeavePolicy.find({ organizationId });
  if (existing.length === 0) {
    await LeavePolicy.insertMany(
      DEFAULT_LEAVE_POLICIES.map((policy) => ({
        ...policy,
        organizationId,
      }))
    );
    return;
  }

  const existingKeys = new Set(existing.map((policy: any) => policy.key));
  const missing = DEFAULT_LEAVE_POLICIES.filter((policy) => !existingKeys.has(policy.key));
  if (missing.length > 0) {
    await LeavePolicy.insertMany(
      missing.map((policy) => ({
        ...policy,
        organizationId,
      }))
    );
  }
}

function slugifyPolicyKey(label: string) {
  const slug = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "custom-policy";
}

async function getPolicyTotalsForOrg(organizationId: mongoose.Types.ObjectId) {
  await ensureDefaultLeavePolicies(organizationId);
  const policies = await LeavePolicy.find({ organizationId, isActive: { $ne: false } }).lean();
  const totals = {
    annualTotal: 10,
    sickTotal: 10,
    casualTotal: 5,
    parentalTotal: 90,
  };
  for (const policy of policies) {
    if (policy.key === "annual") totals.annualTotal = policy.totalDays;
    if (policy.key === "sick") totals.sickTotal = policy.totalDays;
    if (policy.key === "casual") totals.casualTotal = policy.totalDays;
    if (policy.key === "parental") totals.parentalTotal = policy.totalDays;
  }
  return totals;
}

function upsertPolicyAssignment(balance: any, policy: any) {
  if (!balance.policyAssignments) balance.policyAssignments = [];
  const category = resolvePolicyCategory(policy);
  const policyId = (policy._id ?? policy.id)?.toString();
  const policyKey = policy.key;
  const assignment = {
    policyId: policy._id ?? policy.id,
    policyKey,
    policyLabel: policy.label,
    category,
    totalDays: policy.totalDays,
    assignedAt: new Date(),
  };

  // Upsert by policy identity only — keep other categories AND other keys in the same category.
  balance.policyAssignments = balance.policyAssignments.filter((item: any) => {
    if (policyId && item.policyId?.toString() === policyId) return false;
    if (policyKey && item.policyKey === policyKey) return false;
    return true;
  });
  balance.policyAssignments.push(assignment);
}

function applyPolicyToBalance(balance: any, policy: any) {
  const key = policy.key as string;

  // Exact standard keys (annual/sick/casual/parental) use the dedicated total slots.
  // Custom policies (e.g. "Annual Leave Lead") always push as extra entitlements so both can coexist.
  if (STANDARD_LEAVE_KEYS.includes(key as (typeof STANDARD_LEAVE_KEYS)[number])) {
    const totalField = `${key}Total`;
    balance[totalField] = policy.totalDays;
    upsertPolicyAssignment(balance, policy);
    return;
  }

  if (!balance.extraEntitlements) balance.extraEntitlements = [];
  const existing = balance.extraEntitlements.find((item: any) => item.policyKey === key);
  if (existing) {
    existing.totalDays = policy.totalDays;
    existing.label = policy.label;
    existing.policyId = policy._id ?? policy.id;
  } else {
    balance.extraEntitlements.push({
      policyKey: key,
      policyId: policy._id ?? policy.id,
      label: policy.label,
      totalDays: policy.totalDays,
      usedDays: 0,
    });
  }
  upsertPolicyAssignment(balance, policy);
}

/** Refresh totals only for policies already assigned to this employee — never auto-grant all org policies. */
async function syncBalanceFromOrgPolicies(
  balance: InstanceType<typeof LeaveBalance>,
  organizationId: mongoose.Types.ObjectId
) {
  const assignments = (balance as any).policyAssignments ?? [];
  if (!assignments.length) return balance;

  await ensureDefaultLeavePolicies(organizationId);
  const policies = await LeavePolicy.find({
    organizationId,
    isActive: { $ne: false },
  });
  const byKey = new Map(policies.map((p) => [p.key, p]));
  const byId = new Map(policies.map((p) => [p._id.toString(), p]));

  let changed = false;
  for (const assignment of assignments) {
    const policy =
      (assignment.policyId && byId.get(assignment.policyId.toString())) ||
      byKey.get(assignment.policyKey);
    if (!policy) continue;
    if (assignment.totalDays !== policy.totalDays || assignment.policyLabel !== policy.label) {
      applyPolicyToBalance(balance, policy);
      changed = true;
    }
  }

  if (changed) {
    await balance.save();
  }
  return balance;
}

/** When a policy's days change, update only employees who already have that policy assigned. */
async function syncOrgBalancesForPolicy(
  organizationId: mongoose.Types.ObjectId,
  policy: InstanceType<typeof LeavePolicy>
) {
  const policyId = policy._id.toString();
  const balances = await LeaveBalance.find({
    organizationId,
    $or: [
      { "policyAssignments.policyKey": policy.key },
      { "policyAssignments.policyId": policy._id },
      { "extraEntitlements.policyKey": policy.key },
    ],
  });
  for (const balance of balances) {
    const hasAssignment = (balance.policyAssignments ?? []).some(
      (item: any) => item.policyKey === policy.key || item.policyId?.toString() === policyId
    );
    const hasExtra = (balance.extraEntitlements ?? []).some(
      (item: any) => item.policyKey === policy.key || item.policyId?.toString() === policyId
    );
    if (!hasAssignment && !hasExtra) continue;
    applyPolicyToBalance(balance, policy);
    await balance.save();
  }
}

function removePolicyFromBalance(balance: any, assignment: any) {
  const key = assignment.policyKey as string;
  if (STANDARD_LEAVE_KEYS.includes(key as (typeof STANDARD_LEAVE_KEYS)[number])) {
    const usedField = `${key}Used`;
    const totalField = `${key}Total`;
    if ((balance[usedField] ?? 0) > 0) {
      throw new Error(`Cannot remove ${assignment.policyLabel || key} while ${balance[usedField]} day(s) are already used`);
    }
    balance[totalField] = 0;
  } else {
    const extra = balance.extraEntitlements?.find(
      (item: any) => item.policyKey === assignment.policyKey || item.policyId?.toString() === assignment.policyId?.toString()
    );
    if (extra && (extra.usedDays ?? 0) > 0) {
      throw new Error(`Cannot remove ${assignment.policyLabel} while ${extra.usedDays} day(s) are already used`);
    }
    balance.extraEntitlements = (balance.extraEntitlements ?? []).filter(
      (item: any) =>
        item.policyKey !== assignment.policyKey &&
        item.policyId?.toString() !== assignment.policyId?.toString()
    );
  }

  balance.policyAssignments = (balance.policyAssignments ?? []).filter((item: any) => {
    if (assignment.policyId && item.policyId?.toString() === assignment.policyId?.toString()) {
      return false;
    }
    if (assignment.policyKey && item.policyKey === assignment.policyKey) {
      return false;
    }
    return true;
  });
}

function buildLegacyAssignmentsFromBalance(balance: any) {
  const assignments: any[] = [];
  for (const key of STANDARD_LEAVE_KEYS) {
    const total = balance[`${key}Total`];
    if (total > 0) {
      assignments.push({
        policyId: null,
        policyKey: key,
        policyLabel: `${key.charAt(0).toUpperCase()}${key.slice(1)} Leave`,
        category: key,
        totalDays: total,
        assignedAt: balance.updatedAt ?? balance.createdAt,
        isLegacy: true,
      });
    }
  }
  for (const extra of balance.extraEntitlements ?? []) {
    assignments.push({
      policyId: extra.policyId,
      policyKey: extra.policyKey,
      policyLabel: extra.label,
      category: "other",
      totalDays: extra.totalDays,
      assignedAt: balance.updatedAt ?? balance.createdAt,
      isLegacy: !extra.policyId,
    });
  }
  return assignments;
}

function deductLeaveFromBalance(balance: any, leaveType: string, days: number) {
  if (leaveType === "annual") balance.annualUsed += days;
  else if (leaveType === "sick") balance.sickUsed += days;
  else if (leaveType === "casual") balance.casualUsed += days;
  else if (leaveType === "parental") balance.parentalUsed += days;
  else if (balance.extraEntitlements?.length) {
    const extra = balance.extraEntitlements.find((item: any) => item.policyKey === leaveType);
    if (extra) extra.usedDays = (extra.usedDays ?? 0) + days;
  }
}

async function ensureUserLeaveBalance(
  userId: mongoose.Types.ObjectId,
  organizationId: mongoose.Types.ObjectId,
  manualTotals?: Partial<Record<(typeof STANDARD_LEAVE_KEYS)[number], number>>
) {
  let balance = await LeaveBalance.findOne({ userId });
  if (!balance) {
    // Start empty — entitlements come from Assignments (push per employee).
    balance = await LeaveBalance.create({
      userId,
      organizationId,
      annualTotal: manualTotals?.annual ?? 0,
      annualUsed: 0,
      sickTotal: manualTotals?.sick ?? 0,
      sickUsed: 0,
      casualTotal: manualTotals?.casual ?? 0,
      casualUsed: 0,
      parentalTotal: manualTotals?.parental ?? 0,
      parentalUsed: 0,
      extraEntitlements: [],
      policyAssignments: [],
    });
  } else {
    balance = await syncBalanceFromOrgPolicies(balance, organizationId);
    if (pruneUnassignedEntitlements(balance)) {
      await balance.save();
    }
  }
  return balance;
}

function getAssignedPolicyKeys(balance: any): Set<string> {
  const keys = new Set<string>();
  for (const item of balance?.policyAssignments ?? []) {
    if (item?.policyKey) keys.add(item.policyKey);
  }
  // Legacy balances with totals but no assignment rows
  if (!(balance?.policyAssignments?.length)) {
    for (const key of STANDARD_LEAVE_KEYS) {
      if ((balance?.[`${key}Total`] ?? 0) > 0 || (balance?.[`${key}Used`] ?? 0) > 0) {
        keys.add(key);
      }
    }
    for (const item of balance?.extraEntitlements ?? []) {
      if (item?.policyKey) keys.add(item.policyKey);
    }
  }
  return keys;
}

function balanceHasLeaveType(balance: any, leaveType: string): boolean {
  return getAssignedPolicyKeys(balance).has(leaveType);
}

/** Drop leftover entitlements that are not in policyAssignments (old auto-sync junk). */
function pruneUnassignedEntitlements(balance: any): boolean {
  const assignments = balance.policyAssignments ?? [];
  if (!assignments.length) return false;

  const assignedKeys = new Set(
    assignments.map((item: any) => item.policyKey).filter(Boolean)
  );
  let changed = false;

  const extras = balance.extraEntitlements ?? [];
  const prunedExtras = extras.filter((item: any) => assignedKeys.has(item.policyKey));
  if (prunedExtras.length !== extras.length) {
    balance.extraEntitlements = prunedExtras;
    changed = true;
  }

  for (const key of STANDARD_LEAVE_KEYS) {
    if (assignedKeys.has(key)) continue;
    const totalField = `${key}Total`;
    const usedField = `${key}Used`;
    if ((balance[usedField] ?? 0) === 0 && (balance[totalField] ?? 0) !== 0) {
      balance[totalField] = 0;
      changed = true;
    }
  }

  return changed;
}

async function finalizeLeaveApproval(
  request: InstanceType<typeof LeaveRequest>,
  actorId: string,
  actorName: string,
  options?: { isUnpaid?: boolean }
) {
  const isUnpaid =
    options?.isUnpaid ??
    (await getPolicyRuleConfig(request.organizationId, request.leaveType)).isUnpaid;
  if (!isUnpaid) {
    const balance = await ensureUserLeaveBalance(request.userId, request.organizationId);
    await deductLeaveWithAudit({
      balance,
      leaveType: request.leaveType,
      days: request.totalDays,
      organizationId: request.organizationId,
      userId: request.userId,
      actorId,
      requestId: request._id,
    });
  }
  request.approvedBy = actorName;
}

async function resolveAssignmentUserIds(
  organizationId: mongoose.Types.ObjectId,
  options: { userIds?: string[]; department?: string; teamId?: string }
) {
  const ids = new Set<string>();

  if (options.userIds?.length) {
    for (const id of options.userIds) {
      if (mongoose.Types.ObjectId.isValid(id)) ids.add(id);
    }
  }

  if (options.department?.trim()) {
    const deptUsers = await User.find({
      organizationId,
      department: options.department.trim(),
    }).select("_id");
    deptUsers.forEach((user) => ids.add(user._id.toString()));
  }

  if (options.teamId && mongoose.Types.ObjectId.isValid(options.teamId)) {
    const team = await Team.findOne({ _id: options.teamId, organizationId });
    if (team?.members?.length) {
      team.members.forEach((memberId) => ids.add(memberId.toString()));
    }
  }

  const users = await User.find({
    _id: { $in: Array.from(ids) },
    organizationId,
  }).select("_id");

  return users.map((user) => user._id);
}

// 1. GET /api/leave/balance
export const getLeaveBalance: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const userId = ctx.user._id.toString();
    let balance = await ensureUserLeaveBalance(ctx.user._id, ctx.user.organizationId);

    const balanceJson = balance.toJSON();
    // Do not invent assignments from leftover totals — only real Assignments entries.
    res.json(balanceJson);
  } catch (error) {
    console.error("[getLeaveBalance] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 2. GET /api/leave/requests
export const getLeaveRequests: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "50"), 10) || 50));
    const status = req.query.status as string | undefined;
    const department = req.query.department as string | undefined;
    const scope = req.query.scope as "team" | "mine" | "all" | undefined;
    const queryUserId = req.query.userId as string;

    const filter = await buildLeaveRequestFilter(ctx.user, { userId: queryUserId, scope, department, status });
    if (!filter) {
      return res.status(403).json({ error: "You are not authorized to view these leave requests" });
    }

    const total = await LeaveRequest.countDocuments(filter);
    const requests = await LeaveRequest.find(filter)
      .populate("userId", "firstName lastName avatarUrl title department role")
      .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      requests: requests.map(serializeLeaveRequest),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("[getLeaveRequests] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 3. POST /api/leave/requests
export const createLeaveRequest: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;

    const userId = ctx.user._id.toString();
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      return res.status(404).json({ error: "User not found" });
    }

    const { leaveType, startDate, endDate, handoverTo, reportTo, halfDay, supportingDocumentUrl } = req.body;
    let { reason } = req.body;

    const isDraft = req.body.status === "draft" || req.body.asDraft === true;

    if (!leaveType || !startDate || !endDate) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    if (!isDraft) {
      if (typeof reason !== "string" || reason.trim().length < 10) {
        return res.status(400).json({ error: "Reason must be at least 10 characters" });
      }
    } else {
      if (reason !== undefined && typeof reason !== "string") {
        return res.status(400).json({ error: "Reason must be a string" });
      }
      reason = typeof reason === "string" && reason.trim() ? reason : "(draft)";
    }

    if (halfDay && !req.body.halfDayPeriod) {
      return res.status(400).json({ error: "halfDayPeriod must be 'am' or 'pm' when halfDay is true" });
    }
    if (halfDay && !["am", "pm"].includes(req.body.halfDayPeriod)) {
      return res.status(400).json({ error: "halfDayPeriod must be 'am' or 'pm'" });
    }
    const halfDayPeriod = halfDay ? (req.body.halfDayPeriod === "pm" ? "pm" : "am") : undefined;

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
      return res.status(400).json({ error: "Invalid date range" });
    }

    const docUrl =
      typeof supportingDocumentUrl === "string" && supportingDocumentUrl.trim()
        ? supportingDocumentUrl.trim()
        : undefined;
    const resolvedHandoverTo =
      handoverTo && mongoose.Types.ObjectId.isValid(handoverTo) ? handoverTo : undefined;

    const approvalTypeEarly = await resolveApprovalType(currentUser.organizationId, leaveType);
    let resolvedReportTo: mongoose.Types.ObjectId | undefined;
    if (reportTo) {
      const reportCheck = await resolveValidReportTo(currentUser.organizationId, currentUser._id, reportTo);
      if (!reportCheck.ok) {
        return res.status(400).json({ error: reportCheck.error });
      }
      resolvedReportTo = reportCheck.id;
    } else if (!isDraft && approvalTypeEarly === "manager") {
      return res.status(400).json({ error: "Please select who this leave request reports to" });
    }

    const orgId = currentUser.organizationId.toString();

    // Drafts skip overlap/balance/policy-rule checks entirely — they aren't submitted for approval yet.
    if (isDraft) {
      const totalDays = halfDay ? 0.5 : await calculateOrgWorkingDays(currentUser.organizationId, start, end);

      const draftRequest = await LeaveRequest.create({
        userId,
        leaveType,
        startDate: start,
        endDate: end,
        totalDays,
        halfDay: !!halfDay,
        halfDayPeriod,
        reason,
        handoverTo: resolvedHandoverTo,
        reportTo: resolvedReportTo,
        supportingDocumentUrl: docUrl,
        organizationId: currentUser.organizationId,
        approvalFlow: [],
        status: "draft",
      });

      const populated = await LeaveRequest.findById(draftRequest._id)
        .populate("userId", "firstName lastName avatarUrl title department")
        .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName")

        .lean();

      return res.status(201).json(serializeLeaveRequest(populated));
    }

    const overlap = await LeaveRequest.findOne({
      userId: currentUser._id,
      organizationId: currentUser.organizationId,
      status: { $in: ["pending", "approved"] },
      startDate: { $lte: end },
      endDate: { $gte: start },
    });
    if (overlap) {
      return res.status(409).json({
        error: "You already have a pending or approved leave request overlapping these dates.",
        conflictingRequestId: overlap._id.toString(),
      });
    }

    const totalDays = halfDay ? 0.5 : await calculateOrgWorkingDays(currentUser.organizationId, start, end);

    const ruleCheck = await enforceLeavePolicyRules({
      organizationId: currentUser.organizationId,
      leaveType,
      start,
      end,
      totalDays,
      halfDay: !!halfDay,
      supportingDocumentUrl: docUrl,
    });
    if (ruleCheck.ok === false) {
      return res.status(ruleCheck.status).json({ error: ruleCheck.error });
    }

    const ruleConfig = await getPolicyRuleConfig(currentUser.organizationId, leaveType);

    const balance = await ensureUserLeaveBalance(currentUser._id, currentUser.organizationId);
    if (!balanceHasLeaveType(balance.toObject(), leaveType)) {
      return res.status(400).json({
        error: "This leave type is not assigned to you. Ask HR to assign a leave policy first.",
      });
    }
    if (!ruleConfig.isUnpaid) {
      const remaining = getRemainingDays(balance.toObject(), leaveType);
      if (totalDays > remaining) {
        return res.status(400).json({
          error: `Insufficient balance. You have ${remaining} day(s) remaining but requested ${totalDays}.`,
        });
      }
    }

    const approvalType = await resolveApprovalType(currentUser.organizationId, leaveType);
    const requesterName = `${currentUser.firstName} ${currentUser.lastName}`;

    if (approvalType === "auto") {
      const newRequest = await LeaveRequest.create({
        userId,
        leaveType,
        startDate: start,
        endDate: end,
        totalDays,
        halfDay: !!halfDay,
        halfDayPeriod,
        reason,
        handoverTo: resolvedHandoverTo,
        reportTo: resolvedReportTo,
        supportingDocumentUrl: docUrl,
        organizationId: currentUser.organizationId,
        approvalFlow: [],
        status: "approved",
        approvedBy: "Auto-approved",
      });

      if (!ruleConfig.isUnpaid) {
        await deductLeaveWithAudit({
          balance,
          leaveType,
          days: totalDays,
          organizationId: currentUser.organizationId,
          userId: currentUser._id,
          actorId: userId,
          requestId: newRequest._id,
        });
      }

      const populated = await LeaveRequest.findById(newRequest._id)
        .populate("userId", "firstName lastName avatarUrl title department")
        .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName")

        .lean();

      res.status(201).json(serializeLeaveRequest(populated));

      const { notifyInBackground, notifyLeaveOutcome } = await import("../services/notificationService");
      notifyInBackground(
        notifyLeaveOutcome({
          organizationId: orgId,
          requestId: newRequest._id.toString(),
          requesterUserId: userId,
          approved: true,
          actorId: userId,
          actorName: "System",
        })
      );
      return;
    }

    const approvalFlow = await buildApprovalFlowForPolicy(currentUser, approvalType, resolvedReportTo);

    const newRequest = await LeaveRequest.create({
      userId,
      leaveType,
      startDate: start,
      endDate: end,
      totalDays,
      halfDay: !!halfDay,
      halfDayPeriod,
      reason,
      handoverTo: resolvedHandoverTo,
      reportTo: resolvedReportTo,
      supportingDocumentUrl: docUrl,
      organizationId: currentUser.organizationId,
      approvalFlow,
      status: "pending",
    });

    const populated = await LeaveRequest.findById(newRequest._id)
      .populate("userId", "firstName lastName avatarUrl title department")
      .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName")

      .lean();

    res.status(201).json(serializeLeaveRequest(populated));

    const pendingApprover = approvalFlow.find((step) => step.status === "pending");
    if (pendingApprover?.userId) {
      const { notifyInBackground, notifyLeavePendingApproval } = await import(
        "../services/notificationService"
      );
      notifyInBackground(
        notifyLeavePendingApproval({
          organizationId: orgId,
          requestId: newRequest._id.toString(),
          approverUserId: pendingApprover.userId.toString(),
          requesterName,
          leaveType,
          totalDays,
          actorId: userId,
          actorName: requesterName,
        })
      );
    }
  } catch (error) {
    console.error("[createLeaveRequest] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 4. PATCH /api/leave/requests/:id
export const updateLeaveRequest: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;

    const userId = ctx.user._id.toString();
    const id = req.params.id as string;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid request ID" });
    }

    const request = await LeaveRequest.findOne({
      _id: id,
      organizationId: ctx.user.organizationId,
    });
    if (!request) {
      return res.status(404).json({ error: "Leave request not found" });
    }

    const { rejectReason } = req.body;
    let action = req.body.action;
    if (!action && request.status === "draft") {
      action = "update";
    }
    const VALID_ACTIONS = ["approve", "reject", "cancel", "submit", "update"];
    if (!VALID_ACTIONS.includes(action)) {
      return res
        .status(400)
        .json({ error: "Invalid action. Must be 'approve', 'reject', 'cancel', 'submit', or 'update'" });
    }

    const currentUser = await User.findById(userId);
    if (!currentUser) {
      return res.status(404).json({ error: "User not found" });
    }
    const isAdmin = isLeaveAdmin(currentUser);
    const actorName = `${currentUser.firstName} ${currentUser.lastName}`;
    const isRequester = request.userId.toString() === userId;

    // Draft editing (LEAVE-P2-003): only the requester may edit a not-yet-submitted request.
    if (action === "update") {
      if (!isRequester) {
        return res.status(403).json({ error: "Only the requester can edit this draft" });
      }
      if (request.status !== "draft") {
        return res.status(400).json({ error: "Only draft requests can be edited" });
      }

      const { startDate, endDate, reason, leaveType, halfDay, halfDayPeriod, supportingDocumentUrl } = req.body;
      if (leaveType !== undefined) request.leaveType = leaveType;
      if (startDate !== undefined) request.startDate = new Date(startDate);
      if (endDate !== undefined) request.endDate = new Date(endDate);
      if (reason !== undefined) {
        request.reason = typeof reason === "string" && reason.trim() ? reason : "(draft)";
      }
      if (halfDay !== undefined) request.halfDay = !!halfDay;
      if (halfDayPeriod !== undefined) {
        request.halfDayPeriod = halfDayPeriod === "pm" ? "pm" : "am";
      }
      if (supportingDocumentUrl !== undefined) {
        request.supportingDocumentUrl =
          typeof supportingDocumentUrl === "string" && supportingDocumentUrl.trim()
            ? supportingDocumentUrl.trim()
            : undefined;
      }

      const draftStart = new Date(request.startDate);
      const draftEnd = new Date(request.endDate);
      if (isNaN(draftStart.getTime()) || isNaN(draftEnd.getTime()) || draftStart > draftEnd) {
        return res.status(400).json({ error: "Invalid date range" });
      }

      request.totalDays = request.halfDay
        ? 0.5
        : await calculateOrgWorkingDays(request.organizationId, draftStart, draftEnd);

      await request.save();

      const populated = await LeaveRequest.findById(request._id)
        .populate("userId", "firstName lastName avatarUrl title department role")
        .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName");
      return res.json(populated);
    }

    // Draft submission (LEAVE-P2-003): re-run the same validation createLeaveRequest performs.
    if (action === "submit") {
      if (!isRequester) {
        return res.status(403).json({ error: "Only the requester can submit this draft" });
      }
      if (request.status !== "draft") {
        return res.status(400).json({ error: "Only draft requests can be submitted" });
      }

      if (!request.reason || request.reason.trim().length < 10 || request.reason.trim() === "(draft)") {
        return res.status(400).json({ error: "Reason must be at least 10 characters before submitting" });
      }

      const submitStart = new Date(request.startDate);
      const submitEnd = new Date(request.endDate);

      const overlap = await LeaveRequest.findOne({
        _id: { $ne: request._id },
        userId: request.userId,
        organizationId: request.organizationId,
        status: { $in: ["pending", "approved"] },
        startDate: { $lte: submitEnd },
        endDate: { $gte: submitStart },
      });
      if (overlap) {
        return res.status(409).json({
          error: "You already have a pending or approved leave request overlapping these dates.",
          conflictingRequestId: overlap._id.toString(),
        });
      }

      const ruleCheck = await enforceLeavePolicyRules({
        organizationId: request.organizationId,
        leaveType: request.leaveType,
        start: submitStart,
        end: submitEnd,
        totalDays: request.totalDays,
        halfDay: !!request.halfDay,
        supportingDocumentUrl: request.supportingDocumentUrl,
      });
      if (ruleCheck.ok === false) {
        return res.status(ruleCheck.status).json({ error: ruleCheck.error });
      }

      const ruleConfig = await getPolicyRuleConfig(request.organizationId, request.leaveType);
      const submitBalance = await ensureUserLeaveBalance(request.userId, request.organizationId);
      if (!balanceHasLeaveType(submitBalance.toObject(), request.leaveType)) {
        return res.status(400).json({
          error: "This leave type is not assigned to you. Ask HR to assign a leave policy first.",
        });
      }
      if (!ruleConfig.isUnpaid) {
        const remaining = getRemainingDays(submitBalance.toObject(), request.leaveType);
        if (request.totalDays > remaining) {
          return res.status(400).json({
            error: `Insufficient balance. You have ${remaining} day(s) remaining but requested ${request.totalDays}.`,
          });
        }
      }

      const approvalType = await resolveApprovalType(request.organizationId, request.leaveType);
      const requesterName = `${currentUser.firstName} ${currentUser.lastName}`;
      const orgId = request.organizationId.toString();

      let resolvedReportTo: mongoose.Types.ObjectId | undefined;
      const reportToInput = req.body.reportTo ?? (request as any).reportTo;
      if (approvalType === "manager") {
        const reportCheck = await resolveValidReportTo(
          request.organizationId,
          currentUser._id,
          reportToInput?._id ?? reportToInput
        );
        if (!reportCheck.ok) {
          return res.status(400).json({ error: reportCheck.error });
        }
        resolvedReportTo = reportCheck.id;
        (request as any).reportTo = resolvedReportTo;
      } else if (reportToInput) {
        const reportCheck = await resolveValidReportTo(
          request.organizationId,
          currentUser._id,
          reportToInput?._id ?? reportToInput
        );
        if (reportCheck.ok) {
          resolvedReportTo = reportCheck.id;
          (request as any).reportTo = resolvedReportTo;
        }
      }

      if (approvalType === "auto") {
        request.status = "approved";
        request.approvalFlow = [] as any;
        request.approvedBy = "Auto-approved";

        if (!ruleConfig.isUnpaid) {
          await deductLeaveWithAudit({
            balance: submitBalance,
            leaveType: request.leaveType,
            days: request.totalDays,
            organizationId: request.organizationId,
            userId: request.userId,
            actorId: userId,
            requestId: request._id,
          });
        }

        await request.save();

        const populated = await LeaveRequest.findById(request._id)
          .populate("userId", "firstName lastName avatarUrl title department role")
          .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName")
;
        res.json(populated);

        const { notifyInBackground, notifyLeaveOutcome } = await import("../services/notificationService");
        notifyInBackground(
          notifyLeaveOutcome({
            organizationId: orgId,
            requestId: request._id.toString(),
            requesterUserId: userId,
            approved: true,
            actorId: userId,
            actorName: "System",
          })
        );
        return;
      }

      const approvalFlow = await buildApprovalFlowForPolicy(currentUser, approvalType, resolvedReportTo);
      request.status = "pending";
      request.approvalFlow = approvalFlow as any;
      await request.save();

      const populated = await LeaveRequest.findById(request._id)
        .populate("userId", "firstName lastName avatarUrl title department role")
        .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName")
;
      res.json(populated);

      const pendingApprover = approvalFlow.find((step) => step.status === "pending");
      if (pendingApprover?.userId) {
        const { notifyInBackground, notifyLeavePendingApproval } = await import(
          "../services/notificationService"
        );
        notifyInBackground(
          notifyLeavePendingApproval({
            organizationId: orgId,
            requestId: request._id.toString(),
            approverUserId: pendingApprover.userId.toString(),
            requesterName,
            leaveType: request.leaveType,
            totalDays: request.totalDays,
            actorId: userId,
            actorName: requesterName,
          })
        );
      }
      return;
    }

    if (action === "cancel") {
      if (request.status === "draft") {
        if (!isRequester && !isAdmin) {
          return res.status(403).json({ error: "You are not authorized to cancel this request" });
        }
        request.status = "cancelled";
        await request.save();

        const populated = await LeaveRequest.findById(request._id)
          .populate("userId", "firstName lastName avatarUrl title department role")
          .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName");
        return res.json(populated);
      }

      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const wasApproved = request.status === "approved";

      if (request.status === "pending") {
        if (!isRequester && !isAdmin) {
          return res.status(403).json({ error: "You are not authorized to cancel this request" });
        }
      } else if (wasApproved) {
        if (!isAdmin) {
          return res.status(403).json({ error: "Only an admin can cancel an approved leave request" });
        }
        if (new Date(request.startDate) <= startOfToday) {
          return res.status(400).json({ error: "Only future approved leave can be cancelled" });
        }
      } else {
        return res.status(400).json({ error: "Only pending or approved (future) requests can be cancelled" });
      }

      const requesterId = request.userId.toString();
      const pendingStep = request.approvalFlow.find((step: any) => step.status === "pending");
      request.status = "cancelled";
      request.approvalFlow.forEach((step: any) => {
        if (step.status === "pending") step.status = "done";
        step.updatedAt = new Date();
      });
      await request.save();

      if (wasApproved) {
        const balance = await ensureUserLeaveBalance(request.userId, request.organizationId);
        await restoreLeaveWithAudit({
          balance,
          leaveType: request.leaveType,
          days: request.totalDays,
          organizationId: request.organizationId,
          userId: request.userId,
          actorId: userId,
          requestId: request._id,
          note: `Approved leave cancelled by ${actorName}`,
        });
      }

      const populated = await LeaveRequest.findById(request._id)
        .populate("userId", "firstName lastName avatarUrl title department role")
        .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName");
      res.json(populated);

      const { notifyInBackground, notifyLeaveCancelled } = await import(
        "../services/notificationService"
      );

      if (wasApproved) {
        notifyInBackground(
          notifyLeaveCancelled({
            organizationId: request.organizationId.toString(),
            requestId: request._id.toString(),
            approverUserId: requesterId,
            requesterName: actorName,
            actorId: userId,
            actorName,
            notifyEmployeeUserId: requesterId,
          })
        );
      } else if (pendingStep?.userId) {
        notifyInBackground(
          notifyLeaveCancelled({
            organizationId: request.organizationId.toString(),
            requestId: request._id.toString(),
            approverUserId: pendingStep.userId.toString(),
            requesterName: actorName,
            actorId: userId,
            actorName,
          })
        );
      }
      return;
    }

    if (action === "reject") {
      if (typeof rejectReason !== "string" || rejectReason.trim().length < 5) {
        return res.status(400).json({ error: "A rejection reason of at least 5 characters is required" });
      }
    }

    let currentStepIndex = request.approvalFlow.findIndex(
      (step: any) => step.userId.toString() === userId && step.status === "pending"
    );

    let actingAsDelegate = false;
    if (currentStepIndex === -1) {
      const pendingIndex = request.approvalFlow.findIndex((step: any) => step.status === "pending");
      if (pendingIndex !== -1) {
        const pendingStep = request.approvalFlow[pendingIndex];
        const delegate = await resolveActiveDelegate(pendingStep.userId);
        if (delegate && delegate.delegateId.toString() === userId) {
          actingAsDelegate = true;
          currentStepIndex = pendingIndex;
          // Rewrite the step to record the acting delegate, keeping the original approver for audit.
          request.approvalFlow[pendingIndex].delegatedFromId = pendingStep.userId;
          request.approvalFlow[pendingIndex].userId = new mongoose.Types.ObjectId(userId);
        }
      }
    }

    if (currentStepIndex === -1 && !isAdmin) {
      return res.status(403).json({ error: "You are not authorized to act on this request at this stage" });
    }

    const finalizeName = actingAsDelegate ? `${actorName} (delegate)` : actorName;

    if (action === "reject") {
      request.status = "rejected";
      request.rejectReason = rejectReason.trim();
      if (currentStepIndex !== -1) {
        request.approvalFlow[currentStepIndex].status = "done";
        request.approvalFlow[currentStepIndex].updatedAt = new Date();
      }
      request.approvedBy = finalizeName;
      await request.save();
    } else {
      const willFinalize =
        currentStepIndex === -1 ||
        currentStepIndex + 1 >= request.approvalFlow.length;

      let isUnpaidLeaveType = false;
      if (willFinalize) {
        isUnpaidLeaveType = (await getPolicyRuleConfig(request.organizationId, request.leaveType)).isUnpaid;
        if (!isUnpaidLeaveType) {
          const balance = await ensureUserLeaveBalance(request.userId, request.organizationId);
          const remaining = getRemainingDays(balance.toObject(), request.leaveType);
          if (request.totalDays > remaining) {
            return res.status(400).json({
              error: `Insufficient balance. Employee has ${remaining} day(s) remaining but request requires ${request.totalDays}.`,
            });
          }
        }
      }

      if (currentStepIndex !== -1) {
        request.approvalFlow[currentStepIndex].status = "done";
        request.approvalFlow[currentStepIndex].updatedAt = new Date();

        if (currentStepIndex + 1 < request.approvalFlow.length) {
          request.approvalFlow[currentStepIndex + 1].status = "pending";
        } else {
          request.status = "approved";
          try {
            await finalizeLeaveApproval(request, userId, finalizeName, { isUnpaid: isUnpaidLeaveType });
          } catch (err: any) {
            if (err?.message === "INSUFFICIENT_BALANCE") {
              return res.status(400).json({ error: "Insufficient leave balance to approve this request" });
            }
            throw err;
          }
        }
      } else {
        request.status = "approved";
        request.approvalFlow.forEach((step: any) => {
          step.status = "done";
          step.updatedAt = new Date();
        });
        try {
          await finalizeLeaveApproval(request, userId, finalizeName, { isUnpaid: isUnpaidLeaveType });
        } catch (err: any) {
          if (err?.message === "INSUFFICIENT_BALANCE") {
            return res.status(400).json({ error: "Insufficient leave balance to approve this request" });
          }
          throw err;
        }
      }

      await request.save();
    }

    const populated = await LeaveRequest.findById(request._id)
      .populate("userId", "firstName lastName avatarUrl title department role")
      .populate("handoverTo", "firstName lastName")
        .populate("reportTo", "firstName lastName");

    res.json(populated);

    const orgId = request.organizationId.toString();
    const requesterId = request.userId.toString();
    const { notifyInBackground, notifyLeaveOutcome, notifyLeavePendingApproval } = await import(
      "../services/notificationService"
    );

    if (action === "reject") {
      notifyInBackground(
        notifyLeaveOutcome({
          organizationId: orgId,
          requestId: request._id.toString(),
          requesterUserId: requesterId,
          approved: false,
          rejectReason: request.rejectReason,
          actorId: userId,
          actorName,
        })
      );
    } else if (request.status === "approved") {
      notifyInBackground(
        notifyLeaveOutcome({
          organizationId: orgId,
          requestId: request._id.toString(),
          requesterUserId: requesterId,
          approved: true,
          actorId: userId,
          actorName,
        })
      );
    } else {
      const nextApprover = request.approvalFlow.find((step: any) => step.status === "pending");
      if (nextApprover?.userId) {
        const requester = await User.findById(requesterId).select("firstName lastName").lean();
        const requesterName = requester
          ? `${requester.firstName} ${requester.lastName}`
          : "Team member";
        notifyInBackground(
          notifyLeavePendingApproval({
            organizationId: orgId,
            requestId: request._id.toString(),
            approverUserId: nextApprover.userId.toString(),
            requesterName,
            leaveType: request.leaveType,
            totalDays: request.totalDays,
            actorId: userId,
            actorName,
          })
        );
      }
    }
  } catch (error) {
    console.error("[updateLeaveRequest] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 5. GET /api/leave/stats
export const getLeaveStats: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const orgId = ctx.user.organizationId;
    const visible = await getVisibleUserIds(ctx.user);
    const scopeFilter: Record<string, unknown> = { organizationId: orgId };
    if (visible !== "all") {
      scopeFilter.userId = { $in: userIdsToObjectIds(visible) };
    }

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

    const totalRequestsThisMonth = await LeaveRequest.countDocuments({
      ...scopeFilter,
      status: { $in: ["pending", "approved"] },
      startDate: { $gte: currentMonthStart, $lte: currentMonthEnd },
    });

    const totalRequestsLastMonth = await LeaveRequest.countDocuments({
      ...scopeFilter,
      status: { $in: ["pending", "approved"] },
      startDate: { $gte: lastMonthStart, $lte: lastMonthEnd },
    });

    const monthOverMonthDelta = totalRequestsThisMonth - totalRequestsLastMonth;

    const pendingApprovalsCount = await LeaveRequest.countDocuments({
      ...scopeFilter,
      status: "pending",
    });

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    const activeLeaves = await LeaveRequest.find({
      ...scopeFilter,
      status: "approved",
      startDate: { $lte: todayEnd },
      endDate: { $gte: todayStart },
    }).populate("userId", "firstName lastName avatarUrl title department");

    const currentlyOnLeaveCount = activeLeaves.length;

    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const approvedRequestsThisYear = await LeaveRequest.find({
      ...scopeFilter,
      status: "approved",
      startDate: { $gte: startOfYear },
    });

    const leaveDaysUsedOrg = approvedRequestsThisYear.reduce((sum, r) => sum + r.totalDays, 0);

    const monthlyData = [];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (let m = 0; m < 12; m++) {
      const mStart = new Date(now.getFullYear(), m, 1);
      const mEnd = new Date(now.getFullYear(), m + 1, 0);

      const leavesInMonth = approvedRequestsThisYear.filter((r) => {
        const rStart = new Date(r.startDate);
        return rStart >= mStart && rStart <= mEnd;
      });

      const daysSum = leavesInMonth.reduce((sum, r) => sum + r.totalDays, 0);
      monthlyData.push({
        month: monthNames[m],
        days: daysSum,
      });
    }

    res.json({
      totalRequestsThisMonth,
      totalRequestsLastMonth,
      monthOverMonthDelta,
      pendingApprovalsCount,
      currentlyOnLeaveCount,
      leaveDaysUsedOrg,
      onLeaveToday: activeLeaves.map((l: any) => ({
        id: l._id.toString(),
        userId: l.userId._id.toString(),
        firstName: l.userId.firstName,
        lastName: l.userId.lastName,
        avatarUrl: l.userId.avatarUrl,
        title: l.userId.title,
        department: l.userId.department,
        leaveType: l.leaveType,
        endDate: l.endDate,
      })),
      monthlyData,
    });
  } catch (error) {
    console.error("[getLeaveStats] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 6. GET /api/leave/reports
export const getLeaveReports: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const visible = await getVisibleUserIds(ctx.user);
    const scopeFilter: Record<string, unknown> = { organizationId: ctx.user.organizationId };
    if (visible !== "all") {
      scopeFilter.userId = { $in: userIdsToObjectIds(visible) };
    }

    const now = new Date();
    const yearParam = parseInt(req.query.year as string, 10);
    const year = Number.isFinite(yearParam) ? yearParam : now.getFullYear();
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year, 11, 31, 23, 59, 59, 999);

    const approvedRequests = await LeaveRequest.find({
      ...scopeFilter,
      status: "approved",
      startDate: { $gte: startOfYear, $lte: endOfYear },
    })
      .populate("userId", "firstName lastName department")
      .lean();

    const departmentDays = new Map<string, number>();
    const typeDays = {
      annual: 0,
      sick: 0,
      casual: 0,
      parental: 0,
    };

    for (const request of approvedRequests) {
      const populatedUser = request.userId as { department?: string } | null;
      const department = populatedUser?.department?.trim() || "Unassigned";
      departmentDays.set(department, (departmentDays.get(department) || 0) + request.totalDays);

      if (request.leaveType in typeDays) {
        typeDays[request.leaveType as keyof typeof typeDays] += request.totalDays;
      }
    }

    const departmentBreakdown = Array.from(departmentDays.entries())
      .map(([name, days]) => ({ name, days }))
      .sort((a, b) => b.days - a.days);

    const totalDays = Object.values(typeDays).reduce((sum, days) => sum + days, 0);
    const leaveTypeShare = [
      { key: "annual", label: "Annual Leave", days: typeDays.annual },
      { key: "sick", label: "Sick Leave", days: typeDays.sick },
      { key: "casual", label: "Casual Leave", days: typeDays.casual },
      { key: "parental", label: "Parental Leave", days: typeDays.parental },
    ].map((item) => ({
      ...item,
      percentage: totalDays > 0 ? Math.round((item.days / totalDays) * 100) : 0,
    }));

    // Absenteeism (LEAVE-P2-004): top employees by approved request volume this year.
    const employeeStats = new Map<
      string,
      { userId: string; name: string; department: string; requestCount: number; totalDays: number; sickDays: number }
    >();
    for (const request of approvedRequests) {
      const populatedUser = request.userId as { _id?: unknown; firstName?: string; lastName?: string; department?: string } | null;
      const employeeKey = normalizeObjectId(populatedUser?._id);
      if (!populatedUser || !employeeKey) continue;

      const entry =
        employeeStats.get(employeeKey) ??
        {
          userId: employeeKey,
          name: `${populatedUser.firstName ?? ""} ${populatedUser.lastName ?? ""}`.trim() || "Unknown",
          department: populatedUser.department?.trim() || "Unassigned",
          requestCount: 0,
          totalDays: 0,
          sickDays: 0,
        };
      entry.requestCount += 1;
      entry.totalDays += request.totalDays;
      if (request.leaveType === "sick") entry.sickDays += request.totalDays;
      employeeStats.set(employeeKey, entry);
    }

    const absenteeism = Array.from(employeeStats.values())
      .sort((a, b) => b.requestCount - a.requestCount || b.totalDays - a.totalDays)
      .slice(0, 20);

    // Approval turnaround (LEAVE-P2-005): time from submission to final approval.
    const roundHours = (value: number) => Math.round(value * 10) / 10;
    const computeDistribution = (values: number[]) => {
      const sorted = [...values].sort((a, b) => a - b);
      const n = sorted.length;
      if (n === 0) return { avg: 0, median: 0, p90: 0 };
      const avg = sorted.reduce((sum, v) => sum + v, 0) / n;
      const mid = Math.floor(n / 2);
      const median = n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const p90Index = Math.min(n - 1, Math.max(0, Math.ceil(0.9 * n) - 1));
      return { avg, median, p90: sorted[p90Index] };
    };

    const turnaroundSamples: Array<{ hours: number; department: string }> = [];
    for (const request of approvedRequests) {
      const createdAt = (request as any).createdAt ? new Date((request as any).createdAt) : null;
      if (!createdAt || isNaN(createdAt.getTime())) continue;

      let approvedAt: Date | null = null;
      const approvalFlow = Array.isArray((request as any).approvalFlow) ? (request as any).approvalFlow : [];
      const stepTimes = approvalFlow
        .map((step: any) => (step?.updatedAt ? new Date(step.updatedAt).getTime() : null))
        .filter((t: number | null): t is number => t !== null && !isNaN(t));
      if (stepTimes.length > 0) {
        approvedAt = new Date(Math.max(...stepTimes));
      } else if ((request as any).updatedAt) {
        approvedAt = new Date((request as any).updatedAt);
      }
      if (!approvedAt || isNaN(approvedAt.getTime())) continue;

      const hours = (approvedAt.getTime() - createdAt.getTime()) / 3600000;
      if (!Number.isFinite(hours) || hours < 0) continue;

      const populatedUser = request.userId as { department?: string } | null;
      const department = populatedUser?.department?.trim() || "Unassigned";
      turnaroundSamples.push({ hours, department });
    }

    const overallDistribution = computeDistribution(turnaroundSamples.map((s) => s.hours));
    const departmentHours = new Map<string, number[]>();
    for (const sample of turnaroundSamples) {
      const hours = departmentHours.get(sample.department) ?? [];
      hours.push(sample.hours);
      departmentHours.set(sample.department, hours);
    }
    const byDepartment = Array.from(departmentHours.entries())
      .map(([name, hours]) => ({
        name,
        avgHours: roundHours(computeDistribution(hours).avg),
        count: hours.length,
      }))
      .sort((a, b) => b.count - a.count);

    const approvalTurnaround = {
      sampleSize: turnaroundSamples.length,
      avgHours: roundHours(overallDistribution.avg),
      medianHours: roundHours(overallDistribution.median),
      p90Hours: roundHours(overallDistribution.p90),
      byDepartment,
    };

    res.json({
      year,
      totalDays,
      departmentBreakdown,
      leaveTypeShare,
      absenteeism,
      approvalTurnaround,
    });
  } catch (error) {
    console.error("[getLeaveReports] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 7. GET /api/leave/policies
export const getLeavePolicies: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const orgId = ctx.user.organizationId;
    await ensureDefaultLeavePolicies(orgId);

    const policies = await LeavePolicy.find({ organizationId: orgId }).sort({ key: 1 }).lean();
    const enrichedPolicies = policies.map(enrichPolicy);

    const year = new Date().getFullYear();
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year, 11, 31, 23, 59, 59, 999);

    const approvedRequests = await LeaveRequest.find({
      organizationId: orgId,
      status: "approved",
      startDate: { $gte: startOfYear, $lte: endOfYear },
    }).lean();

    const usageDays: Record<string, number> = {
      annual: 0,
      sick: 0,
      casual: 0,
      parental: 0,
    };

    for (const request of approvedRequests) {
      if (request.leaveType in usageDays) {
        usageDays[request.leaveType] += request.totalDays;
      }
    }

    const memberCount = await User.countDocuments({ organizationId: orgId });
    const usage = enrichedPolicies.map((policy) => {
      const daysUsed = usageDays[policy.key] ?? 0;
      const capacity = Math.max(policy.totalDays * Math.max(memberCount, 1), 1);
      return {
        key: policy.key,
        label: policy.label,
        daysUsed,
        percentage: Math.min(100, Math.round((daysUsed / capacity) * 100)),
      };
    });

    const basePolicyDays = {
      annual: enrichedPolicies.find((p) => p.key === "annual")?.totalDays ?? 10,
      sick: enrichedPolicies.find((p) => p.key === "sick")?.totalDays ?? 10,
      casual: enrichedPolicies.find((p) => p.key === "casual")?.totalDays ?? 5,
      parental: enrichedPolicies.find((p) => p.key === "parental")?.totalDays ?? 90,
    };

    const roleTiers = ROLE_TIER_MULTIPLIERS.map((tier) => ({
      role: tier.role,
      annual: roundDays(basePolicyDays.annual * tier.multiplier),
      sick: roundDays(basePolicyDays.sick * tier.multiplier),
      casual: roundDays(basePolicyDays.casual * tier.multiplier),
      parental: roundDays(basePolicyDays.parental * tier.multiplier),
    }));

    const summary = {
      totalPolicyTypes: enrichedPolicies.length,
      totalEntitlementDays: enrichedPolicies.reduce((sum, policy) => sum + policy.totalDays, 0),
      carryOverPolicies: enrichedPolicies.filter((policy) => policy.carryOverDays > 0).length,
      requireApproval: enrichedPolicies.filter((policy) => policy.approvalType !== "auto").length,
    };

    res.json({
      policies: enrichedPolicies,
      summary,
      usage,
      roleTiers,
      applicationRules: APPLICATION_RULES,
      year,
      memberCount,
    });
  } catch (error) {
    console.error("[getLeavePolicies] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 7b. PATCH /api/leave/policies/:id
export const updateLeavePolicy: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can update leave policies" });
    }

    const currentUser = ctx.user;
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid policy id" });
    }

    const policy = await LeavePolicy.findOne({
      _id: id,
      organizationId: currentUser.organizationId,
    });

    if (!policy) {
      return res.status(404).json({ error: "Policy not found" });
    }

    const {
      totalDays,
      description,
      carryOverDays,
      approvalType,
      rules,
      isActive,
      category,
      isUnpaid,
      minNoticeDays,
      maxConsecutiveDays,
      requireDocumentAfterDays,
    } = req.body;
    let totalDaysChanged = false;

    if (totalDays !== undefined) {
      const parsedDays = Number(totalDays);
      if (!Number.isFinite(parsedDays) || parsedDays < 0) {
        return res.status(400).json({ error: "totalDays must be a non-negative number" });
      }
      totalDaysChanged = policy.totalDays !== parsedDays;
      policy.totalDays = parsedDays;
    }

    if (description !== undefined) policy.description = String(description);
    if (carryOverDays !== undefined) {
      const parsedCarryOver = Number(carryOverDays);
      if (!Number.isFinite(parsedCarryOver) || parsedCarryOver < 0) {
        return res.status(400).json({ error: "carryOverDays must be a non-negative number" });
      }
      policy.carryOverDays = parsedCarryOver;
    }
    if (approvalType !== undefined) {
      if (!["manager", "auto", "hr"].includes(approvalType)) {
        return res.status(400).json({ error: "Invalid approvalType" });
      }
      policy.approvalType = approvalType;
    }
    if (rules !== undefined) {
      policy.rules = Array.isArray(rules)
        ? rules.map((rule: unknown) => String(rule).trim()).filter(Boolean)
        : String(rules)
            .split("\n")
            .map((rule) => rule.trim())
            .filter(Boolean);
    }
    if (isActive !== undefined) policy.isActive = Boolean(isActive);
    if (category !== undefined) {
      if (!POLICY_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: "Invalid category" });
      }
      policy.category = category;
    }
    if (isUnpaid !== undefined) policy.isUnpaid = Boolean(isUnpaid);
    if (minNoticeDays !== undefined) {
      const parsedMinNotice = Number(minNoticeDays);
      if (!Number.isFinite(parsedMinNotice) || parsedMinNotice < 0) {
        return res.status(400).json({ error: "minNoticeDays must be a non-negative number" });
      }
      policy.minNoticeDays = parsedMinNotice;
    }
    if (maxConsecutiveDays !== undefined) {
      const parsedMaxConsecutive = Number(maxConsecutiveDays);
      if (!Number.isFinite(parsedMaxConsecutive) || parsedMaxConsecutive < 0) {
        return res.status(400).json({ error: "maxConsecutiveDays must be a non-negative number" });
      }
      policy.maxConsecutiveDays = parsedMaxConsecutive;
    }
    if (requireDocumentAfterDays !== undefined) {
      const parsedRequireDoc = Number(requireDocumentAfterDays);
      if (!Number.isFinite(parsedRequireDoc) || parsedRequireDoc < 0) {
        return res.status(400).json({ error: "requireDocumentAfterDays must be a non-negative number" });
      }
      policy.requireDocumentAfterDays = parsedRequireDoc;
    }

    await policy.save();

    // Propagate entitlement changes so My Balance matches Policies.
    if (totalDaysChanged) {
      await syncOrgBalancesForPolicy(currentUser.organizationId, policy);
    }

    res.json({ policy: enrichPolicy(policy.toJSON()) });
  } catch (error) {
    console.error("[updateLeavePolicy] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 7c. POST /api/leave/policies
export const createLeavePolicy: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can create leave policies" });
    }

    const currentUser = ctx.user;
    const {
      label,
      key,
      category,
      totalDays,
      description,
      carryOverDays,
      approvalType,
      rules,
      isUnpaid,
      minNoticeDays,
      maxConsecutiveDays,
      requireDocumentAfterDays,
    } = req.body;
    if (!label || totalDays === undefined) {
      return res.status(400).json({ error: "label and totalDays are required" });
    }

    const parsedDays = Number(totalDays);
    if (!Number.isFinite(parsedDays) || parsedDays < 0) {
      return res.status(400).json({ error: "totalDays must be a non-negative number" });
    }

    for (const [fieldName, fieldValue] of [
      ["minNoticeDays", minNoticeDays],
      ["maxConsecutiveDays", maxConsecutiveDays],
      ["requireDocumentAfterDays", requireDocumentAfterDays],
    ] as const) {
      if (fieldValue === undefined) continue;
      const parsed = Number(fieldValue);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return res.status(400).json({ error: `${fieldName} must be a non-negative number` });
      }
    }

    let policyKey = typeof key === "string" && key.trim() ? slugifyPolicyKey(key) : slugifyPolicyKey(label);
    const existing = await LeavePolicy.findOne({
      organizationId: currentUser.organizationId,
      key: policyKey,
    });
    if (existing) {
      policyKey = `${policyKey}-${Date.now().toString(36)}`;
    }

    const policyCategory =
      category && POLICY_CATEGORIES.includes(category)
        ? category
        : STANDARD_LEAVE_KEYS.includes(policyKey as (typeof STANDARD_LEAVE_KEYS)[number])
          ? policyKey
          : "other";

    const policy = await LeavePolicy.create({
      organizationId: currentUser.organizationId,
      key: policyKey,
      category: policyCategory,
      label: String(label).trim(),
      totalDays: parsedDays,
      description: description ? String(description) : "",
      carryOverDays: carryOverDays !== undefined ? Math.max(0, Number(carryOverDays) || 0) : 0,
      approvalType: ["manager", "auto", "hr"].includes(approvalType) ? approvalType : "manager",
      rules: Array.isArray(rules)
        ? rules.map((rule: unknown) => String(rule).trim()).filter(Boolean)
        : typeof rules === "string"
          ? rules.split("\n").map((rule) => rule.trim()).filter(Boolean)
          : [],
      isActive: true,
      isUnpaid: isUnpaid !== undefined ? Boolean(isUnpaid) : false,
      minNoticeDays: minNoticeDays !== undefined ? Math.max(0, Number(minNoticeDays) || 0) : 0,
      maxConsecutiveDays: maxConsecutiveDays !== undefined ? Math.max(0, Number(maxConsecutiveDays) || 0) : 0,
      requireDocumentAfterDays:
        requireDocumentAfterDays !== undefined ? Math.max(0, Number(requireDocumentAfterDays) || 0) : 0,
    });

    res.status(201).json({ policy: enrichPolicy(policy.toJSON()) });
  } catch (error) {
    console.error("[createLeavePolicy] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 7d. POST /api/leave/assign
export const assignLeavePolicy: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can assign leave policies" });
    }

    const currentUser = ctx.user;
    const { policyId, userIds, department, teamId, applyAllPolicies } = req.body;
    const orgId = currentUser.organizationId;

    let policiesToApply: any[] = [];
    if (applyAllPolicies) {
      policiesToApply = await LeavePolicy.find({ organizationId: orgId, isActive: { $ne: false } });
    } else {
      if (!policyId || !mongoose.Types.ObjectId.isValid(policyId)) {
        return res.status(400).json({ error: "policyId is required unless applyAllPolicies is true" });
      }
      const policy = await LeavePolicy.findOne({ _id: policyId, organizationId: orgId });
      if (!policy) {
        return res.status(404).json({ error: "Policy not found" });
      }
      policiesToApply = [policy];
    }

    const targetUserIds = await resolveAssignmentUserIds(orgId, {
      userIds: Array.isArray(userIds) ? userIds : undefined,
      department: typeof department === "string" ? department : undefined,
      teamId: typeof teamId === "string" ? teamId : undefined,
    });

    if (targetUserIds.length === 0) {
      return res.status(400).json({ error: "No matching employees found for this assignment" });
    }

    let updatedCount = 0;

    for (const targetUserId of targetUserIds) {
      let balance = await LeaveBalance.findOne({ userId: targetUserId });
      if (!balance) {
        balance = await LeaveBalance.create({
          userId: targetUserId,
          organizationId: orgId,
          annualTotal: 0,
          sickTotal: 0,
          casualTotal: 0,
          parentalTotal: 0,
          annualUsed: 0,
          sickUsed: 0,
          casualUsed: 0,
          parentalUsed: 0,
          extraEntitlements: [],
          policyAssignments: [],
        });
      }

      for (const policy of policiesToApply) {
        applyPolicyToBalance(balance, policy);
      }

      await balance.save();
      updatedCount += 1;
    }

    res.json({
      success: true,
      updatedCount,
      policyCount: policiesToApply.length,
      message: `Assigned ${policiesToApply.length} policy type(s) to ${updatedCount} employee(s).`,
    });
  } catch (error) {
    console.error("[assignLeavePolicy] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 7e. GET /api/leave/assignments
export const getLeaveAssignments: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can view policy assignments" });
    }

    const orgId = ctx.user.organizationId;
    const [users, balances, teams] = await Promise.all([
      User.find({ organizationId: orgId }).select("firstName lastName email department title role").lean(),
      LeaveBalance.find({ organizationId: orgId }).lean(),
      Team.find({ organizationId: orgId }).select("name members").lean(),
    ]);

    const balanceByUserId = new Map(balances.map((balance) => [balance.userId.toString(), balance]));
    const teamsByUserId = new Map<string, string[]>();
    for (const team of teams) {
      for (const memberId of team.members ?? []) {
        const memberKey = memberId.toString();
        const existing = teamsByUserId.get(memberKey) ?? [];
        existing.push(team.name);
        teamsByUserId.set(memberKey, existing);
      }
    }

    const members = users.map((user) => {
      const userKey = user._id.toString();
      const balance = balanceByUserId.get(userKey);
      const assignments =
        balance?.policyAssignments?.length
          ? balance.policyAssignments.map((item: any) => ({
              policyId: item.policyId?.toString(),
              policyKey: item.policyKey,
              policyLabel: item.policyLabel,
              category: item.category,
              totalDays: item.totalDays,
              assignedAt: item.assignedAt,
            }))
          : balance
            ? buildLegacyAssignmentsFromBalance(balance)
            : [];

      return {
        userId: userKey,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        department: user.department ?? "",
        title: user.title ?? "",
        role: user.role,
        teams: teamsByUserId.get(userKey) ?? [],
        assignments,
        entitlements: {
          annual: {
            total: balance?.annualTotal ?? 0,
            used: balance?.annualUsed ?? 0,
            remaining: Math.max(0, (balance?.annualTotal ?? 0) - (balance?.annualUsed ?? 0)),
          },
          sick: {
            total: balance?.sickTotal ?? 0,
            used: balance?.sickUsed ?? 0,
            remaining: Math.max(0, (balance?.sickTotal ?? 0) - (balance?.sickUsed ?? 0)),
          },
          casual: {
            total: balance?.casualTotal ?? 0,
            used: balance?.casualUsed ?? 0,
            remaining: Math.max(0, (balance?.casualTotal ?? 0) - (balance?.casualUsed ?? 0)),
          },
          parental: {
            total: balance?.parentalTotal ?? 0,
            used: balance?.parentalUsed ?? 0,
            remaining: Math.max(0, (balance?.parentalTotal ?? 0) - (balance?.parentalUsed ?? 0)),
          },
          extra: (balance?.extraEntitlements ?? []).map((item: any) => ({
            policyKey: item.policyKey,
            label: item.label,
            total: item.totalDays,
            used: item.usedDays ?? 0,
            remaining: Math.max(0, item.totalDays - (item.usedDays ?? 0)),
          })),
        },
      };
    });

    res.json({ members });
  } catch (error) {
    console.error("[getLeaveAssignments] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 7f. POST /api/leave/assignments/remove
export const removeLeaveAssignment: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can remove policy assignments" });
    }

    const currentUser = ctx.user;

    const { targetUserId, policyId, policyKey, category } = req.body;
    if (!targetUserId || !mongoose.Types.ObjectId.isValid(targetUserId)) {
      return res.status(400).json({ error: "targetUserId is required" });
    }

    const targetUser = await User.findOne({ _id: targetUserId, organizationId: currentUser.organizationId });
    if (!targetUser) {
      return res.status(404).json({ error: "Employee not found in your organization" });
    }

    const balance = await LeaveBalance.findOne({ userId: targetUserId });
    if (!balance) {
      return res.status(404).json({ error: "No leave balance found for this employee" });
    }

    let assignment = (balance.policyAssignments ?? []).find((item: any) => {
      if (policyId && mongoose.Types.ObjectId.isValid(policyId)) {
        return item.policyId?.toString() === policyId;
      }
      if (policyKey) return item.policyKey === policyKey;
      if (category) return item.category === category;
      return false;
    });

    if (!assignment && (policyKey || category)) {
      const legacy = buildLegacyAssignmentsFromBalance(balance);
      assignment = legacy.find((item: any) => {
        if (policyKey) return item.policyKey === policyKey;
        if (category) return item.category === category;
        return false;
      }) as any;
    }

    if (!assignment) {
      return res.status(404).json({ error: "Policy assignment not found for this employee" });
    }

    try {
      removePolicyFromBalance(balance, assignment);
    } catch (error: any) {
      return res.status(400).json({ error: error.message || "Unable to remove assignment" });
    }

    await balance.save();
    res.json({
      success: true,
      message: `Removed ${assignment.policyLabel} from ${targetUser.firstName} ${targetUser.lastName}.`,
    });
  } catch (error) {
    console.error("[removeLeaveAssignment] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 7g. DELETE /api/leave/policies/:id
export const deleteLeavePolicy: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can delete leave policies" });
    }

    const currentUser = ctx.user;

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid policy id" });
    }

    const policy = await LeavePolicy.findOne({ _id: id, organizationId: currentUser.organizationId });
    if (!policy) {
      return res.status(404).json({ error: "Policy not found" });
    }

    const assignedCount = await LeaveBalance.countDocuments({
      organizationId: currentUser.organizationId,
      "policyAssignments.policyId": policy._id,
    });

    if (assignedCount > 0) {
      return res.status(400).json({
        error: `This policy is assigned to ${assignedCount} employee(s). Remove assignments first.`,
      });
    }

    await policy.deleteOne();
    res.json({ success: true, message: "Policy deleted successfully." });
  } catch (error) {
    console.error("[deleteLeavePolicy] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 8. GET /api/leave/conflicts
export const getLeaveConflicts: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const userId = ctx.user._id.toString();
    const currentUser = ctx.user;

    const { start, end } = req.query;
    if (!start || !end) {
      return res.status(400).json({ error: "Missing start or end query parameters" });
    }

    const startDate = new Date(start as string);
    const endDate = new Date(end as string);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({ error: "Invalid date format" });
    }

    // Find any approved requests that overlap with the selected range and are in the same organization
    const conflicts = await LeaveRequest.find({
      organizationId: currentUser.organizationId,
      status: "approved",
      userId: { $ne: userId },
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    }).populate("userId", "firstName lastName avatarUrl title department");

    res.json({
      conflicts: conflicts.map((c: any) => ({
        id: c._id.toString(),
        userId: c.userId._id.toString(),
        firstName: c.userId.firstName,
        lastName: c.userId.lastName,
        avatarUrl: c.userId.avatarUrl,
        title: c.userId.title,
        department: c.userId.department,
        leaveType: c.leaveType,
        startDate: c.startDate,
        endDate: c.endDate,
        totalDays: c.totalDays,
      })),
    });
  } catch (error) {
    console.error("[getLeaveConflicts] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 9. GET /api/leave/balances — admin roster with low-balance alerts
export const getLeaveBalances: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can view organization leave balances" });
    }

    const thresholdParam = parseFloat(req.query.lowThreshold as string);
    const lowThreshold = Number.isFinite(thresholdParam) ? thresholdParam : 2;
    const orgId = ctx.user.organizationId;

    const [users, balances] = await Promise.all([
      User.find({ organizationId: orgId })
        .select("firstName lastName department title")
        .lean(),
      LeaveBalance.find({ organizationId: orgId }).lean(),
    ]);

    const balanceByUser = new Map(balances.map((b) => [b.userId.toString(), b]));
    const leaveTypes = ["annual", "sick", "casual", "parental"] as const;
    const alerts: Array<{
      userId: string;
      firstName: string;
      lastName: string;
      department: string;
      leaveType: string;
      remaining: number;
      total: number;
    }> = [];

    for (const user of users) {
      const userKey = user._id.toString();
      const balance = balanceByUser.get(userKey);
      if (!balance) continue;

      const balanceObj = balance as Record<string, unknown>;
      for (const type of leaveTypes) {
        const remaining = getRemainingDays(balanceObj, type);
        const total = (balanceObj[`${type}Total`] as number) ?? 0;
        if (total > 0 && remaining <= lowThreshold) {
          alerts.push({
            userId: userKey,
            firstName: user.firstName,
            lastName: user.lastName,
            department: user.department ?? "",
            leaveType: type,
            remaining,
            total,
          });
        }
      }

      for (const extra of balance.extraEntitlements ?? []) {
        const remaining = Math.max(0, (extra.totalDays ?? 0) - (extra.usedDays ?? 0));
        if (extra.totalDays > 0 && remaining <= lowThreshold) {
          alerts.push({
            userId: userKey,
            firstName: user.firstName,
            lastName: user.lastName,
            department: user.department ?? "",
            leaveType: extra.policyKey,
            remaining,
            total: extra.totalDays,
          });
        }
      }
    }

    alerts.sort((a, b) => a.remaining - b.remaining);

    res.json({
      threshold: lowThreshold,
      totalEmployees: users.length,
      alerts,
    });
  } catch (error) {
    console.error("[getLeaveBalances] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 9b. GET /api/leave/capacity?date=YYYY-MM-DD — department staffing view (LEAVE-P2-009)
export const getLeaveCapacity: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const isAdmin = isLeaveAdmin(ctx.user);
    const canView = isAdmin || (await isManagerWithReports(ctx.user._id, ctx.user.organizationId));
    if (!canView) {
      return res.status(403).json({ error: "Only admins or managers can view leave capacity" });
    }

    const dateParam = req.query.date as string | undefined;
    const targetDate = dateParam ? new Date(dateParam) : new Date();
    if (isNaN(targetDate.getTime())) {
      return res.status(400).json({ error: "Invalid date" });
    }
    const dayStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    const dayEnd = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);

    const orgId = ctx.user.organizationId;
    const [org, users, onLeaveRequests] = await Promise.all([
      Organization.findById(orgId).select("settings").lean(),
      User.find({ organizationId: orgId }).select("department").lean(),
      LeaveRequest.find({
        organizationId: orgId,
        status: "approved",
        startDate: { $lte: dayEnd },
        endDate: { $gte: dayStart },
      })
        .populate("userId", "department")
        .lean(),
    ]);

    const thresholdSetting = Number((org as any)?.settings?.leaveCapacityThresholdPct);
    const threshold = Number.isFinite(thresholdSetting) && thresholdSetting > 0 ? thresholdSetting : 30;

    const deptHeadcount = new Map<string, number>();
    for (const user of users) {
      const department = (user as any).department?.trim() || "Unassigned";
      deptHeadcount.set(department, (deptHeadcount.get(department) ?? 0) + 1);
    }

    const deptOnLeave = new Map<string, Set<string>>();
    for (const request of onLeaveRequests) {
      const populatedUser = request.userId as { _id?: unknown; department?: string } | null;
      const employeeKey = normalizeObjectId(populatedUser?._id);
      if (!populatedUser || !employeeKey) continue;
      const department = populatedUser.department?.trim() || "Unassigned";
      const set = deptOnLeave.get(department) ?? new Set<string>();
      set.add(employeeKey);
      deptOnLeave.set(department, set);
    }

    const departments = new Set<string>([...deptHeadcount.keys(), ...deptOnLeave.keys()]);
    const capacity = Array.from(departments)
      .sort()
      .map((department) => {
        const headcount = deptHeadcount.get(department) ?? 0;
        const onLeave = deptOnLeave.get(department)?.size ?? 0;
        const available = Math.max(0, headcount - onLeave);
        const onLeavePct = headcount > 0 ? Math.round((onLeave / headcount) * 100) : 0;
        return {
          department,
          headcount,
          onLeave,
          available,
          onLeavePct,
          understaffed: onLeavePct >= threshold,
        };
      });

    const alerts = capacity.filter((entry) => entry.understaffed);

    res.json({
      date: toDateKey(dayStart),
      threshold,
      capacity,
      alerts,
    });
  } catch (error) {
    console.error("[getLeaveCapacity] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 10. GET /api/leave/approval-preview
export const getLeaveApprovalPreview: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const leaveType = (req.query.leaveType as string)?.trim();
    if (!leaveType) {
      return res.status(400).json({ error: "leaveType query parameter is required" });
    }

    const currentUser = await User.findById(ctx.user._id);
    if (!currentUser) {
      return res.status(404).json({ error: "User not found" });
    }

    let reportToId: mongoose.Types.ObjectId | null = null;
    const reportToQuery = (req.query.reportTo as string)?.trim();
    if (reportToQuery) {
      const reportCheck = await resolveValidReportTo(
        currentUser.organizationId,
        currentUser._id,
        reportToQuery
      );
      if (reportCheck.ok) {
        reportToId = reportCheck.id;
      }
    }

    const preview = await buildApprovalPreviewSteps(currentUser, leaveType, reportToId);
    res.json(preview);
  } catch (error) {
    console.error("[getLeaveApprovalPreview] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 11. GET /api/leave/holidays
export const getLeaveHolidays: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const yearParam = parseInt(req.query.year as string, 10);
    const filter: Record<string, unknown> = { organizationId: ctx.user.organizationId };
    if (Number.isFinite(yearParam)) {
      filter.date = {
        $gte: new Date(yearParam, 0, 1),
        $lte: new Date(yearParam, 11, 31, 23, 59, 59, 999),
      };
    }

    const holidays = await HolidayCalendar.find(filter).sort({ date: 1 }).lean();
    res.json({
      holidays: holidays.map((h: any) => ({
        id: h._id?.toString(),
        date: h.date,
        name: h.name,
        location: h.location,
      })),
    });
  } catch (error) {
    console.error("[getLeaveHolidays] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 12. POST /api/leave/holidays
export const createLeaveHoliday: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can manage the holiday calendar" });
    }

    const { date, name, location } = req.body;
    if (!date || !name) {
      return res.status(400).json({ error: "date and name are required" });
    }
    const parsedDate = new Date(date);
    if (isNaN(parsedDate.getTime())) {
      return res.status(400).json({ error: "Invalid date" });
    }

    const holiday = await HolidayCalendar.create({
      organizationId: ctx.user.organizationId,
      date: parsedDate,
      name: String(name).trim(),
      location: location ? String(location).trim() : undefined,
    });

    res.status(201).json(holiday.toJSON());
  } catch (error: any) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "A holiday already exists on this date" });
    }
    console.error("[createLeaveHoliday] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 13. DELETE /api/leave/holidays/:id
export const deleteLeaveHoliday: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can manage the holiday calendar" });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid holiday id" });
    }

    const holiday = await HolidayCalendar.findOneAndDelete({
      _id: id,
      organizationId: ctx.user.organizationId,
    });
    if (!holiday) {
      return res.status(404).json({ error: "Holiday not found" });
    }

    res.json({ success: true });
  } catch (error) {
    console.error("[deleteLeaveHoliday] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

const SEED_HOLIDAY_TEMPLATE = [
  { month: 0, day: 1, name: "New Year's Day" },
  { month: 4, day: 1, name: "Labor Day" },
  { month: 6, day: 4, name: "Independence Day" },
  { month: 11, day: 25, name: "Christmas Day" },
  { month: 11, day: 26, name: "Boxing Day" },
] as const;

// 14. POST /api/leave/holidays/seed
export const seedLeaveHolidays: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can manage the holiday calendar" });
    }

    const year = new Date().getFullYear();
    const existing = await HolidayCalendar.countDocuments({
      organizationId: ctx.user.organizationId,
      date: { $gte: new Date(year, 0, 1), $lte: new Date(year, 11, 31, 23, 59, 59, 999) },
    });
    if (existing > 0) {
      return res.status(400).json({ error: "Holidays already exist for this year. Remove them first to reseed." });
    }

    const created = await HolidayCalendar.insertMany(
      SEED_HOLIDAY_TEMPLATE.map((h) => ({
        organizationId: ctx.user.organizationId,
        date: new Date(year, h.month, h.day),
        name: h.name,
      }))
    );

    res.status(201).json({
      count: created.length,
      holidays: created.map((h: any) => ({ id: h._id?.toString(), date: h.date, name: h.name })),
    });
  } catch (error) {
    console.error("[seedLeaveHolidays] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

function csvEscape(value: unknown): string {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function rowsToCsv(header: string[], rows: unknown[][]): string {
  const lines = [header.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(","));
  }
  return lines.join("\r\n");
}

function xmlEscape(value: unknown): string {
  const s = value == null ? "" : String(value);
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Minimal SpreadsheetML (Excel 2003 XML) workbook — opens natively in Excel without extra deps. */
function buildSpreadsheetMlSheet(name: string, header: string[], rows: unknown[][]): string {
  const headerCells = header
    .map((cell) => `<Cell><Data ss:Type="String">${xmlEscape(cell)}</Data></Cell>`)
    .join("");
  const bodyRows = rows
    .map((row) => {
      const cells = row
        .map((cell) => {
          const isNumber = typeof cell === "number";
          return `<Cell><Data ss:Type="${isNumber ? "Number" : "String"}">${xmlEscape(cell)}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");
  return `<Worksheet ss:Name="${xmlEscape(name.slice(0, 31))}"><Table><Row>${headerCells}</Row>${bodyRows}</Table></Worksheet>`;
}

function buildSpreadsheetMlWorkbook(sheets: Array<{ name: string; header: string[]; rows: unknown[][] }>): string {
  const sheetXml = sheets.map((sheet) => buildSpreadsheetMlSheet(sheet.name, sheet.header, sheet.rows)).join("");
  return `<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheetXml}</Workbook>`;
}

function buildLeaveExportRows(requests: any[]) {
  const header = ["Employee", "Department", "Leave Type", "Start Date", "End Date", "Days", "Status", "Approver"];
  const rows = requests.map((r) => {
    const user = r.userId as any;
    const employee = user && typeof user === "object" ? `${user.firstName} ${user.lastName}` : "Unknown";
    const department = (user && typeof user === "object" ? user.department : "") ?? "";
    return [
      employee,
      department,
      r.leaveType,
      toDateKey(new Date(r.startDate)),
      toDateKey(new Date(r.endDate)),
      r.totalDays,
      r.status,
      r.approvedBy ?? "",
    ];
  });
  return { header, rows };
}

function buildBalanceExportRows(users: any[], balanceByUser: Map<string, any>) {
  const header = ["Employee", "Department", "Annual Remaining", "Sick Remaining", "Casual Remaining", "Parental Remaining"];
  const rows = users.map((user) => {
    const balance = balanceByUser.get(user._id.toString());
    const balanceObj = (balance ?? {}) as Record<string, unknown>;
    return [
      `${user.firstName} ${user.lastName}`,
      user.department ?? "",
      balance ? getRemainingDays(balanceObj, "annual") : "",
      balance ? getRemainingDays(balanceObj, "sick") : "",
      balance ? getRemainingDays(balanceObj, "casual") : "",
      balance ? getRemainingDays(balanceObj, "parental") : "",
    ];
  });
  return { header, rows };
}

// 15. GET /api/leave/export
export const exportLeaveData: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can export leave data" });
    }

    const now = new Date();
    const yearParam = parseInt(req.query.year as string, 10);
    const year = Number.isFinite(yearParam) ? yearParam : now.getFullYear();
    const format = (req.query.format as string) === "xlsx" ? "xlsx" : "csv";
    const orgId = ctx.user.organizationId;

    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year, 11, 31, 23, 59, 59, 999);

    const [requests, users, balances] = await Promise.all([
      LeaveRequest.find({
        organizationId: orgId,
        startDate: { $gte: startOfYear, $lte: endOfYear },
      })
        .populate("userId", "firstName lastName department")
        .sort({ startDate: 1 })
        .lean(),
      User.find({ organizationId: orgId }).select("firstName lastName department").lean(),
      LeaveBalance.find({ organizationId: orgId }).lean(),
    ]);

    const balanceByUser = new Map(balances.map((b: any) => [b.userId.toString(), b]));
    const requestSheet = buildLeaveExportRows(requests);
    const balanceSheet = buildBalanceExportRows(users, balanceByUser);
    const filenameBase = `leave-export-${year}`;

    if (format === "xlsx") {
      const workbook = buildSpreadsheetMlWorkbook([
        { name: "Leave Requests", ...requestSheet },
        { name: "Balances", ...balanceSheet },
      ]);
      res.setHeader("Content-Type", "application/vnd.ms-excel");
      res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.xls"`);
      return res.send(workbook);
    }

    const csv = [
      rowsToCsv(requestSheet.header, requestSheet.rows),
      "",
      "Balances",
      rowsToCsv(balanceSheet.header, balanceSheet.rows),
    ].join("\r\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.csv"`);
    res.send(csv);
  } catch (error) {
    console.error("[exportLeaveData] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 16. GET /api/leave/delegation
export const getLeaveDelegation: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const currentUser: any = await User.findById(ctx.user._id)
      .select("delegateApproverId delegateStartDate delegateEndDate")
      .populate("delegateApproverId", "firstName lastName avatarUrl title")
      .lean();
    if (!currentUser) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      delegateApproverId: normalizeObjectId(currentUser.delegateApproverId) ?? null,
      delegate: serializePopulatedUser(currentUser.delegateApproverId) ?? null,
      delegateStartDate: currentUser.delegateStartDate ?? null,
      delegateEndDate: currentUser.delegateEndDate ?? null,
    });
  } catch (error) {
    console.error("[getLeaveDelegation] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 17. PUT /api/leave/delegation
export const updateLeaveDelegation: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;

    const { delegateApproverId, delegateStartDate, delegateEndDate } = req.body;
    const currentUser = await User.findById(ctx.user._id);
    if (!currentUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!delegateApproverId) {
      currentUser.delegateApproverId = undefined;
      currentUser.delegateStartDate = undefined;
      currentUser.delegateEndDate = undefined;
    } else {
      if (!mongoose.Types.ObjectId.isValid(delegateApproverId)) {
        return res.status(400).json({ error: "Invalid delegateApproverId" });
      }
      if (delegateApproverId === currentUser._id.toString()) {
        return res.status(400).json({ error: "You cannot delegate approvals to yourself" });
      }
      const delegate = await User.findOne({
        _id: delegateApproverId,
        organizationId: currentUser.organizationId,
      }).select("_id");
      if (!delegate) {
        return res.status(404).json({ error: "Delegate not found in your organization" });
      }
      currentUser.delegateApproverId = delegate._id;
      currentUser.delegateStartDate = delegateStartDate ? new Date(delegateStartDate) : undefined;
      currentUser.delegateEndDate = delegateEndDate ? new Date(delegateEndDate) : undefined;
    }

    await currentUser.save();

    res.json({
      delegateApproverId: currentUser.delegateApproverId?.toString() ?? null,
      delegateStartDate: currentUser.delegateStartDate ?? null,
      delegateEndDate: currentUser.delegateEndDate ?? null,
    });
  } catch (error) {
    console.error("[updateLeaveDelegation] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 18. PUT /api/leave/notification-preferences
export const updateLeaveNotificationPrefs: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;

    const { leaveEmail, noticeDigestEmail } = req.body;
    if (typeof leaveEmail !== "boolean" && typeof noticeDigestEmail !== "boolean") {
      return res.status(400).json({ error: "leaveEmail or noticeDigestEmail must be a boolean" });
    }

    const currentUser = await User.findById(ctx.user._id);
    if (!currentUser) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!currentUser.notificationPreferences) {
      currentUser.notificationPreferences = {} as any;
    }
    if (typeof leaveEmail === "boolean") {
      currentUser.notificationPreferences.leaveEmail = leaveEmail;
    }
    if (typeof noticeDigestEmail === "boolean") {
      currentUser.notificationPreferences.noticeDigestEmail = noticeDigestEmail;
    }
    await currentUser.save();

    res.json({ notificationPreferences: currentUser.notificationPreferences });
  } catch (error) {
    console.error("[updateLeaveNotificationPrefs] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 19. GET /api/leave/manager-meta
export const getLeaveManagerMeta: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res);
    if (!ctx) return;

    const [isManager, directReportIds] = await Promise.all([
      isManagerWithReports(ctx.user._id, ctx.user.organizationId),
      getDirectReportIds(ctx.user._id, ctx.user.organizationId),
    ]);

    res.json({ isManager, directReportCount: directReportIds.length });
  } catch (error) {
    console.error("[getLeaveManagerMeta] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 20. PATCH /api/leave/org-settings
export const updateOrgLeaveSettings: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can update leave settings" });
    }

    const { leaveFyStartMonth, leaveReminderBusinessDays, leaveEscalateBusinessDays } = req.body;
    const org = await Organization.findById(ctx.user.organizationId);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    const settings: Record<string, unknown> = { ...(org.settings ?? {}) };

    if (leaveFyStartMonth !== undefined) {
      const month = Number(leaveFyStartMonth);
      if (!Number.isFinite(month) || month < 1 || month > 12) {
        return res.status(400).json({ error: "leaveFyStartMonth must be between 1 and 12" });
      }
      settings.leaveFyStartMonth = Math.floor(month);
    }
    if (leaveReminderBusinessDays !== undefined) {
      const days = Number(leaveReminderBusinessDays);
      if (!Number.isFinite(days) || days < 0) {
        return res.status(400).json({ error: "leaveReminderBusinessDays must be a non-negative number" });
      }
      settings.leaveReminderBusinessDays = days;
    }
    if (leaveEscalateBusinessDays !== undefined) {
      const days = Number(leaveEscalateBusinessDays);
      if (!Number.isFinite(days) || days < 0) {
        return res.status(400).json({ error: "leaveEscalateBusinessDays must be a non-negative number" });
      }
      settings.leaveEscalateBusinessDays = days;
    }

    org.settings = settings;
    org.markModified("settings");
    await org.save();

    res.json({ settings });
  } catch (error) {
    console.error("[updateOrgLeaveSettings] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 21. PATCH /api/leave/balance/override
export const overrideLeaveBalance: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can override leave balances" });
    }

    const { userId: targetUserId, leaveType, totalDays } = req.body;
    if (!targetUserId || !mongoose.Types.ObjectId.isValid(targetUserId)) {
      return res.status(400).json({ error: "userId is required" });
    }
    if (!leaveType || typeof leaveType !== "string") {
      return res.status(400).json({ error: "leaveType is required" });
    }
    const parsedTotal = Number(totalDays);
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0) {
      return res.status(400).json({ error: "totalDays must be a non-negative number" });
    }

    const targetUser = await User.findOne({ _id: targetUserId, organizationId: ctx.user.organizationId });
    if (!targetUser) {
      return res.status(404).json({ error: "Employee not found in your organization" });
    }

    const balance = await ensureUserLeaveBalance(targetUser._id, ctx.user.organizationId);
    const isStandard = STANDARD_LEAVE_KEYS.includes(leaveType as (typeof STANDARD_LEAVE_KEYS)[number]);
    const previousTotal = isStandard
      ? ((balance as any)[`${leaveType}Total`] as number)
      : balance.extraEntitlements?.find((item: any) => item.policyKey === leaveType)?.totalDays ?? 0;

    if (isStandard) {
      (balance as any)[`${leaveType}Total`] = parsedTotal;
    } else {
      const extra = balance.extraEntitlements?.find((item: any) => item.policyKey === leaveType);
      if (!extra) {
        return res.status(400).json({ error: "Unknown leave type for this employee" });
      }
      extra.totalDays = parsedTotal;
    }

    await balance.save();
    const after = getRemainingDays(balance.toObject(), leaveType);

    await logLeaveBalanceEvent({
      organizationId: ctx.user.organizationId,
      userId: targetUser._id,
      leaveType,
      eventType: "adjustment",
      delta: parsedTotal - previousTotal,
      balanceAfter: after,
      actorId: ctx.user._id,
      note: `Manual entitlement override by admin: ${previousTotal} -> ${parsedTotal} day(s)`,
    });

    res.json({ success: true, balance: balance.toJSON() });
  } catch (error) {
    console.error("[overrideLeaveBalance] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 22. POST /api/leave/jobs/accrual — admin-triggered monthly accrual (testing/support aid)
export const runLeaveAccrualJob: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can trigger the leave accrual job" });
    }

    const { LeaveAccrualService } = await import("../services/LeaveAccrualService");
    const org = await Organization.findById(ctx.user.organizationId).select("settings").lean();
    const settings = ((org as any)?.settings ?? {}) as Record<string, unknown>;
    const updated = await LeaveAccrualService.accrueForOrg(ctx.user.organizationId, settings, new Date());

    res.json({ success: true, updated });
  } catch (error) {
    console.error("[runLeaveAccrualJob] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// 23. POST /api/leave/jobs/carry-forward — admin-triggered FY carry-forward (testing/support aid)
export const runLeaveCarryForwardJob: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireLeaveContext(req, res, { write: true });
    if (!ctx) return;
    if (!isLeaveAdmin(ctx.user)) {
      return res.status(403).json({ error: "Only admins can trigger the leave carry-forward job" });
    }

    const { LeaveAccrualService } = await import("../services/LeaveAccrualService");
    const org = await Organization.findById(ctx.user.organizationId).select("settings").lean();
    const settings = ((org as any)?.settings ?? {}) as Record<string, unknown>;
    const updated = await LeaveAccrualService.carryForwardForOrg(ctx.user.organizationId, settings, new Date());

    res.json({ success: true, updated });
  } catch (error) {
    console.error("[runLeaveCarryForwardJob] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
