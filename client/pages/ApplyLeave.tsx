import React, { useState, useEffect, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useLeaveHolidays } from "@/hooks/useLeave";
import { useTeamMembers } from "@/hooks/useTeam";
import { calculateWorkingDays, toDateKey } from "@/lib/leaveWorkingDays";
import { queryKeys } from "@/lib/queryKeys";
import { buildBalanceCards } from "@/components/leave/leaveUtils";
import { format, addDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  User,
  Users,
  CheckSquare2,
  HeartPulse,
  Briefcase,
  Smile,
  Paperclip,
  X as XIcon,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const ALLOWED_DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];
const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export default function ApplyLeave() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { user: localUser } = useAuth();

  // Form State
  const [leaveType, setLeaveType] = useState<string>("annual");
  
  // Format today's date and next week's date as default values
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const nextWeekStr = format(addDays(new Date(), 4), "yyyy-MM-dd");
  
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(nextWeekStr);
  const [halfDay, setHalfDay] = useState(false);
  const [halfDayPeriod, setHalfDayPeriod] = useState<"am" | "pm">("am");
  const [reason, setReason] = useState("");
  const [reportTo, setReportTo] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentUrl, setDocumentUrl] = useState<string>("");
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  // Dynamic calculated days
  const [requestedDays, setRequestedDays] = useState(0);

  const { data: holidaysData } = useLeaveHolidays(localUser?.id, new Date(startDate || Date.now()).getFullYear());
  const holidayKeys = new Set((holidaysData?.holidays ?? []).map((h) => toDateKey(h.date)));

  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start <= end) {
        if (halfDay) {
          setRequestedDays(0.5);
        } else {
          setRequestedDays(calculateWorkingDays(start, end, holidayKeys));
        }
      } else {
        setRequestedDays(0);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, halfDay, holidaysData]);

  const handleDocumentSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      toast({
        variant: "destructive",
        title: "Unsupported file type",
        description: "Please upload a PDF, JPG, or PNG file.",
      });
      e.target.value = "";
      return;
    }
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Supporting documents must be 5MB or smaller.",
      });
      e.target.value = "";
      return;
    }
    setDocumentFile(file);
  };

  const handleRemoveDocument = () => {
    setDocumentFile(null);
    setDocumentUrl("");
  };

  // Queries
  const { data: balance, isLoading: balanceLoading } = useQuery({
    queryKey: ["leave", "balance", localUser?.id],
    queryFn: async () => {
      const res = await authFetch("/api/leave/balance");
      if (!res.ok) throw new Error("Failed to fetch leave balance");
      return res.json();
    }
  });

  const { data: membersData } = useTeamMembers(localUser?.id);

  const { data: policiesData } = useQuery({
    queryKey: [...queryKeys.leave.policies(), localUser?.id],
    queryFn: async () => {
      const res = await authFetch("/api/leave/policies");
      if (!res.ok) throw new Error("Failed to fetch leave policies");
      return res.json();
    },
    enabled: !!localUser?.id,
  });

  const myBalanceCards = useMemo(
    () => (balance ? buildBalanceCards(balance) : []),
    [balance]
  );

  const leaveTypeOptions = useMemo(() => {
    const policies = (policiesData?.policies ?? []) as Array<{
      key: string;
      label: string;
      isActive?: boolean;
      isUnpaid?: boolean;
    }>;
    const policyByKey = new Map(policies.map((p) => [p.key, p]));

    return myBalanceCards.map((card) => {
      const policy = policyByKey.get(card.key);
      return {
        key: card.key,
        label: card.label,
        isUnpaid: !!policy?.isUnpaid || card.key === "unpaid",
      };
    });
  }, [policiesData, myBalanceCards]);

  useEffect(() => {
    if (leaveTypeOptions.length > 0 && !leaveTypeOptions.some((o) => o.key === leaveType)) {
      setLeaveType(leaveTypeOptions[0].key);
    }
  }, [leaveTypeOptions, leaveType]);

  const { data: requestsData } = useQuery({
    queryKey: ["leave", "requests", localUser?.id],
    queryFn: async () => {
      const res = await authFetch(`/api/leave/requests?userId=${localUser?.id}`);
      if (!res.ok) throw new Error("Failed to fetch requests");
      return res.json();
    }
  });

  const { data: conflictData } = useQuery({
    queryKey: ["leave", "conflicts", startDate, endDate],
    queryFn: async () => {
      const res = await authFetch(`/api/leave/conflicts?start=${startDate}&end=${endDate}`);
      if (!res.ok) throw new Error("Failed to fetch conflicts");
      return res.json();
    },
    enabled: !!startDate && !!endDate && requestedDays > 0,
  });

  const { data: approvalPreview } = useQuery({
    queryKey: ["leave", "approval-preview", leaveType, reportTo],
    queryFn: async () => {
      const params = new URLSearchParams({ leaveType });
      if (reportTo) params.set("reportTo", reportTo);
      const res = await authFetch(`/api/leave/approval-preview?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch approval preview");
      return res.json();
    },
    enabled: !!leaveType,
  });

  const needsReportTo = !approvalPreview || approvalPreview.approvalType === "manager";

  // Submit Mutation
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await authFetch("/api/leave/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to submit request");
      }
      return res.json();
    },
    onSuccess: (data: any, variables: any) => {
      const drafted = variables?.asDraft || data?.status === "draft";
      toast({
        title: drafted ? "Draft saved" : "Request Submitted",
        description: drafted
          ? "You can submit it later from My Requests."
          : "Your time-off request has been sent for approval.",
      });
      queryClient.invalidateQueries({ queryKey: ["leave"] });
      navigate(drafted ? "/leave?tab=requests" : "/leave");
    },
    onError: (err: any) => {
      toast({
        variant: "destructive",
        title: "Submission failed",
        description: err.message || "Failed to submit request.",
      });
    }
  });

  const isUnpaidType =
    leaveType === "unpaid" ||
    !!leaveTypeOptions.find((o) => o.key === leaveType)?.isUnpaid;

  const uploadDocumentIfNeeded = async (): Promise<string | undefined> => {
    let supportingDocumentUrl = documentUrl || undefined;
    if (documentFile && !supportingDocumentUrl) {
      setIsUploadingDocument(true);
      try {
        const formData = new FormData();
        formData.append("file", documentFile);
        formData.append("source", "doc");
        const uploadRes = await authFetch("/api/upload", { method: "POST", body: formData });
        if (!uploadRes.ok) {
          const err = await uploadRes.json().catch(() => ({}) as any);
          throw new Error(err.error || "Failed to upload supporting document");
        }
        const uploaded = await uploadRes.json();
        supportingDocumentUrl = uploaded.url;
        setDocumentUrl(uploaded.url);
      } catch (err: any) {
        toast({
          variant: "destructive",
          title: "Document upload failed",
          description: err.message || "Failed to upload supporting document.",
        });
        setIsUploadingDocument(false);
        throw err;
      }
      setIsUploadingDocument(false);
    }
    return supportingDocumentUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason || reason.trim().length < 10) {
      toast({
        variant: "destructive",
        description: "Please write a reason at least 10 characters long.",
      });
      return;
    }

    if (requestedDays <= 0) {
      toast({
        variant: "destructive",
        description: "Please select a valid date range.",
      });
      return;
    }

    if (halfDay && !halfDayPeriod) {
      toast({
        variant: "destructive",
        description: "Select morning (AM) or afternoon (PM) for half-day leave.",
      });
      return;
    }

    if (!isUnpaidType) {
      const currentRemaining = getRemainingDays(leaveType);
      if (requestedDays > currentRemaining) {
        toast({
          variant: "destructive",
          title: "Insufficient Balance",
          description: `You are requesting ${requestedDays} days, but you only have ${currentRemaining} days left.`,
        });
        return;
      }
    }

    if (needsReportTo && !reportTo) {
      toast({
        variant: "destructive",
        description: "Please select who this leave request reports to.",
      });
      return;
    }

    try {
      const supportingDocumentUrl = await uploadDocumentIfNeeded();
      createMutation.mutate({
        leaveType,
        startDate,
        endDate,
        reason,
        reportTo: reportTo || undefined,
        halfDay,
        halfDayPeriod: halfDay ? halfDayPeriod : undefined,
        supportingDocumentUrl,
      });
    } catch {
      /* upload error already toasted */
    }
  };

  const handleSaveDraft = async () => {
    if (!startDate || !endDate) {
      toast({ variant: "destructive", description: "Select start and end dates for the draft." });
      return;
    }
    if (halfDay && !halfDayPeriod) {
      toast({ variant: "destructive", description: "Select AM or PM for half-day drafts." });
      return;
    }
    try {
      setIsSavingDraft(true);
      const supportingDocumentUrl = await uploadDocumentIfNeeded();
      createMutation.mutate({
        leaveType,
        startDate,
        endDate,
        reason: reason.trim() || "(draft)",
        reportTo: reportTo || undefined,
        halfDay,
        halfDayPeriod: halfDay ? halfDayPeriod : undefined,
        supportingDocumentUrl,
        asDraft: true,
      });
    } catch {
      /* upload error already toasted */
    } finally {
      setIsSavingDraft(false);
    }
  };

  const getRemainingDays = (type: string) => {
    if (type === "unpaid") return Number.POSITIVE_INFINITY;
    if (!balance) return 0;
    switch (type) {
      case "annual":
        return balance.annualTotal - balance.annualUsed;
      case "sick":
        return balance.sickTotal - balance.sickUsed;
      case "casual":
        return balance.casualTotal - balance.casualUsed;
      case "parental":
        return balance.parentalTotal - balance.parentalUsed;
      default: {
        const extra = balance.extraEntitlements?.find((item: { policyKey: string }) => item.policyKey === type);
        if (extra) return (extra.totalDays ?? 0) - (extra.usedDays ?? 0);
        return 0;
      }
    }
  };

  const getLeaveTypeIcon = (type: string) => {
    switch (type) {
      case "annual":
        return <Briefcase className="text-primary w-5 h-5" />;
      case "sick":
        return <HeartPulse className="text-rose-500 w-5 h-5" />;
      case "casual":
        return <Smile className="text-amber-500 w-5 h-5" />;
      case "parental":
        return <Users className="text-purple-500 w-5 h-5" />;
      default:
        return <Calendar className="text-muted-foreground w-5 h-5" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border border-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400 font-bold px-2 py-0.5 rounded-full text-[10px]">Approved</Badge>;
      case "rejected":
        return <Badge className="bg-rose-50 text-rose-700 hover:bg-rose-50 border border-rose-100 dark:bg-rose-950/30 dark:text-rose-400 font-bold px-2 py-0.5 rounded-full text-[10px]">Rejected</Badge>;
      case "pending":
        return <Badge className="bg-orange-50 text-orange-700 hover:bg-orange-50 border border-orange-100 dark:bg-orange-950/30 dark:text-orange-400 font-bold px-2 py-0.5 rounded-full text-[10px]">Pending</Badge>;
      default:
        return <Badge className="bg-muted text-foreground hover:bg-muted text-[10px]">{status}</Badge>;
    }
  };

  const getLeaveTypeLabel = (type: string) => {
    return type.charAt(0).toUpperCase() + type.slice(1);
  };


  const colleagues = (Array.isArray(membersData) ? membersData : []).filter(
    (m) => m.id !== localUser?.id
  );
  const myRequests = requestsData?.requests?.slice(0, 3) || [];
  const conflicts = conflictData?.conflicts || [];

  const remainingSelected = getRemainingDays(leaveType);
  const sufficientBalance = isUnpaidType || requestedDays <= remainingSelected;

  return (
    <MainLayout>
      <div className="w-full p-8 space-y-6 bg-muted/50 dark:bg-background/20 min-h-screen">
        
        {/* Header Breadcrumbs */}
        <div className="flex items-center justify-between border-b border-border dark:border-border pb-4">
          <div className="flex flex-col">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground dark:text-muted-foreground mb-1">
              <span>Leave Management</span>
              <span>&gt;</span>
              <span>My Leave</span>
              <span>&gt;</span>
              <span className="text-muted-foreground dark:text-muted-foreground">Apply for Leave</span>
            </div>
            <h1 className="text-2xl font-extrabold text-foreground">Apply for Leave</h1>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">
              Submit a new leave request. Pick who it reports to — they will be notified for approval.
            </p>
          </div>

          <Button
            onClick={() => navigate("/leave")}
            variant="outline"
            className="border-border dark:border-border bg-card font-bold text-sm px-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Input Form */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
              <CardHeader className="p-6 pb-2 border-b border-border dark:border-border">
                <CardTitle className="text-md font-bold text-foreground">Leave Details</CardTitle>
                <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm">
                  Select the type of leave and provide the required information.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                  
                  {/* Leave Type Cards */}
                  <div className="space-y-2">
                    <Label className="text-sm font-bold text-muted-foreground dark:text-muted-foreground">Leave Type *</Label>
                    {leaveTypeOptions.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center">
                        <p className="text-sm font-bold text-foreground">No leave policies assigned</p>
                        <p className="text-xs text-muted-foreground mt-1 font-medium">
                          Ask HR to assign leave policies to you under Leave → Assignments.
                        </p>
                      </div>
                    ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {leaveTypeOptions.map((option) => (
                        <div
                          key={option.key}
                          onClick={() => setLeaveType(option.key)}
                          className={`p-4 rounded-lg border-2 flex flex-col justify-between cursor-pointer transition-all ${
                            leaveType === option.key
                              ? "bg-primary/30 border-primary dark:bg-primary/10"
                              : "bg-white border-border hover:border-border dark:bg-background dark:border-border"
                          }`}
                        >
                          {getLeaveTypeIcon(option.key)}
                          <div className="mt-4">
                            <h4 className="text-sm font-bold text-foreground dark:text-foreground">{option.label}</h4>
                            <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">
                              {option.isUnpaid
                                ? "No balance deduction"
                                : `${getRemainingDays(option.key)} days remaining`}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    )}
                  </div>

                  {/* Date Range Inputs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="startDate" className="text-sm font-bold text-muted-foreground dark:text-muted-foreground">Start Date *</Label>
                      <Input
                        id="startDate"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="bg-card border-border dark:border-border h-10 text-sm font-medium"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="endDate" className="text-sm font-bold text-muted-foreground dark:text-muted-foreground">End Date *</Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="bg-card border-border dark:border-border h-10 text-sm font-medium"
                      />
                    </div>
                  </div>

                  <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-medium">
                    ⓘ Weekends and public holidays are excluded from the count.
                  </p>

                  {/* Calculations Banner */}
                  {requestedDays > 0 && (
                    <div className={`p-4 rounded-lg flex items-center justify-between border ${
                      sufficientBalance 
                        ? "bg-primary/10/20 border-primary/20/50 text-primary dark:text-primary" 
                        : "bg-rose-50/20 border-rose-200/50 text-rose-700 dark:text-rose-400"
                    }`}>
                      <div className="flex items-center gap-3">
                        <span className="text-3xl font-extrabold">{requestedDays}</span>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold">Working days requested</span>
                          <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">
                            {format(new Date(startDate), "MMM d")} – {format(new Date(endDate), "MMM d, yyyy")}
                          </span>
                        </div>
                      </div>
                      <Badge className={`font-bold px-2 py-0.5 rounded-full ${
                        sufficientBalance 
                          ? "bg-emerald-500 text-white" 
                          : "bg-rose-500 text-white"
                      }`}>
                        {sufficientBalance ? "Sufficient balance" : "Insufficient balance"}
                      </Badge>
                    </div>
                  )}

                  {/* Half Day Switch */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-muted dark:bg-background/40 border border-border dark:border-border/80 rounded-lg">
                      <div className="space-y-0.5">
                        <Label htmlFor="halfDay" className="text-sm font-bold text-foreground dark:text-foreground">Half Day</Label>
                        <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-medium">
                          Apply for half a working day — choose morning or afternoon
                        </p>
                      </div>
                      <Switch
                        id="halfDay"
                        checked={halfDay}
                        onCheckedChange={(checked) => {
                          setHalfDay(checked);
                          if (checked) setEndDate(startDate);
                        }}
                      />
                    </div>
                    {halfDay && (
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setHalfDayPeriod("am")}
                          className={`p-3 rounded-lg border-2 text-sm font-bold transition-all ${
                            halfDayPeriod === "am"
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-card text-muted-foreground hover:border-border"
                          }`}
                        >
                          Morning (AM)
                        </button>
                        <button
                          type="button"
                          onClick={() => setHalfDayPeriod("pm")}
                          className={`p-3 rounded-lg border-2 text-sm font-bold transition-all ${
                            halfDayPeriod === "pm"
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-card text-muted-foreground hover:border-border"
                          }`}
                        >
                          Afternoon (PM)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Reason Text Area */}
                  <div className="space-y-2">
                    <Label htmlFor="reason" className="text-sm font-bold text-muted-foreground dark:text-muted-foreground">Reason / Notes *</Label>
                    <Textarea
                      id="reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Please describe the reason for your leave request. This will be visible to your manager and HR team during the approval process."
                      className="bg-card border-border dark:border-border h-28 text-sm leading-relaxed"
                    />
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-1">
                      <span>Minimum 10 characters. Be specific to speed up approval.</span>
                      <span>{reason.trim().length} characters</span>
                    </div>
                  </div>

                  {/* Report to — routes approval notification */}
                  <div className="space-y-2">
                    <Label htmlFor="reportTo" className="text-sm font-bold text-muted-foreground dark:text-muted-foreground">
                      Report to{needsReportTo ? " *" : ""}
                    </Label>
                    <Select value={reportTo} onValueChange={setReportTo}>
                      <SelectTrigger className="bg-card border-border dark:border-border h-10 text-sm">
                        <SelectValue placeholder="Select who should approve this request" />
                      </SelectTrigger>
                      <SelectContent>
                        {colleagues.map((member: any) => (
                          <SelectItem key={member.id} value={member.id} className="text-sm">
                            {member.firstName} {member.lastName}
                            {member.role === "owner" || member.role === "admin"
                              ? ` (${member.role})`
                              : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-medium">
                      {needsReportTo
                        ? "Required — this person gets the leave approval alert."
                        : "Optional for this leave type (auto/HR approval)."}
                    </p>
                  </div>

                  {/* Supporting Document */}
                  <div className="space-y-2">
                    <Label htmlFor="document" className="text-sm font-bold text-muted-foreground dark:text-muted-foreground">Supporting Document</Label>
                    {documentFile ? (
                      <div className="flex items-center justify-between p-3 bg-muted dark:bg-background/40 border border-border dark:border-border/80 rounded-lg">
                        <div className="flex items-center gap-2 min-w-0">
                          <Paperclip className="w-4 h-4 text-primary shrink-0" />
                          <span
                            className="text-sm font-semibold text-foreground dark:text-foreground truncate max-w-[220px] sm:max-w-[320px]"
                            title={documentFile.name}
                          >
                            {documentFile.name}
                          </span>
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            ({(documentFile.size / (1024 * 1024)).toFixed(1)} MB)
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={handleRemoveDocument}
                          className="h-7 w-7 shrink-0"
                        >
                          <XIcon className="w-4 h-4" />
                        </Button>
                      </div>
                    ) : (
                      <Input
                        id="document"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        onChange={handleDocumentSelect}
                        className="bg-card border-border dark:border-border text-sm font-medium cursor-pointer"
                      />
                    )}
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-medium">
                      Optional — attach a medical certificate or other supporting document (PDF, JPG, PNG — max 5MB).
                    </p>
                  </div>

                  {/* Form Action Buttons */}
                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-border dark:border-border">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => navigate("/leave")}
                      className="border-border dark:border-border bg-card font-bold text-sm h-10 px-4 rounded-lg"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSaveDraft}
                      disabled={createMutation.isPending || isUploadingDocument || isSavingDraft}
                      className="border-border bg-card font-bold text-sm h-10 px-4 rounded-lg"
                    >
                      {isSavingDraft ? "Saving..." : "Save as draft"}
                    </Button>
                    <Button
                      type="submit"
                      disabled={
                        createMutation.isPending ||
                        isUploadingDocument ||
                        leaveTypeOptions.length === 0 ||
                        (!isUnpaidType && !sufficientBalance) ||
                        reason.trim().length < 10 ||
                        (needsReportTo && !reportTo)
                      }
                      className="bg-primary hover:bg-primary text-white font-bold text-sm h-10 px-6 rounded-lg shadow-md shadow-primary/10 border-none transition-all"
                    >
                      {isUploadingDocument ? "Uploading document..." : createMutation.isPending ? "Submitting..." : "Submit Request"}
                    </Button>
                  </div>

                </form>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Widgets */}
          <div className="space-y-6">
            
            {/* My Leave Balance Widget */}
            <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
              <CardHeader className="p-6 pb-2 border-b border-border dark:border-border">
                <CardTitle className="text-md font-bold text-foreground">My Leave Balance</CardTitle>
                <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-medium">
                  FY {new Date().getFullYear()} — remaining entitlements
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                {myBalanceCards.length === 0 ? (
                  <p className="text-sm text-muted-foreground font-semibold py-2">
                    No leave policies assigned yet. Ask HR to assign policies under Leave → Assignments.
                  </p>
                ) : (
                  <>
                    <div className="space-y-3.5">
                      {myBalanceCards.map((card) => {
                        const total = card.total || 0;
                        const remaining = card.remaining;
                        const pct = total > 0 ? Math.min(100, (remaining / total) * 100) : 0;
                        const barColor =
                          card.key === "annual" || card.category === "annual"
                            ? "bg-emerald-500"
                            : card.key === "sick" || card.category === "sick"
                              ? "bg-blue-500"
                              : card.key === "casual" || card.category === "casual"
                                ? "bg-orange-500"
                                : "bg-primary";
                        return (
                          <div key={card.key}>
                            <div className="flex justify-between text-sm font-bold text-muted-foreground dark:text-muted-foreground mb-1">
                              <span>{card.label}</span>
                              <span className="text-foreground dark:text-foreground">
                                {card.key === "unpaid"
                                  ? "No balance deduction"
                                  : `${remaining} / ${total} days left`}
                              </span>
                            </div>
                            {card.key !== "unpaid" && (
                              <div className="h-1.5 w-full bg-muted dark:bg-card rounded-lg overflow-hidden">
                                <div
                                  className={`h-full ${barColor} rounded-lg`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* After Request block */}
                    {requestedDays > 0 && leaveTypeOptions.length > 0 && (
                      <div className="mt-6 pt-5 border-t border-border dark:border-border/80 space-y-2 bg-muted/50 dark:bg-background/50 p-4 rounded-lg">
                        <h4 className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-[0.05em] mb-2">After this request</h4>
                        <div className="flex justify-between text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
                          <span className="capitalize">{leaveTypeOptions.find((o) => o.key === leaveType)?.label || leaveType} remaining</span>
                          <span className="font-extrabold text-foreground dark:text-foreground">
                            {isUnpaidType
                              ? "—"
                              : sufficientBalance
                                ? remainingSelected - requestedDays
                                : 0}{" "}
                            days
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
                          <span>Days requested</span>
                          <span className="font-extrabold text-primary dark:text-primary">{requestedDays} days</span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
                          <span>Deducted from</span>
                          <span className="font-extrabold text-foreground dark:text-foreground">
                            {leaveTypeOptions.find((o) => o.key === leaveType)?.label || leaveType}
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Approval Flow stepper */}
            <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
              <CardHeader className="p-6 pb-2 border-b border-border dark:border-border">
                <CardTitle className="text-md font-bold text-foreground">Approval Flow</CardTitle>
                <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm">
                  Your request will follow this approval chain
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                {approvalPreview?.approvalType === "auto" ? (
                  <p className="text-sm text-muted-foreground font-semibold">
                    This leave type is auto-approved. Your balance will be deducted immediately upon submission.
                  </p>
                ) : (
                <div className="relative pl-6 border-l border-border dark:border-border space-y-6">
                  
                  {/* Step 1: Submitter */}
                  <div className="relative">
                    <div className="absolute -left-[31px] w-4.5 h-4.5 rounded-full bg-emerald-500 border-4 border-white dark:border-background flex items-center justify-center" />
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h4 className="text-sm font-bold text-foreground dark:text-foreground">You</h4>
                        <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">Submitted by · {localUser?.firstName} {localUser?.lastName}</p>
                      </div>
                      <Badge className="bg-emerald-500 text-white font-extrabold text-[9px] px-2 py-0.5 rounded-full">Done</Badge>
                    </div>
                  </div>

                  {(approvalPreview?.steps ?? []).map((step: { name: string; role: string; status: string }, index: number) => (
                    <div className="relative" key={`${step.role}-${index}`}>
                      <div className={`absolute -left-[31px] w-4.5 h-4.5 rounded-full border-4 border-white dark:border-background flex items-center justify-center ${
                        index === 0 ? "bg-orange-500" : "bg-muted dark:bg-card"
                      }`} />
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <h4 className="text-sm font-bold text-foreground dark:text-foreground">{step.name}</h4>
                          <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">{step.role}</p>
                        </div>
                        <Badge className={`font-extrabold text-[9px] px-2 py-0.5 rounded-full ${
                          index === 0
                            ? "bg-orange-500 text-white"
                            : "bg-muted dark:bg-card text-muted-foreground dark:text-muted-foreground"
                        }`}>
                          {index === 0 ? "Pending" : "Waiting"}
                        </Badge>
                      </div>
                    </div>
                  ))}

                </div>
                )}
              </CardContent>
            </Card>

            {/* Team Conflicts */}
            <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
              <CardHeader className="p-6 pb-2 border-b border-border dark:border-border">
                <CardTitle className="text-md font-bold text-foreground">Team Conflicts</CardTitle>
                <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm">
                  Teammates on leave during selected date range
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                {conflicts.length > 0 ? (
                  <>
                    <div className="bg-orange-50/40 dark:bg-orange-950/20 border border-orange-200/50 p-3.5 rounded-lg flex items-start gap-3 text-orange-700 dark:text-orange-400">
                      <AlertTriangle className="w-5 h-5 shrink-0" />
                      <div className="text-sm">
                        <p className="font-bold">{conflicts.length} teammates are already on leave this week</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {conflicts.map((conf: any) => (
                        <div key={conf.id} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="w-7 h-7">
                              <AvatarImage src={conf.avatarUrl} />
                              <AvatarFallback className="text-[10px] font-bold">
                                {conf.firstName[0]}{conf.lastName[0]}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-bold text-foreground dark:text-muted-foreground">{conf.firstName} {conf.lastName}</p>
                              <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-semibold">
                                {format(new Date(conf.startDate), "MMM d")} - {format(new Date(conf.endDate), "MMM d")}
                              </p>
                            </div>
                          </div>
                          <Badge className="bg-muted dark:bg-card text-muted-foreground dark:text-muted-foreground text-[9px] capitalize px-2 py-0.5 rounded-full">
                            {conf.leaveType}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-center text-muted-foreground dark:text-muted-foreground text-sm font-semibold py-4">No team conflicts for these dates.</p>
                )}
              </CardContent>
            </Card>

            {/* Recent Requests */}
            <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
              <CardHeader className="p-6 pb-2 border-b border-border dark:border-border">
                <CardTitle className="text-md font-bold text-foreground">Recent Requests</CardTitle>
                <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm">
                  Your last 3 submitted leave applications
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                {myRequests.length === 0 ? (
                  <p className="text-center text-muted-foreground dark:text-muted-foreground text-sm font-semibold py-4">No recent requests.</p>
                ) : (
                  myRequests.map((req: any) => (
                    <div key={req.id} className="flex items-center justify-between text-sm py-1 border-b border-border/50 dark:border-border/30 last:border-none last:pb-0">
                      <div>
                        <div className="flex items-center gap-1.5 font-bold text-foreground dark:text-muted-foreground">
                          <span>{getLeaveTypeLabel(req.leaveType)} Leave</span>
                          <span>·</span>
                          <span className="text-muted-foreground font-semibold">{req.totalDays} {req.totalDays === 1 ? "day" : "days"}</span>
                        </div>
                        <span className="text-[9px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">
                          {format(new Date(req.startDate), "MMM d")} - {format(new Date(req.endDate), "MMM d, yyyy")}
                        </span>
                      </div>
                      {getStatusBadge(req.status)}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

          </div>

        </div>

      </div>
    </MainLayout>
  );
}
