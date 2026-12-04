import { Badge } from "@/components/ui/badge";
import { CHART_PALETTE } from "@/lib/chart-colors";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  addDays,
  startOfDay,
} from "date-fns";
import {
  FileText,
  Briefcase,
  HeartPulse,
  Smile,
  Calendar as CalendarIcon,
} from "lucide-react";
import type { BalanceCardItem, LeaveRequest, UserProfile } from "./leaveTypes";

export function getEmployeeSubtitle(user: {
  title?: string;
  department?: string;
  role?: string;
}): string | null {
  const title = user.title?.trim();
  const department = user.department?.trim();
  if (title && department) return `${title} — ${department}`;
  if (title) return title;
  if (department) return department;
  if (user.role === "owner") return "Owner";
  if (user.role === "admin") return "Admin";
  return null;
}

export function getRequestUserId(
  userId: UserProfile | string | { _id?: string; id?: string }
): string | undefined {
  if (!userId) return undefined;
  if (typeof userId === "string") return userId;
  if (userId.id) return userId.id;
  if ((userId as { _id?: string })._id) {
    const raw = (userId as { _id?: string })._id;
    return typeof raw === "string" ? raw : String(raw);
  }
  return undefined;
}

export function getApprovalStepUserId(
  userId: string | { _id?: string; id?: string; toString?: () => string } | undefined
): string | undefined {
  if (!userId) return undefined;
  if (typeof userId === "string") return userId;
  if (userId.id) return userId.id;
  if (userId._id) return typeof userId._id === "string" ? userId._id : String(userId._id);
  if (typeof userId.toString === "function") return userId.toString();
  return undefined;
}

export function getRequestEmployee(req: LeaveRequest): UserProfile {
  const user = req.userId;
  if (user && typeof user === "object" && user.firstName) return user;
  return {
    id: getRequestUserId(user as UserProfile | string) ?? "",
    firstName: "Unknown",
    lastName: "Employee",
    email: "",
    role: "member",
  };
}

export const REPORT_DEPARTMENT_COLORS = CHART_PALETTE;

export const REPORT_LEAVE_TYPE_STYLES: Record<string, { bar: string; label: string }> = {
  annual: { bar: "bg-blue-500", label: "Annual Leave" },
  sick: { bar: "bg-rose-500", label: "Sick Leave" },
  casual: { bar: "bg-amber-500", label: "Casual Leave" },
  parental: { bar: "bg-purple-500", label: "Parental Leave" },
};

export const POLICY_CATEGORY_LABELS: Record<string, string> = {
  annual: "Annual",
  sick: "Sick",
  casual: "Casual",
  parental: "Parental",
  other: "Other",
};

export const BALANCE_CARD_COLORS: Record<string, string> = {
  annual: "bg-emerald-500",
  sick: "bg-blue-500",
  casual: "bg-amber-500",
  parental: "bg-purple-500",
  other: "bg-primary",
};

export function buildBalanceCards(balance: {
  annualTotal: number;
  annualUsed: number;
  sickTotal: number;
  sickUsed: number;
  casualTotal: number;
  casualUsed: number;
  parentalTotal: number;
  parentalUsed: number;
  extraEntitlements?: { policyKey: string; label: string; totalDays: number; usedDays?: number }[];
  policyAssignments?: { policyKey: string; policyLabel: string; category: string; totalDays: number }[];
}): BalanceCardItem[] {
  const standardMeta = [
    { category: "annual", label: "Annual Leave", total: balance.annualTotal, used: balance.annualUsed },
    { category: "sick", label: "Sick Leave", total: balance.sickTotal, used: balance.sickUsed },
    { category: "casual", label: "Casual Leave", total: balance.casualTotal, used: balance.casualUsed },
    { category: "parental", label: "Parental Leave", total: balance.parentalTotal, used: balance.parentalUsed },
  ] as const;

  const cards: BalanceCardItem[] = [];
  const seenKeys = new Set<string>();

  const pushCard = (card: BalanceCardItem) => {
    if (seenKeys.has(card.key)) return;
    seenKeys.add(card.key);
    cards.push(card);
  };

  const cardFromAssignment = (assignment: {
    policyKey: string;
    policyLabel: string;
    category: string;
    totalDays: number;
  }) => {
    const standardKeys = ["annual", "sick", "casual", "parental"] as const;
    if ((standardKeys as readonly string[]).includes(assignment.policyKey)) {
      const meta = standardMeta.find((item) => item.category === assignment.policyKey);
      const total = meta?.total ?? assignment.totalDays;
      const used = meta?.used ?? 0;
      pushCard({
        key: assignment.policyKey,
        label: assignment.policyLabel,
        category: assignment.category,
        total,
        used,
        remaining: Math.max(0, total - used),
      });
      return;
    }

    const extra = balance.extraEntitlements?.find((item) => item.policyKey === assignment.policyKey);
    const total = extra?.totalDays ?? assignment.totalDays;
    const used = extra?.usedDays ?? 0;
    pushCard({
      key: assignment.policyKey,
      label: assignment.policyLabel,
      category: assignment.category,
      total,
      used,
      remaining: Math.max(0, total - used),
    });
  };

  for (const assignment of balance.policyAssignments ?? []) {
    cardFromAssignment(assignment);
  }

  // Assignment-only: no extras dump, no legacy "show all totals" fallback.
  return cards;
}

export function getPolicyIcon(key: string) {
  switch (key) {
    case "annual":
      return Briefcase;
    case "sick":
      return HeartPulse;
    case "casual":
      return Smile;
    case "parental":
      return CalendarIcon;
    default:
      return FileText;
  }
}

export function getPolicyIconStyles(key: string) {
  switch (key) {
    case "annual":
      return "bg-blue-50 dark:bg-blue-950/20 text-blue-500";
    case "sick":
      return "bg-rose-50 dark:bg-rose-950/20 text-rose-500";
    case "casual":
      return "bg-amber-50 dark:bg-amber-950/20 text-amber-500";
    case "parental":
      return "bg-purple-50 dark:bg-purple-950/20 text-purple-500";
    default:
      return "bg-muted dark:bg-background text-muted-foreground";
  }
}

export function getPolicyBadgeStyles(category: string) {
  switch (category) {
    case "annual":
      return "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/50";
    case "sick":
      return "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/50";
    case "casual":
      return "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900/50";
    case "parental":
      return "bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-900/50";
    default:
      return "bg-muted dark:bg-background/50 text-foreground dark:text-muted-foreground border-border dark:border-border";
  }
}

export function getApprovalLabel(approvalType: string) {
  switch (approvalType) {
    case "auto":
      return "Auto-approved";
    case "hr":
      return "HR Review";
    default:
      return "Manager";
  }
}

export function getCarryOverLabel(carryOverDays: number) {
  return carryOverDays > 0 ? `Up to ${carryOverDays} days` : "None";
}

export const POLICY_USAGE_BAR_COLORS: Record<string, string> = {
  annual: "bg-blue-500",
  sick: "bg-orange-500",
  casual: "bg-primary",
  parental: "bg-emerald-500",
};

export function getTimelineDotColor(status: LeaveRequest["status"]) {
  switch (status) {
    case "approved":
      return "bg-emerald-500";
    case "rejected":
      return "bg-rose-500";
    default:
      return "bg-blue-500";
  }
}

export function getTimelineTitle(req: LeaveRequest) {
  const type = req.leaveType.charAt(0).toUpperCase() + req.leaveType.slice(1);
  const range = `${format(new Date(req.startDate), "MMM d")}–${format(new Date(req.endDate), "MMM d, yyyy")}`;
  switch (req.status) {
    case "approved":
      return `${type} Leave approved — ${range}`;
    case "rejected":
      return `${type} Leave rejected — ${range}`;
    default:
      return `${type} Leave submitted — ${range}`;
  }
}

export function getTimelineDescription(req: LeaveRequest) {
  const daysLabel = `${req.totalDays} ${req.totalDays === 1 ? "day" : "days"}`;
  if (req.status === "approved" && req.approvedBy) {
    return `Approved by ${req.approvedBy}. ${req.reason}`;
  }
  if (req.status === "rejected" && req.approvedBy) {
    const reason = req.rejectReason?.trim() || req.reason;
    return `Rejected by ${req.approvedBy}. Reason: ${reason}`;
  }
  if (req.status === "pending") {
    return `Submitted request for ${daysLabel} of ${req.leaveType} leave. Reason: ${req.reason}. Awaiting manager review.`;
  }
  return req.reason;
}

export function getShortEmployeeName(user: UserProfile) {
  return `${user.firstName} ${user.lastName[0]}.`;
}

export function normalizeDay(date: Date) {
  return startOfDay(date);
}

/** Format a Date or date string as a local yyyy-MM-dd key (for holiday lookups). */
export function toDateKeySafe(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function requestCoversDay(req: LeaveRequest, day: Date): boolean {
  const start = normalizeDay(new Date(req.startDate));
  const end = normalizeDay(new Date(req.endDate));
  const d = normalizeDay(day);
  return d >= start && d <= end;
}

export function requestOverlapsMonth(req: LeaveRequest, month: Date): boolean {
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const start = normalizeDay(new Date(req.startDate));
  const end = normalizeDay(new Date(req.endDate));
  return start <= monthEnd && end >= monthStart;
}

export function countDaysInMonthOverlap(req: LeaveRequest, month: Date): number {
  const monthStart = normalizeDay(startOfMonth(month));
  const monthEnd = normalizeDay(endOfMonth(month));
  const start = normalizeDay(new Date(req.startDate));
  const end = normalizeDay(new Date(req.endDate));
  const overlapStart = start > monthStart ? start : monthStart;
  const overlapEnd = end < monthEnd ? end : monthEnd;
  if (overlapStart > overlapEnd) return 0;
  let count = 0;
  let d = overlapStart;
  while (d <= overlapEnd) {
    count++;
    d = addDays(d, 1);
  }
  return count;
}

export function getCalendarGridDays(month: Date): Date[] {
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const padStart = (getDay(monthStart) + 6) % 7;
  const gridStart = addDays(monthStart, -padStart);
  const padEnd = getDay(monthEnd) === 0 ? 0 : 7 - getDay(monthEnd);
  const gridEnd = addDays(monthEnd, padEnd);
  return eachDayOfInterval({ start: gridStart, end: gridEnd });
}

export const CALENDAR_LEAVE_STYLES: Record<string, { dot: string; badge: string }> = {
  annual: {
    dot: "bg-blue-500",
    badge: "bg-blue-100 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900",
  },
  sick: {
    dot: "bg-rose-500",
    badge: "bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900",
  },
  casual: {
    dot: "bg-amber-500",
    badge: "bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-900",
  },
  parental: {
    dot: "bg-purple-500",
    badge: "bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-900",
  },
  pending: {
    dot: "bg-orange-500",
    badge: "bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-900",
  },
  holiday: {
    dot: "bg-amber-600",
    badge: "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900",
  },
};

export function getCalendarEntryStyle(req: LeaveRequest) {
  if (req.status === "pending") return CALENDAR_LEAVE_STYLES.pending;
  return CALENDAR_LEAVE_STYLES[req.leaveType] ?? CALENDAR_LEAVE_STYLES.annual;
}

export function getLeaveTypeBadgeColor(type: string) {
  switch (type) {
    case "annual":
      return "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900";
    case "sick":
      return "bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900";
    case "casual":
      return "bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900";
    case "parental":
      return "bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-900";
    default:
      return "bg-muted dark:bg-card text-foreground dark:text-foreground";
  }
}

export function getLeaveTypeLabel(type: string) {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function getStatusBadge(status: string) {
  switch (status) {
    case "approved":
      return (
        <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 hover:bg-emerald-50 border border-emerald-200 dark:border-emerald-900 font-bold px-2 py-0.5 rounded-full capitalize">
          Approved
        </Badge>
      );
    case "rejected":
      return (
        <Badge className="bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 hover:bg-rose-50 border border-rose-200 dark:border-rose-900 font-bold px-2 py-0.5 rounded-full capitalize">
          Rejected
        </Badge>
      );
    case "pending":
      return (
        <Badge className="bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400 hover:bg-orange-50 border border-orange-200 dark:border-orange-900 font-bold px-2 py-0.5 rounded-full capitalize">
          Pending
        </Badge>
      );
    case "cancelled":
      return (
        <Badge className="bg-muted text-muted-foreground border border-border font-bold px-2 py-0.5 rounded-full capitalize">
          Cancelled
        </Badge>
      );
    case "draft":
      return (
        <Badge className="bg-slate-50 text-slate-600 dark:bg-slate-900/40 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold px-2 py-0.5 rounded-full capitalize">
          Draft
        </Badge>
      );
    default:
      return (
        <Badge className="bg-muted text-foreground hover:bg-muted capitalize font-medium">{status}</Badge>
      );
  }
}
