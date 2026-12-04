/** Shared types for the Leave Management feature (page + extracted tab components). */

export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string;
  title?: string;
  department?: string;
  role: string;
}

export interface LeaveRequest {
  id: string;
  userId: UserProfile;
  leaveType: "annual" | "sick" | "casual" | "parental" | string;
  startDate: string;
  endDate: string;
  totalDays: number;
  halfDay: boolean;
  halfDayPeriod?: "am" | "pm";
  reason: string;
  handoverTo?: {
    firstName: string;
    lastName: string;
  };
  reportTo?: {
    firstName: string;
    lastName: string;
    id?: string;
  };
  supportingDocumentUrl?: string;
  status: "pending" | "approved" | "rejected" | "cancelled" | "draft";
  approvedBy?: string;
  rejectReason?: string;
  approvalFlow: {
    userId: string | { _id?: string; id?: string; toString?: () => string };
    role: "manager" | "hr";
    status: "done" | "pending" | "waiting";
    updatedAt?: string;
  }[];
  createdAt: string;
}

export interface LeavePolicyItem {
  id: string;
  key: string;
  category: "annual" | "sick" | "casual" | "parental" | "other";
  label: string;
  totalDays: number;
  description: string;
  carryOverDays: number;
  approvalType: "manager" | "auto" | "hr";
  rules: string[];
  isActive: boolean;
}

export interface PolicyAssignmentItem {
  policyId?: string | null;
  policyKey: string;
  policyLabel: string;
  category: string;
  totalDays: number;
  assignedAt?: string;
  isLegacy?: boolean;
}

export interface MemberAssignmentRow {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  title: string;
  role: string;
  teams: string[];
  assignments: PolicyAssignmentItem[];
}

export interface BalanceCardItem {
  key: string;
  label: string;
  category: string;
  total: number;
  used: number;
  remaining: number;
}

export interface HolidayItem {
  id: string;
  date: string;
  name: string;
  location?: string;
}
