import mongoose from "mongoose";
import { User, LeavePolicy } from "../models";

type ApprovalStep = {
  userId: mongoose.Types.ObjectId;
  role: "manager" | "hr";
  status: "done" | "pending" | "waiting";
  updatedAt?: Date;
  /** Original approver when a delegate is acting */
  delegatedFromId?: mongoose.Types.ObjectId;
};

const DEFAULT_APPROVAL_TYPES: Record<string, "manager" | "auto" | "hr"> = {
  annual: "manager",
  sick: "auto",
  casual: "manager",
  parental: "hr",
};

export async function resolveApprovalType(
  organizationId: mongoose.Types.ObjectId,
  leaveType: string
): Promise<"manager" | "auto" | "hr"> {
  const policy = await LeavePolicy.findOne({
    organizationId,
    key: leaveType,
    isActive: { $ne: false },
  }).lean();
  if (policy?.approvalType) {
    return policy.approvalType as "manager" | "auto" | "hr";
  }
  return DEFAULT_APPROVAL_TYPES[leaveType] ?? "manager";
}

/** If the approver has an active delegate, return the delegate user id. */
export async function resolveActiveDelegate(
  approverId: mongoose.Types.ObjectId,
  asOf = new Date()
): Promise<{ delegateId: mongoose.Types.ObjectId; originalId: mongoose.Types.ObjectId } | null> {
  const approver = await User.findById(approverId)
    .select("delegateApproverId delegateStartDate delegateEndDate")
    .lean();
  if (!approver?.delegateApproverId) return null;

  const start = approver.delegateStartDate ? new Date(approver.delegateStartDate) : null;
  const end = approver.delegateEndDate ? new Date(approver.delegateEndDate) : null;
  if (start && asOf < start) return null;
  if (end) {
    const endOfDay = new Date(end);
    endOfDay.setHours(23, 59, 59, 999);
    if (asOf > endOfDay) return null;
  }

  return {
    delegateId: approver.delegateApproverId as mongoose.Types.ObjectId,
    originalId: approverId,
  };
}

async function resolveApproverWithDelegate(
  primaryId: mongoose.Types.ObjectId
): Promise<{ userId: mongoose.Types.ObjectId; delegatedFromId?: mongoose.Types.ObjectId }> {
  const delegate = await resolveActiveDelegate(primaryId);
  if (delegate) {
    return { userId: delegate.delegateId, delegatedFromId: delegate.originalId };
  }
  return { userId: primaryId };
}

export async function buildApprovalFlowForPolicy(
  currentUser: {
    _id: mongoose.Types.ObjectId;
    organizationId: mongoose.Types.ObjectId;
    managerId?: mongoose.Types.ObjectId;
  },
  approvalType: "manager" | "auto" | "hr",
  /** Selected on Apply Leave — preferred over profile managerId */
  reportToId?: mongoose.Types.ObjectId | null
): Promise<ApprovalStep[]> {
  if (approvalType === "auto") return [];

  const orgId = currentUser.organizationId;

  if (approvalType === "hr") {
    const hrAdmin = await User.findOne({
      organizationId: orgId,
      role: { $in: ["owner", "admin"] },
      _id: { $ne: currentUser._id },
    });
    if (hrAdmin) {
      const resolved = await resolveApproverWithDelegate(hrAdmin._id);
      return [{
        userId: resolved.userId,
        role: "hr",
        status: "pending",
        delegatedFromId: resolved.delegatedFromId,
      }];
    }
    return [];
  }

  // manager approval — prefer explicit "Report to" from the leave form
  const managerCandidate = reportToId || currentUser.managerId;
  if (managerCandidate) {
    const resolved = await resolveApproverWithDelegate(managerCandidate);
    return [{
      userId: resolved.userId,
      role: "manager",
      status: "pending",
      delegatedFromId: resolved.delegatedFromId,
    }];
  }

  const admin = await User.findOne({
    organizationId: orgId,
    role: { $in: ["owner", "admin"] },
    _id: { $ne: currentUser._id },
  });
  if (admin) {
    const resolved = await resolveApproverWithDelegate(admin._id);
    return [{
      userId: resolved.userId,
      role: "manager",
      status: "pending",
      delegatedFromId: resolved.delegatedFromId,
    }];
  }
  return [];
}

/** Validate reportTo is another active member of the same org. */
export async function resolveValidReportTo(
  organizationId: mongoose.Types.ObjectId,
  requesterId: mongoose.Types.ObjectId,
  reportTo: unknown
): Promise<{ ok: true; id: mongoose.Types.ObjectId } | { ok: false; error: string }> {
  if (reportTo == null || reportTo === "") {
    return { ok: false, error: "Please select who this leave request reports to" };
  }
  const idStr = String(reportTo);
  if (!mongoose.Types.ObjectId.isValid(idStr)) {
    return { ok: false, error: "Invalid Report to selection" };
  }
  const id = new mongoose.Types.ObjectId(idStr);
  if (id.equals(requesterId)) {
    return { ok: false, error: "You cannot report to yourself" };
  }
  const member = await User.findOne({ _id: id, organizationId }).select("_id").lean();
  if (!member) {
    return { ok: false, error: "Selected Report to person is not in your organization" };
  }
  return { ok: true, id };
}

export async function buildApprovalPreviewSteps(
  currentUser: {
    _id: mongoose.Types.ObjectId;
    organizationId: mongoose.Types.ObjectId;
    managerId?: mongoose.Types.ObjectId;
  },
  leaveType: string,
  reportToId?: mongoose.Types.ObjectId | null
) {
  const approvalType = await resolveApprovalType(currentUser.organizationId, leaveType);
  if (approvalType === "auto") {
    return { approvalType, steps: [] as Array<{ name: string; role: string; status: string }> };
  }

  const flow = await buildApprovalFlowForPolicy(currentUser, approvalType, reportToId);
  const steps: Array<{ name: string; role: string; status: string }> = [];

  for (const step of flow) {
    const approver = await User.findById(step.userId).select("firstName lastName role").lean();
    let name = approver ? `${approver.firstName} ${approver.lastName}` : "Approver";
    if (step.delegatedFromId) {
      const original = await User.findById(step.delegatedFromId).select("firstName lastName").lean();
      if (original) {
        name = `${name} (delegate for ${original.firstName} ${original.lastName})`;
      }
    }
    const roleLabel = step.role === "hr" ? "HR Admin" : "Direct Manager";
    steps.push({ name, role: roleLabel, status: "pending" });
  }

  if (steps.length === 0) {
    steps.push({ name: "Organization Admin", role: "Admin", status: "pending" });
  }

  return { approvalType, steps };
}
