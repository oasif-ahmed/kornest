import React, { useEffect, useMemo, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { queryKeys } from "@/lib/queryKeys";
import {
  useLeaveBalance,
  useLeaveHolidays,
  useLeaveManagerMeta,
  useLeaveRequests,
} from "@/hooks/useLeave";
import { format, isSameMonth, startOfDay } from "date-fns";
import { useNavigate, useSearchParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Plus, Search, X } from "lucide-react";
import {
  LeaveApprovals,
  LeaveBalanceCards,
  LeaveCalendar,
  LeaveCapacityPanel,
  LeaveDashboard,
  LeaveExportPanel,
  LeaveHolidaysPanel,
  LeavePolicies,
  LeaveReports,
  LeaveRequestsTable,
  LeaveTabNav,
  buildBalanceCards,
  getApprovalStepUserId,
  getCalendarGridDays,
  getPolicyBadgeStyles,
  getRequestEmployee,
  getRequestUserId,
  getTimelineDescription,
  getTimelineDotColor,
  getTimelineTitle,
  normalizeDay,
  requestCoversDay,
  requestOverlapsMonth,
  countDaysInMonthOverlap,
  POLICY_CATEGORY_LABELS,
  REPORT_DEPARTMENT_COLORS,
} from "@/components/leave";
import type {
  DelegateFormState,
  LeavePolicyItem,
  LeaveRequest,
  MemberAssignmentRow,
} from "@/components/leave";

export default function LeaveManagement() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // URL tab synchronization
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "dashboard";
  const setActiveTab = (tab: string) => setSearchParams({ tab });

  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [calendarDeptFilter, setCalendarDeptFilter] = useState("all");
  const [calendarTypeFilter, setCalendarTypeFilter] = useState("all");
  const [editingPolicy, setEditingPolicy] = useState<LeavePolicyItem | null>(null);
  const [createPolicyOpen, setCreatePolicyOpen] = useState(false);
  const [assignPolicyOpen, setAssignPolicyOpen] = useState(false);
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; requestId: string; employeeName?: string }>({
    open: false,
    requestId: "",
  });
  const [rejectReason, setRejectReason] = useState("");
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    totalDays: 0,
    description: "",
    carryOverDays: 0,
    approvalType: "manager" as LeavePolicyItem["approvalType"],
    rules: "",
  });
  const [createPolicyForm, setCreatePolicyForm] = useState({
    label: "",
    category: "annual" as LeavePolicyItem["category"],
    totalDays: 0,
    description: "",
    carryOverDays: 0,
    approvalType: "manager" as LeavePolicyItem["approvalType"],
    rules: "",
  });
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [assignForm, setAssignForm] = useState({
    applyAllPolicies: false,
    policyId: "",
    targetType: "employees" as "employees" | "team",
    userIds: [] as string[],
    teamId: "",
  });

  // P1: requests filtering/pagination, holidays form, delegation form, export
  const [requestPage, setRequestPage] = useState(1);
  const [requestScope, setRequestScope] = useState<"all" | "team" | "mine">("all");
  const [requestStatusFilter, setRequestStatusFilter] = useState("all");
  const [requestSearch, setRequestSearch] = useState("");
  const [holidayName, setHolidayName] = useState("");
  const [holidayDate, setHolidayDate] = useState("");
  const [delegateForm, setDelegateForm] = useState<DelegateFormState>({
    delegateApproverId: "",
    delegateStartDate: "",
    delegateEndDate: "",
  });
  const [exportYear, setExportYear] = useState(() => new Date().getFullYear());
  const [capacityDate, setCapacityDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [isExporting, setIsExporting] = useState(false);

  const { user: localUser, isLoading: authLoading } = useAuth();
  const isHRAdmin = !!localUser && ["owner", "admin"].includes(localUser.role);

  const { data: managerMeta } = useLeaveManagerMeta(localUser?.id);
  const isManager = !!managerMeta?.isManager;
  const showScopeToggle = isHRAdmin || isManager;

  useEffect(() => {
    setRequestPage(1);
  }, [requestScope, requestStatusFilter]);

  // Queries
  const { data: statsData, isLoading: statsLoading } = useQuery({
    queryKey: [...queryKeys.leave.stats(), localUser?.id],
    queryFn: async () => {
      const res = await authFetch("/api/leave/stats");
      if (!res.ok) throw new Error("Failed to fetch leave stats");
      return res.json();
    },
    enabled: !!localUser?.id,
  });

  const { data: lowBalanceData } = useQuery({
    queryKey: queryKeys.leave.balances(localUser?.id),
    queryFn: async () => {
      const res = await authFetch("/api/leave/balances?lowThreshold=2");
      if (!res.ok) throw new Error("Failed to fetch leave balances");
      return res.json();
    },
    enabled: !!localUser?.id && isHRAdmin,
  });

  // Requests tab: paginated + scoped + status filtered
  const { data: requestsData, isLoading: requestsLoading } = useLeaveRequests(localUser?.id, {
    page: requestPage,
    limit: 50,
    scope: requestScope === "all" ? undefined : requestScope,
    status: requestStatusFilter === "all" ? undefined : requestStatusFilter,
  });

  // Calendar + Dashboard: scoped, larger window (no status filter, drives client-side aggregation)
  const { data: scopedRequestsData } = useLeaveRequests(localUser?.id, {
    limit: 500,
    scope: requestScope === "all" ? undefined : requestScope,
  });
  const scopedRequests: LeaveRequest[] = scopedRequestsData?.requests ?? [];

  // Approvals / History / activity timeline: unscoped (full visible set for this user)
  const { data: allRequestsData, isLoading: allRequestsLoading } = useLeaveRequests(localUser?.id, {
    limit: 500,
  });
  const allRequests: LeaveRequest[] = allRequestsData?.requests ?? [];

  const { data: holidaysData, isLoading: holidaysLoading } = useLeaveHolidays(
    localUser?.id,
    calendarMonth.getFullYear()
  );
  const holidays = holidaysData?.holidays ?? [];

  const { data: policiesData, isLoading: policiesLoading } = useQuery({
    queryKey: queryKeys.leave.policies(),
    queryFn: async () => {
      const res = await authFetch("/api/leave/policies");
      if (!res.ok) throw new Error("Failed to fetch leave policies");
      return res.json();
    },
    enabled: !!localUser?.id,
  });

  const { data: membersData } = useQuery({
    queryKey: ["auth", "members", localUser?.id],
    queryFn: async () => {
      const res = await authFetch("/api/auth/members");
      if (!res.ok) throw new Error("Failed to fetch members");
      return res.json();
    },
    enabled: !!localUser?.id && isHRAdmin && assignPolicyOpen,
  });

  const { data: orgMembersData } = useQuery({
    queryKey: ["auth", "members", "delegation", localUser?.id],
    queryFn: async () => {
      const res = await authFetch("/api/auth/members");
      if (!res.ok) throw new Error("Failed to fetch members");
      return res.json();
    },
    enabled: !!localUser?.id && activeTab === "approvals",
  });

  const { data: assignmentsData, isLoading: assignmentsLoading } = useQuery({
    queryKey: queryKeys.leave.assignments(localUser?.id),
    queryFn: async () => {
      const res = await authFetch("/api/leave/assignments");
      if (!res.ok) throw new Error("Failed to fetch policy assignments");
      return res.json();
    },
    enabled: !!localUser?.id && isHRAdmin && activeTab === "assignments",
  });

  const { data: teamsData } = useQuery({
    queryKey: ["teams", localUser?.id],
    queryFn: async () => {
      const res = await authFetch("/api/teams");
      if (!res.ok) throw new Error("Failed to fetch teams");
      return res.json();
    },
    enabled: !!localUser?.id && isHRAdmin && assignPolicyOpen,
  });

  const { data: balance, isLoading: balanceLoading } = useLeaveBalance(localUser?.id);

  const reportsYear = new Date().getFullYear();
  const { data: reportsData, isLoading: reportsLoading } = useQuery({
    queryKey: [...queryKeys.leave.reports(localUser?.id), reportsYear],
    queryFn: async () => {
      const res = await authFetch(`/api/leave/reports?year=${reportsYear}`);
      if (!res.ok) throw new Error("Failed to fetch leave reports");
      return res.json();
    },
    enabled: !!localUser?.id && activeTab === "reports",
  });

  const { data: capacityData, isLoading: capacityLoading } = useQuery({
    queryKey: [...queryKeys.leave.all, "capacity", capacityDate, localUser?.id],
    queryFn: async () => {
      const res = await authFetch(`/api/leave/capacity?date=${encodeURIComponent(capacityDate)}`);
      if (!res.ok) throw new Error("Failed to fetch capacity");
      return res.json();
    },
    enabled: !!localUser?.id && (isHRAdmin || isManager) && activeTab === "capacity",
  });

  const { data: delegationData } = useQuery({
    queryKey: queryKeys.leave.delegation(localUser?.id),
    queryFn: async () => {
      const res = await authFetch("/api/leave/delegation");
      if (!res.ok) throw new Error("Failed to fetch delegation settings");
      return res.json();
    },
    enabled: !!localUser?.id,
  });

  useEffect(() => {
    if (delegationData) {
      setDelegateForm({
        delegateApproverId: delegationData.delegateApproverId ?? "",
        delegateStartDate: delegationData.delegateStartDate
          ? format(new Date(delegationData.delegateStartDate), "yyyy-MM-dd")
          : "",
        delegateEndDate: delegationData.delegateEndDate
          ? format(new Date(delegationData.delegateEndDate), "yyyy-MM-dd")
          : "",
      });
    }
  }, [delegationData]);

  // Action mutation (Approve/Reject/Cancel/Submit draft)
  const actMutation = useMutation({
    mutationFn: async ({
      requestId,
      action,
      rejectReason: reason,
    }: {
      requestId: string;
      action: "approve" | "reject" | "cancel" | "submit";
      rejectReason?: string;
    }) => {
      const res = await authFetch(`/api/leave/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "reject"
            ? { action, rejectReason: reason }
            : { action }
        ),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update request");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: `Leave request has been successfully ${data.status}.`,
      });
      setRejectDialog({ open: false, requestId: "" });
      setRejectReason("");
      setBulkConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ["leave"] });
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Action failed",
        description: err.message || "Failed to process leave request.",
      });
    }
  });

  const handleAction = (requestId: string, action: "approve" | "reject" | "cancel" | "submit") => {
    actMutation.mutate({ requestId, action });
  };

  const handleCancelRequest = (requestId: string) => {
    actMutation.mutate({ requestId, action: "cancel" });
  };

  const handleSubmitDraft = (requestId: string) => {
    actMutation.mutate({ requestId, action: "submit" });
  };

  const openRejectDialog = (requestId: string, employeeName?: string) => {
    setRejectDialog({ open: true, requestId, employeeName });
    setRejectReason("");
  };

  const handleRejectConfirm = () => {
    if (rejectReason.trim().length < 5) {
      toast({
        variant: "destructive",
        description: "Please provide a cancellation reason (at least 5 characters).",
      });
      return;
    }
    actMutation.mutate({
      requestId: rejectDialog.requestId,
      action: "reject",
      rejectReason: rejectReason.trim(),
    });
  };

  const updatePolicyMutation = useMutation({
    mutationFn: async ({ policyId, payload }: { policyId: string; payload: Record<string, unknown> }) => {
      const res = await authFetch(`/api/leave/policies/${policyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update policy");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Policy updated",
        description: "Leave policy settings were saved successfully.",
      });
      setEditingPolicy(null);
      queryClient.invalidateQueries({ queryKey: ["leave"] });
    },
    onError: (err: Error) => {
      toast({
        variant: "destructive",
        title: "Update failed",
        description: err.message || "Failed to update leave policy.",
      });
    },
  });

  const openPolicyEditor = (policy: LeavePolicyItem) => {
    setEditingPolicy(policy);
    setPolicyForm({
      totalDays: policy.totalDays,
      description: policy.description,
      carryOverDays: policy.carryOverDays,
      approvalType: policy.approvalType,
      rules: policy.rules.join("\n"),
    });
  };

  const handleSavePolicy = () => {
    if (!editingPolicy) return;
    updatePolicyMutation.mutate({
      policyId: editingPolicy.id,
      payload: {
        totalDays: policyForm.totalDays,
        description: policyForm.description,
        carryOverDays: policyForm.carryOverDays,
        approvalType: policyForm.approvalType,
        rules: policyForm.rules.split("\n").map((rule) => rule.trim()).filter(Boolean),
      },
    });
  };

  const createPolicyMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await authFetch("/api/leave/policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create policy");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Policy created", description: "The new leave policy is ready to assign." });
      setCreatePolicyOpen(false);
      setCreatePolicyForm({
        label: "",
        category: "annual",
        totalDays: 0,
        description: "",
        carryOverDays: 0,
        approvalType: "manager",
        rules: "",
      });
      queryClient.invalidateQueries({ queryKey: ["leave"] });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Create failed", description: err.message });
    },
  });

  const assignPolicyMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await authFetch("/api/leave/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to assign policy");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Assignment complete", description: data.message });
      setAssignPolicyOpen(false);
      setAssignForm({
        applyAllPolicies: false,
        policyId: "",
        targetType: "employees",
        userIds: [],
        teamId: "",
      });
      queryClient.invalidateQueries({ queryKey: ["leave"] });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Assignment failed", description: err.message });
    },
  });

  const handleCreatePolicy = () => {
    if (!createPolicyForm.label.trim()) {
      toast({ variant: "destructive", description: "Policy name is required." });
      return;
    }
    createPolicyMutation.mutate({
      label: createPolicyForm.label.trim(),
      category: createPolicyForm.category,
      totalDays: createPolicyForm.totalDays,
      description: createPolicyForm.description,
      carryOverDays: createPolicyForm.carryOverDays,
      approvalType: createPolicyForm.approvalType,
      rules: createPolicyForm.rules.split("\n").map((rule) => rule.trim()).filter(Boolean),
    });
  };

  const removeAssignmentMutation = useMutation({
    mutationFn: async (payload: { targetUserId: string; policyId?: string; policyKey?: string; category?: string }) => {
      const res = await authFetch("/api/leave/assignments/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to remove assignment");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Assignment removed", description: data.message });
      queryClient.invalidateQueries({ queryKey: ["leave"] });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Remove failed", description: err.message });
    },
  });

  const deletePolicyMutation = useMutation({
    mutationFn: async (policyId: string) => {
      const res = await authFetch(`/api/leave/policies/${policyId}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete policy");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Policy deleted", description: data.message });
      queryClient.invalidateQueries({ queryKey: ["leave"] });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Delete failed", description: err.message });
    },
  });

  // Holidays admin mutations
  const createHolidayMutation = useMutation({
    mutationFn: async (payload: { date: string; name: string }) => {
      const res = await authFetch("/api/leave/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to add holiday");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Holiday added" });
      setHolidayName("");
      setHolidayDate("");
      queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Failed to add holiday", description: err.message });
    },
  });

  const deleteHolidayMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await authFetch(`/api/leave/holidays/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete holiday");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Holiday removed" });
      queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Failed to delete holiday", description: err.message });
    },
  });

  const seedHolidaysMutation = useMutation({
    mutationFn: async () => {
      const res = await authFetch("/api/leave/holidays/seed", { method: "POST" });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to seed holidays");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Holidays seeded", description: `${data.count} default holidays added.` });
      queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Failed to seed holidays", description: err.message });
    },
  });

  // Delegation mutation
  const saveDelegationMutation = useMutation({
    mutationFn: async (payload: { delegateApproverId: string | null; delegateStartDate?: string; delegateEndDate?: string }) => {
      const res = await authFetch("/api/leave/delegation", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to update delegation");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Delegation updated" });
      queryClient.invalidateQueries({ queryKey: queryKeys.leave.delegation(localUser?.id) });
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Failed to update delegation", description: err.message });
    },
  });

  const handleSaveDelegation = () => {
    if (!delegateForm.delegateApproverId) {
      toast({ variant: "destructive", description: "Select a colleague to delegate to." });
      return;
    }
    saveDelegationMutation.mutate({
      delegateApproverId: delegateForm.delegateApproverId,
      delegateStartDate: delegateForm.delegateStartDate || undefined,
      delegateEndDate: delegateForm.delegateEndDate || undefined,
    });
  };

  const handleClearDelegation = () => {
    setDelegateForm({ delegateApproverId: "", delegateStartDate: "", delegateEndDate: "" });
    saveDelegationMutation.mutate({ delegateApproverId: null });
  };

  const handleExportDownload = async (format: "csv" | "xlsx") => {
    setIsExporting(true);
    try {
      const res = await authFetch(`/api/leave/export?year=${exportYear}&format=${format}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}) as any);
        throw new Error(err.error || "Failed to export leave data");
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `leave-export-${exportYear}.${format === "xlsx" ? "xls" : "csv"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Export failed",
        description: err.message || "Failed to export leave data.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const filteredAssignmentMembers = useMemo(() => {
    const members: MemberAssignmentRow[] = assignmentsData?.members ?? [];
    const query = assignmentSearch.trim().toLowerCase();
    if (!query) return members;
    return members.filter((member) => {
      const haystack = [
        member.firstName,
        member.lastName,
        member.email,
        member.department,
        member.teams.join(" "),
        member.assignments.map((a) => a.policyLabel).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [assignmentsData?.members, assignmentSearch]);

  const handleAssignPolicy = () => {
    const payload: Record<string, unknown> = {
      applyAllPolicies: assignForm.applyAllPolicies,
    };
    if (!assignForm.applyAllPolicies && !assignForm.policyId) {
      toast({ variant: "destructive", description: "Select a policy to assign." });
      return;
    }
    if (!assignForm.applyAllPolicies) payload.policyId = assignForm.policyId;

    if (assignForm.targetType === "employees") {
      if (assignForm.userIds.length === 0) {
        toast({ variant: "destructive", description: "Select at least one employee." });
        return;
      }
      payload.userIds = assignForm.userIds;
    } else if (!assignForm.teamId) {
      toast({ variant: "destructive", description: "Select a team." });
      return;
    } else {
      payload.teamId = assignForm.teamId;
    }

    assignPolicyMutation.mutate(payload);
  };

  const handleBulkApprove = () => {
    if (approvalsList.length === 0) {
      toast({ description: "No pending requests to approve." });
      return;
    }
    setBulkConfirmOpen(true);
  };

  const confirmBulkApprove = () => {
    approvalsList.forEach((r: LeaveRequest) => {
      actMutation.mutate({ requestId: r.id, action: "approve" });
    });
  };

  const isLoading = authLoading || statsLoading || allRequestsLoading || policiesLoading || balanceLoading;

  const pendingRequests = allRequests.filter((r: LeaveRequest) => r.status === "pending");

  const currentYear = new Date().getFullYear();
  const filterRequestsThisYear = (requests: LeaveRequest[]) =>
    requests.filter((r: LeaveRequest) => {
      const created = new Date(r.createdAt);
      return !isNaN(created.getTime()) && created.getFullYear() === currentYear;
    });

  const myRequests = allRequests.filter(
    (r: LeaveRequest) => getRequestUserId(r.userId) === localUser?.id
  );
  const myRequestsThisYear = filterRequestsThisYear(myRequests);
  const myPending = myRequestsThisYear.filter((r) => r.status === "pending");
  const myApproved = myRequestsThisYear.filter((r) => r.status === "approved");
  const myRejected = myRequestsThisYear.filter((r) => r.status === "rejected");

  const teamRequestsThisYear = filterRequestsThisYear(allRequests);
  const teamPending = teamRequestsThisYear.filter((r) => r.status === "pending");
  const teamApproved = teamRequestsThisYear.filter((r) => r.status === "approved");
  const teamRejected = teamRequestsThisYear.filter((r) => r.status === "rejected");

  const requestsTabTotal = (isHRAdmin ? teamRequestsThisYear : myRequestsThisYear).length;
  const requestsTabPending = isHRAdmin ? teamPending : myPending;
  const requestsTabApproved = isHRAdmin ? teamApproved : myApproved;
  const requestsTabRejected = isHRAdmin ? teamRejected : myRejected;

  const scopedPending = scopedRequests.filter((r) => r.status === "pending");
  const scopedApproved = scopedRequests.filter((r) => r.status === "approved").slice(0, 5);

  const balanceSummary = balance
    ? {
        totalUsed:
          balance.annualUsed +
          balance.sickUsed +
          balance.casualUsed +
          (balance.parentalUsed ?? 0),
        totalRemaining:
          (balance.annualTotal - balance.annualUsed) +
          (balance.sickTotal - balance.sickUsed) +
          (balance.casualTotal - balance.casualUsed) +
          (balance.parentalTotal - balance.parentalUsed),
      }
    : null;

  const pendingForMe = pendingRequests.filter((r: LeaveRequest) => {
    const currentStep = r.approvalFlow?.find((s) => s.status === "pending");
    if (!currentStep || !localUser?.id) return false;
    return getApprovalStepUserId(currentStep.userId) === localUser.id;
  });

  const approvalsList = isHRAdmin ? pendingRequests : pendingForMe;

  const departmentChartData = useMemo(
    () =>
      (reportsData?.departmentBreakdown ?? []).map(
        (item: { name: string; days: number }, index: number) => ({
          ...item,
          fill: REPORT_DEPARTMENT_COLORS[index % REPORT_DEPARTMENT_COLORS.length],
        })
      ),
    [reportsData?.departmentBreakdown]
  );

  const leaveTypeShareData = reportsData?.leaveTypeShare ?? [];

  const balanceCards = useMemo(
    () => (balance ? buildBalanceCards(balance) : []),
    [balance]
  );

  const calendarDepartments = useMemo(
    () =>
      Array.from(
        new Set(
          scopedRequests
            .map((r: LeaveRequest) => r.userId?.department)
            .filter((d): d is string => Boolean(d))
        )
      ).sort(),
    [scopedRequests]
  );

  const calendarRequests = useMemo(
    () =>
      scopedRequests.filter((r: LeaveRequest) => {
        if (r.status !== "approved" && r.status !== "pending") return false;
        if (!requestOverlapsMonth(r, calendarMonth)) return false;
        if (calendarDeptFilter !== "all" && r.userId?.department !== calendarDeptFilter) return false;
        if (calendarTypeFilter !== "all" && r.leaveType !== calendarTypeFilter) return false;
        return true;
      }),
    [scopedRequests, calendarMonth, calendarDeptFilter, calendarTypeFilter]
  );

  const calendarGridDays = useMemo(() => getCalendarGridDays(calendarMonth), [calendarMonth]);

  const calendarSummary = useMemo(() => {
    const approvedInMonth = calendarRequests.filter((r) => r.status === "approved");
    const pendingInMonth = calendarRequests.filter((r) => r.status === "pending");
    const today = new Date();
    const viewingCurrentMonth = isSameMonth(calendarMonth, today);

    return {
      totalLeaveDays: calendarRequests.reduce(
        (sum, r) => sum + countDaysInMonthOverlap(r, calendarMonth),
        0
      ),
      employeesOnLeave: new Set(
        approvedInMonth.map((r) => getRequestUserId(r.userId)).filter(Boolean)
      ).size,
      pendingApprovals: pendingInMonth.length,
      onLeaveToday: viewingCurrentMonth
        ? approvedInMonth.filter((r) => requestCoversDay(r, today)).length
        : 0,
    };
  }, [calendarRequests, calendarMonth]);

  const calendarTypeBreakdown = useMemo(() => {
    const counts: Record<string, number> = { annual: 0, sick: 0, casual: 0, parental: 0, pending: 0 };
    calendarRequests.forEach((r) => {
      const days = countDaysInMonthOverlap(r, calendarMonth);
      if (r.status === "pending") counts.pending += days;
      else if (r.leaveType in counts) counts[r.leaveType] += days;
    });
    return counts;
  }, [calendarRequests, calendarMonth]);

  const upcomingLeaves = useMemo(() => {
    const today = startOfDay(new Date());
    return scopedRequests
      .filter(
        (r: LeaveRequest) =>
          (r.status === "approved" || r.status === "pending") &&
          normalizeDay(new Date(r.startDate)) >= today
      )
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
      .slice(0, 3);
  }, [scopedRequests]);

  const calendarPendingApprovals = useMemo(
    () => pendingRequests.slice(0, 3),
    [pendingRequests]
  );

  const delegateMembers = useMemo(
    () =>
      (orgMembersData?.members ?? [])
        .filter((m: { id: string }) => m.id !== localUser?.id)
        .map((m: { id: string; firstName: string; lastName: string }) => ({
          id: m.id,
          firstName: m.firstName,
          lastName: m.lastName,
        })),
    [orgMembersData?.members, localUser?.id]
  );

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground dark:text-muted-foreground font-medium">Loading Leave Management...</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      {/* w-full p-8 to take full width */}
      <div className="w-full p-8 space-y-8 bg-muted/50 dark:bg-background/20 min-h-screen" data-tour="leave-main">

        {/* Breadcrumb Header */}
        <div className="flex flex-col gap-5 border-b border-border pb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <span>HR & People</span>
                <span>&gt;</span>
                <span>Leave Management</span>
                <span>&gt;</span>
                <span className="capitalize text-foreground">{activeTab}</span>
              </div>
              <h1 className="text-3xl font-extrabold text-foreground">
                {activeTab === "requests"
                  ? isHRAdmin
                    ? "Team Requests"
                    : "My Requests"
                  : activeTab === "policies"
                  ? "Leave Policies"
                  : activeTab === "assignments"
                  ? "Policy Assignments"
                  : activeTab === "calendar"
                  ? "Leave Calendar"
                  : activeTab === "approvals"
                  ? "Pending Approvals"
                  : activeTab === "reports"
                  ? "Monthly Reports"
                  : activeTab === "history"
                  ? "Leave History"
                  : activeTab === "balance"
                  ? "My Leave Balance"
                  : activeTab === "export"
                  ? "Export Leave Data"
                  : activeTab === "holidays"
                  ? "Holiday Calendar"
                  : activeTab === "capacity"
                  ? "Department Capacity"
                  : "Leave Management"}
              </h1>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">
                {activeTab === "requests"
                  ? "Track leave applications — view status, timelines, and manager feedback in one place."
                  : activeTab === "policies"
                  ? "Define entitlements, carryover rules, approval workflows, and eligibility criteria."
                  : activeTab === "assignments"
                  ? "See which policy is assigned to each employee, and remove assignments when needed."
                  : activeTab === "calendar"
                  ? "Track team leave across the organization in one calendar view."
                  : activeTab === "approvals"
                  ? "Review and approve or reject pending leave requests."
                  : activeTab === "reports"
                  ? "Organization-wide leave analysis, statistics, and trends."
                  : activeTab === "history"
                  ? "Timeline history of past requests."
                  : activeTab === "balance"
                  ? "Your current leave entitlements and usage breakdown."
                  : activeTab === "export"
                  ? "Download leave requests and balances for reporting or payroll."
                  : activeTab === "holidays"
                  ? "Manage the organization's public holiday calendar."
                  : activeTab === "capacity"
                  ? "See which departments are understaffed due to leave."
                  : "Track, request, and approve employee leave across the organization."}
              </p>
            </div>

            <Button
              onClick={() => navigate("/leave/apply")}
              className="h-10 shrink-0 rounded-lg border-none bg-primary px-4 text-sm font-bold text-white shadow-md shadow-primary/10 hover:bg-primary"
            >
              <Plus className="mr-2 h-4 w-4" />
              Apply for Leave
            </Button>
          </div>

          <LeaveTabNav
            activeTab={activeTab}
            onTabChange={setActiveTab}
            isHRAdmin={!!isHRAdmin}
            isManager={isManager}
            requestsLabel={isHRAdmin ? "Team Requests" : "My Requests"}
            approvalsBadge={approvalsList.length}
          />
        </div>

        {/* Tab content wrapper (renders full-width grid) */}
        <div className="w-full">

          {/* 1. Dashboard Tab */}
          {activeTab === "dashboard" && (
            <LeaveDashboard
              statsData={statsData}
              isHRAdmin={isHRAdmin}
              lowBalanceData={lowBalanceData}
              dashboardPendingList={scopedPending}
              approvedRequests={scopedApproved}
              balanceCards={balanceCards}
              onApprove={(id) => handleAction(id, "approve")}
              onReject={openRejectDialog}
              onBulkApprove={handleBulkApprove}
              showScopeToggle={showScopeToggle}
              scope={requestScope}
              onScopeChange={setRequestScope}
            />
          )}

          {/* 2. My Requests Tab */}
          {activeTab === "requests" && (
            <div className="space-y-6 w-full">
              {/* Requests Sub-stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="bg-card border-border dark:border-border p-6 flex items-center justify-between shadow-sm rounded-lg">
                  <div>
                    <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Total Requests</p>
                    <h3 className="text-2xl font-extrabold text-foreground">{requestsTabTotal}</h3>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-1">FY {currentYear} total</p>
                  </div>
                </Card>

                <Card className="bg-card border-border dark:border-border p-6 flex items-center justify-between shadow-sm rounded-lg">
                  <div>
                    <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Pending</p>
                    <h3 className="text-2xl font-extrabold text-foreground">{requestsTabPending.length}</h3>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-1">
                      {isHRAdmin ? "Awaiting team review" : "Awaiting manager approval"}
                    </p>
                  </div>
                </Card>

                <Card className="bg-card border-border dark:border-border p-6 flex items-center justify-between shadow-sm rounded-lg">
                  <div>
                    <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Approved</p>
                    <h3 className="text-2xl font-extrabold text-foreground">{requestsTabApproved.length}</h3>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-1">This financial year</p>
                  </div>
                </Card>

                <Card className="bg-card border-border dark:border-border p-6 flex items-center justify-between shadow-sm rounded-lg">
                  <div>
                    <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Rejected</p>
                    <h3 className="text-2xl font-extrabold text-foreground">{requestsTabRejected.length}</h3>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-1">This financial year</p>
                  </div>
                </Card>
              </div>

              <LeaveRequestsTable
                requests={requestsData?.requests ?? []}
                isLoading={requestsLoading}
                isHRAdmin={isHRAdmin}
                isManager={isManager}
                localUserId={localUser?.id}
                currentYear={currentYear}
                scope={requestScope}
                onScopeChange={setRequestScope}
                statusFilter={requestStatusFilter}
                onStatusFilterChange={setRequestStatusFilter}
                search={requestSearch}
                onSearchChange={setRequestSearch}
                pagination={requestsData?.pagination}
                onPageChange={setRequestPage}
                onCancelRequest={handleCancelRequest}
                onRejectRequest={openRejectDialog}
                onSubmitDraft={handleSubmitDraft}
              />

              {/* Lower Section Timeline & Rules */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">

                {/* Timeline */}
                <div className="lg:col-span-2">
                  <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden h-full">
                    <CardHeader className="p-6 border-b border-border dark:border-border">
                      <CardTitle className="text-md font-bold text-foreground">Request Activity Timeline</CardTitle>
                      <CardDescription className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold">Latest updates on your active and recent requests</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6">
                      {myRequests.length === 0 ? (
                        <div className="py-8 text-center text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
                          No activity yet. Your request history will appear here.
                        </div>
                      ) : (
                        <div className="relative pl-6 border-l border-border dark:border-border space-y-6">
                          {myRequests.slice(0, 8).map((req: LeaveRequest) => (
                            <div key={req.id} className="relative">
                              <div className={`absolute -left-[30px] w-4 h-4 rounded-full border-4 border-white dark:border-background ${getTimelineDotColor(req.status)}`} />
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-4 text-sm font-bold text-foreground dark:text-foreground">
                                  <span>{getTimelineTitle(req)}</span>
                                  <span className="text-[10px] text-muted-foreground font-medium shrink-0">
                                    {format(new Date(req.createdAt), "MMM d, yyyy - h:mm a")}
                                  </span>
                                </div>
                                <p
                                  className={cn(
                                    "text-[11px] leading-relaxed font-semibold p-2.5 rounded-lg border",
                                    req.status === "rejected"
                                      ? "text-rose-600 dark:text-rose-400 bg-rose-50/10 dark:bg-rose-950/10 border-rose-100/50 dark:border-rose-900/40"
                                      : "text-muted-foreground dark:text-muted-foreground bg-muted/50 dark:bg-background/30 border-border dark:border-border/80",
                                    req.status === "approved" && "italic"
                                  )}
                                >
                                  {getTimelineDescription(req)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Right Side Info */}
                <div className="space-y-6">
                  {/* My Leave Balance widget replica */}
                  <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden p-6 space-y-4">
                    <h3 className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider">My Leave Balance (FY {currentYear})</h3>
                    {balance && (
                      <div className="space-y-4">
                        <div>
                          <div className="flex justify-between text-sm font-semibold text-muted-foreground dark:text-muted-foreground mb-1">
                            <span>Annual</span>
                            <span>{balance.annualTotal - balance.annualUsed} / {balance.annualTotal}d</span>
                          </div>
                          <div className="h-1.5 w-full bg-muted dark:bg-card rounded-lg overflow-hidden">
                            <div className="h-full bg-emerald-500" style={{ width: `${((balance.annualTotal - balance.annualUsed) / balance.annualTotal) * 100}%` }} />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-sm font-semibold text-muted-foreground dark:text-muted-foreground mb-1">
                            <span>Sick</span>
                            <span>{balance.sickTotal - balance.sickUsed} / {balance.sickTotal}d</span>
                          </div>
                          <div className="h-1.5 w-full bg-muted dark:bg-card rounded-lg overflow-hidden">
                            <div className="h-full bg-blue-500" style={{ width: `${((balance.sickTotal - balance.sickUsed) / balance.sickTotal) * 100}%` }} />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-sm font-semibold text-muted-foreground dark:text-muted-foreground mb-1">
                            <span>Casual</span>
                            <span>{balance.casualTotal - balance.casualUsed} / {balance.casualTotal}d</span>
                          </div>
                          <div className="h-1.5 w-full bg-muted dark:bg-card rounded-lg overflow-hidden">
                            <div className="h-full bg-amber-500" style={{ width: `${((balance.casualTotal - balance.casualUsed) / balance.casualTotal) * 100}%` }} />
                          </div>
                        </div>
                        {balanceSummary && (
                          <div className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold pt-2 border-t border-border dark:border-border/80">
                            {balanceSummary.totalUsed} total days used · {balanceSummary.totalRemaining} days remaining across all types
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* 3. Leave Calendar Tab */}
          {activeTab === "calendar" && (
            <LeaveCalendar
              calendarMonth={calendarMonth}
              onMonthChange={setCalendarMonth}
              calendarDeptFilter={calendarDeptFilter}
              onDeptFilterChange={setCalendarDeptFilter}
              calendarTypeFilter={calendarTypeFilter}
              onTypeFilterChange={setCalendarTypeFilter}
              calendarDepartments={calendarDepartments}
              calendarGridDays={calendarGridDays}
              calendarRequests={calendarRequests}
              calendarSummary={calendarSummary}
              calendarTypeBreakdown={calendarTypeBreakdown}
              upcomingLeaves={upcomingLeaves}
              calendarPendingApprovals={calendarPendingApprovals}
              pendingCount={pendingRequests.length}
              onApprove={(id) => handleAction(id, "approve")}
              onViewHistory={() => setActiveTab("history")}
              onViewApprovals={() => setActiveTab("approvals")}
              canApprove={isHRAdmin}
              holidays={holidays}
              showScopeToggle={showScopeToggle}
              scope={requestScope}
              onScopeChange={setRequestScope}
            />
          )}

          {/* 4. Policies Tab */}
          {activeTab === "policies" && (
            <LeavePolicies
              isHRAdmin={isHRAdmin}
              policiesData={policiesData}
              policiesLoading={policiesLoading}
              reportsYear={reportsYear}
              onOpenCreatePolicy={() => setCreatePolicyOpen(true)}
              onOpenAssignPolicy={() => setAssignPolicyOpen(true)}
              onEditPolicy={openPolicyEditor}
              onDeletePolicy={(policy) => {
                if (confirm(`Delete policy "${policy.label}"?`)) {
                  deletePolicyMutation.mutate(policy.id);
                }
              }}
            />
          )}

          {/* 4b. Policy Assignments Tab (Admin) */}
          {activeTab === "assignments" && isHRAdmin && (
            <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden w-full">
              <CardHeader className="p-6 border-b border-border dark:border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-md font-bold text-foreground">Employee Policy Assignments</CardTitle>
                  <CardDescription className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold mt-1">
                    Each employee can have different policy packages. Assigning adds another policy — it does not replace others (including the same category).
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                  <input
                    value={assignmentSearch}
                    onChange={(e) => setAssignmentSearch(e.target.value)}
                    placeholder="Search employee, team, policy..."
                    className="pl-9 pr-4 py-2 text-sm border border-border dark:border-border bg-card rounded-lg focus:outline-none focus:ring-1 focus:ring-primary font-semibold w-full"
                  />
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {assignmentsLoading ? (
                  <div className="py-16 text-center text-muted-foreground text-sm font-semibold">Loading assignments...</div>
                ) : filteredAssignmentMembers.length === 0 ? (
                  <div className="py-16 text-center text-muted-foreground text-sm font-semibold px-6">
                    No employees match your search, or no assignments exist yet. Use Assign to Employees on the Policies tab.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted dark:bg-background/50">
                        <TableRow className="border-b border-border dark:border-border">
                          <TableHead className="font-bold text-muted-foreground text-sm">Employee</TableHead>
                          <TableHead className="font-bold text-muted-foreground text-sm">Department</TableHead>
                          <TableHead className="font-bold text-muted-foreground text-sm">Team(s)</TableHead>
                          <TableHead className="font-bold text-muted-foreground text-sm">Assigned Policies</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAssignmentMembers.map((member: MemberAssignmentRow) => (
                          <TableRow key={member.userId} className="border-b border-border dark:border-border align-top">
                            <TableCell className="py-4">
                              <div className="flex flex-col">
                                <span className="text-sm font-bold text-foreground dark:text-foreground">
                                  {member.firstName} {member.lastName}
                                </span>
                                <span className="text-[10px] text-muted-foreground">{member.email}</span>
                              </div>
                            </TableCell>
                            <TableCell className="py-4 text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
                              {member.department || "—"}
                            </TableCell>
                            <TableCell className="py-4 text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
                              {member.teams.length ? member.teams.join(", ") : "—"}
                            </TableCell>
                            <TableCell className="py-4">
                              {member.assignments.length === 0 ? (
                                <span className="text-[10px] text-muted-foreground font-semibold">No policies assigned</span>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {member.assignments.map((assignment) => (
                                    <Badge
                                      key={`${member.userId}-${assignment.policyKey}-${assignment.category}`}
                                      className={cn(
                                        "border text-[10px] font-bold px-2 py-1 flex items-center gap-1.5 transition-colors group pr-1",
                                        getPolicyBadgeStyles(assignment.category)
                                      )}
                                    >
                                      <span>
                                        {assignment.policyLabel} · {POLICY_CATEGORY_LABELS[assignment.category] ?? assignment.category} · {assignment.totalDays}d
                                      </span>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (!confirm(`Remove "${assignment.policyLabel}" from ${member.firstName}?`)) return;
                                          removeAssignmentMutation.mutate({
                                            targetUserId: member.userId,
                                            policyId: assignment.policyId ?? undefined,
                                            policyKey: assignment.policyKey,
                                            category: assignment.category,
                                          });
                                        }}
                                        disabled={removeAssignmentMutation.isPending}
                                        className="rounded-lg p-0.5 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-600 dark:hover:text-white transition-colors focus:outline-none disabled:opacity-50"
                                        title={`Remove ${assignment.policyLabel}`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* 5. Approvals Tab */}
          {activeTab === "approvals" && isHRAdmin && (
            <LeaveApprovals
              approvalsList={approvalsList}
              onApprove={(id) => handleAction(id, "approve")}
              onReject={openRejectDialog}
              onBulkApprove={handleBulkApprove}
              delegateForm={delegateForm}
              onDelegateFormChange={setDelegateForm}
              delegateMembers={delegateMembers}
              currentDelegate={delegationData?.delegate ?? null}
              onSaveDelegation={handleSaveDelegation}
              onClearDelegation={handleClearDelegation}
              isSavingDelegation={saveDelegationMutation.isPending}
              canApprove={isHRAdmin}
            />
          )}

          {/* 6. Reports Tab */}
          {activeTab === "reports" && (
            <LeaveReports
              reportsLoading={reportsLoading}
              departmentChartData={departmentChartData}
              reportsData={reportsData}
              reportsYear={reportsYear}
              leaveTypeShareData={leaveTypeShareData}
            />
          )}

          {activeTab === "capacity" && (isHRAdmin || isManager) && (
            <LeaveCapacityPanel
              date={capacityDate}
              onDateChange={setCapacityDate}
              loading={capacityLoading}
              data={capacityData}
            />
          )}

          {/* 7. History Tab */}
          {activeTab === "history" && (
            <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden w-full">
              <CardHeader className="p-6 border-b border-border dark:border-border">
                <CardTitle className="text-md font-bold text-foreground">Leave History</CardTitle>
                <CardDescription className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold">Timeline history of all past requests</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {(isHRAdmin ? allRequests : myRequests).map((req: LeaveRequest) => {
                    const employee = getRequestEmployee(req);
                    return (
                    <div key={req.id} className="flex items-center justify-between border-b border-border/50 dark:border-border pb-3 last:border-none last:pb-0">
                      <div className="flex items-center gap-3">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={employee.avatarUrl} />
                          <AvatarFallback className="text-[10px] font-bold">
                            {employee.firstName?.[0]}{employee.lastName?.[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-bold text-foreground dark:text-foreground">
                            {employee.firstName} {employee.lastName} — {req.leaveType.charAt(0).toUpperCase() + req.leaveType.slice(1)} Leave
                          </p>
                          <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">
                            {format(new Date(req.startDate), "MMM d")} - {format(new Date(req.endDate), "MMM d, yyyy")} ({req.totalDays} days)
                          </p>
                        </div>
                      </div>
                      {req.status === "approved" && (
                        <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 hover:bg-emerald-50 border border-emerald-200 dark:border-emerald-900 font-bold px-2 py-0.5 rounded-full capitalize">Approved</Badge>
                      )}
                      {req.status === "rejected" && (
                        <Badge className="bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 hover:bg-rose-50 border border-rose-200 dark:border-rose-900 font-bold px-2 py-0.5 rounded-full capitalize">Rejected</Badge>
                      )}
                      {req.status === "pending" && (
                        <Badge className="bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-400 hover:bg-orange-50 border border-orange-200 dark:border-orange-900 font-bold px-2 py-0.5 rounded-full capitalize">Pending</Badge>
                      )}
                      {req.status === "cancelled" && (
                        <Badge className="bg-muted text-muted-foreground border border-border font-bold px-2 py-0.5 rounded-full capitalize">Cancelled</Badge>
                      )}
                    </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* 8. My Balance Tab */}
          {activeTab === "balance" && (
            <LeaveBalanceCards balanceCards={balanceCards} loading={balanceLoading} />
          )}

          {/* 9. Holidays Tab (Admin) */}
          {activeTab === "holidays" && isHRAdmin && (
            <LeaveHolidaysPanel
              holidays={holidays}
              isLoading={holidaysLoading}
              holidayName={holidayName}
              onHolidayNameChange={setHolidayName}
              holidayDate={holidayDate}
              onHolidayDateChange={setHolidayDate}
              onCreate={() => createHolidayMutation.mutate({ date: holidayDate, name: holidayName.trim() })}
              isCreating={createHolidayMutation.isPending}
              onSeed={() => seedHolidaysMutation.mutate()}
              isSeeding={seedHolidaysMutation.isPending}
              onDelete={(id) => {
                if (confirm("Remove this holiday?")) deleteHolidayMutation.mutate(id);
              }}
              isDeleting={deleteHolidayMutation.isPending}
            />
          )}

          {/* 10. Export Tab (Admin) */}
          {activeTab === "export" && isHRAdmin && (
            <LeaveExportPanel
              year={exportYear}
              onYearChange={setExportYear}
              yearOptions={[currentYear, currentYear - 1, currentYear - 2]}
              onDownloadCsv={() => handleExportDownload("csv")}
              onDownloadExcel={() => handleExportDownload("xlsx")}
              isDownloading={isExporting}
            />
          )}

        </div>

      </div>

      <Dialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk approve leave requests?</DialogTitle>
            <DialogDescription>
              This will approve {approvalsList.length} pending request{approvalsList.length === 1 ? "" : "s"} in your queue.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmBulkApprove} disabled={actMutation.isPending}>
              Approve all
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createPolicyOpen} onOpenChange={setCreatePolicyOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Leave Policy</DialogTitle>
            <DialogDescription>
              Add a new leave type for your organization. You can assign it to employees after creating.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="create-policy-label">Policy name *</Label>
              <Input
                id="create-policy-label"
                placeholder="e.g. Senior Annual Leave, Engineering Sick Leave"
                value={createPolicyForm.label}
                onChange={(e) => setCreatePolicyForm((prev) => ({ ...prev, label: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Policy type (category)</Label>
              <Select
                value={createPolicyForm.category}
                onValueChange={(value: LeavePolicyItem["category"]) =>
                  setCreatePolicyForm((prev) => ({ ...prev, category: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="annual">Annual — different teams can get different annual packages</SelectItem>
                  <SelectItem value="sick">Sick</SelectItem>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="parental">Parental</SelectItem>
                  <SelectItem value="other">Other (custom leave type)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[10px] text-muted-foreground">
                Example: create &quot;Team A Annual (25 days)&quot; as Annual type, then assign only to Team A members.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="create-policy-days">Entitlement (days / yr)</Label>
                <Input
                  id="create-policy-days"
                  type="number"
                  min={0}
                  value={createPolicyForm.totalDays}
                  onChange={(e) => setCreatePolicyForm((prev) => ({ ...prev, totalDays: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="create-policy-carryover">Carry-over days</Label>
                <Input
                  id="create-policy-carryover"
                  type="number"
                  min={0}
                  value={createPolicyForm.carryOverDays}
                  onChange={(e) => setCreatePolicyForm((prev) => ({ ...prev, carryOverDays: Number(e.target.value) }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Approval workflow</Label>
              <Select
                value={createPolicyForm.approvalType}
                onValueChange={(value: LeavePolicyItem["approvalType"]) =>
                  setCreatePolicyForm((prev) => ({ ...prev, approvalType: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manager">Manager approval</SelectItem>
                  <SelectItem value="auto">Auto-approved</SelectItem>
                  <SelectItem value="hr">HR review</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-policy-description">Description</Label>
              <Textarea
                id="create-policy-description"
                value={createPolicyForm.description}
                onChange={(e) => setCreatePolicyForm((prev) => ({ ...prev, description: e.target.value }))}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-policy-rules">Policy rules (one per line)</Label>
              <Textarea
                id="create-policy-rules"
                value={createPolicyForm.rules}
                onChange={(e) => setCreatePolicyForm((prev) => ({ ...prev, rules: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreatePolicyOpen(false)}>Cancel</Button>
            <Button
              onClick={handleCreatePolicy}
              disabled={createPolicyMutation.isPending}
              className="bg-primary hover:bg-primary text-white"
            >
              {createPolicyMutation.isPending ? "Creating..." : "Create policy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignPolicyOpen} onOpenChange={setAssignPolicyOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Assign Leave Policy</DialogTitle>
            <DialogDescription>
              Set employee leave entitlements from a policy. Choose specific employees or a team.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <label className="flex items-center gap-2 text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
              <input
                type="checkbox"
                checked={assignForm.applyAllPolicies}
                onChange={(e) => setAssignForm((prev) => ({ ...prev, applyAllPolicies: e.target.checked }))}
              />
              Apply all organization policies (full entitlement package)
            </label>

            {!assignForm.applyAllPolicies && (
              <div className="space-y-2">
                <Label>Policy to assign</Label>
                <Select
                  value={assignForm.policyId}
                  onValueChange={(value) => setAssignForm((prev) => ({ ...prev, policyId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a policy" />
                  </SelectTrigger>
                  <SelectContent>
                    {(policiesData?.policies ?? []).map((policy: LeavePolicyItem) => (
                      <SelectItem key={policy.id} value={policy.id}>
                        {policy.label} ({policy.totalDays} days)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Assign to</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["employees", "team"] as const).map((type) => (
                  <Button
                    key={type}
                    type="button"
                    variant={assignForm.targetType === type ? "default" : "outline"}
                    className={cn(
                      "h-8 text-[10px] font-bold capitalize",
                      assignForm.targetType === type && "bg-primary hover:bg-primary text-white"
                    )}
                    onClick={() => setAssignForm((prev) => ({ ...prev, targetType: type }))}
                  >
                    {type === "employees" ? "Employees" : "Team"}
                  </Button>
                ))}
              </div>
            </div>

            {assignForm.targetType === "employees" && (
              <div className="space-y-2 max-h-48 overflow-y-auto border border-border dark:border-border rounded-lg p-3">
                {(membersData?.members ?? []).map((member: { id: string; firstName: string; lastName: string; department?: string }) => (
                  <label key={member.id} className="flex items-center gap-2 text-sm font-semibold text-muted-foreground dark:text-muted-foreground py-1">
                    <input
                      type="checkbox"
                      checked={assignForm.userIds.includes(member.id)}
                      onChange={(e) => {
                        setAssignForm((prev) => ({
                          ...prev,
                          userIds: e.target.checked
                            ? [...prev.userIds, member.id]
                            : prev.userIds.filter((id) => id !== member.id),
                        }));
                      }}
                    />
                    <span>{member.firstName} {member.lastName}</span>
                    {member.department && (
                      <span className="text-[10px] text-muted-foreground">({member.department})</span>
                    )}
                  </label>
                ))}
              </div>
            )}

            {assignForm.targetType === "team" && (
              <div className="space-y-2">
                <Label>Team</Label>
                <Select
                  value={assignForm.teamId}
                  onValueChange={(value) => setAssignForm((prev) => ({ ...prev, teamId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select team" />
                  </SelectTrigger>
                  <SelectContent>
                    {(teamsData?.teams ?? []).map((team: { id: string; name: string; memberCount?: number }) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name} ({team.memberCount ?? 0} members)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignPolicyOpen(false)}>Cancel</Button>
            <Button
              onClick={handleAssignPolicy}
              disabled={assignPolicyMutation.isPending}
              className="bg-primary hover:bg-primary text-white"
            >
              {assignPolicyMutation.isPending ? "Assigning..." : "Assign policy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingPolicy} onOpenChange={(open) => !open && setEditingPolicy(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit {editingPolicy?.label}</DialogTitle>
            <DialogDescription>
              Update entitlement, carry-over, approval workflow, and policy rules for your organization.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="policy-days">Entitlement (days / yr)</Label>
                <Input
                  id="policy-days"
                  type="number"
                  min={0}
                  value={policyForm.totalDays}
                  onChange={(e) => setPolicyForm((prev) => ({ ...prev, totalDays: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-carryover">Carry-over days</Label>
                <Input
                  id="policy-carryover"
                  type="number"
                  min={0}
                  value={policyForm.carryOverDays}
                  onChange={(e) => setPolicyForm((prev) => ({ ...prev, carryOverDays: Number(e.target.value) }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Approval workflow</Label>
              <Select
                value={policyForm.approvalType}
                onValueChange={(value: LeavePolicyItem["approvalType"]) =>
                  setPolicyForm((prev) => ({ ...prev, approvalType: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="manager">Manager approval</SelectItem>
                  <SelectItem value="auto">Auto-approved</SelectItem>
                  <SelectItem value="hr">HR review</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="policy-description">Description</Label>
              <Textarea
                id="policy-description"
                value={policyForm.description}
                onChange={(e) => setPolicyForm((prev) => ({ ...prev, description: e.target.value }))}
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="policy-rules">Policy rules (one per line)</Label>
              <Textarea
                id="policy-rules"
                value={policyForm.rules}
                onChange={(e) => setPolicyForm((prev) => ({ ...prev, rules: e.target.value }))}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPolicy(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleSavePolicy}
              disabled={updatePolicyMutation.isPending}
              className="bg-primary hover:bg-primary text-white"
            >
              {updatePolicyMutation.isPending ? "Saving..." : "Save policy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={rejectDialog.open}
        onOpenChange={(open) => {
          if (!open) {
            setRejectDialog({ open: false, requestId: "" });
            setRejectReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Leave Request</DialogTitle>
            <DialogDescription>
              {rejectDialog.employeeName
                ? `Provide a reason for rejecting ${rejectDialog.employeeName}'s leave request. The employee will see this message.`
                : "Provide a reason for rejecting this leave request. The employee will see this message."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reject-reason">Cancellation reason</Label>
            <Textarea
              id="reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Insufficient team coverage during this period"
              rows={4}
            />
            <p className="text-[10px] text-muted-foreground">Minimum 5 characters required.</p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectDialog({ open: false, requestId: "" });
                setRejectReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRejectConfirm}
              disabled={actMutation.isPending || rejectReason.trim().length < 5}
              className="bg-rose-500 hover:bg-rose-600 text-white"
            >
              {actMutation.isPending ? "Rejecting..." : "Reject request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
