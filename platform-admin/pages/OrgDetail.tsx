import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Loader2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Pencil,
  ToggleLeft,
  Clock,
  CreditCard,
  Users,
  History,
  Save,
  FileDown,
  Check,
  Building2,
  Mail,
  CalendarDays,
  Layers,
} from "lucide-react";
import { Card } from "@ui/card";
import { Badge } from "@ui/badge";
import { Button } from "@ui/button";
import { Skeleton } from "@ui/skeleton";
import { Textarea } from "@ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@ui/tabs";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@ui/breadcrumb";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { OrgUsageBars } from "@/components/orgs/OrgUsageBars";
import { ChangePlanDialog } from "@/components/orgs/ChangePlanDialog";
import { ChangeStatusDialog } from "@/components/orgs/ChangeStatusDialog";
import { ExtendTrialDialog } from "@/components/orgs/ExtendTrialDialog";
import {
  usePlatformOrgDetail,
  usePlatformOrgMembers,
  usePlatformOrgInvoices,
  usePlatformOrgActivity,
  usePlatformOrgUserActivity,
  useUpdateOrgNotes,
} from "@/hooks/usePlatformOrgDetail";
import {
  formatDate,
  PLAN_LABELS,
  PLAN_STYLES,
  STATUS_LABELS,
  STATUS_STYLES,
} from "@/lib/format";
import {
  activityActionClass,
  formatActivityDetailReadable,
} from "@/lib/activityFormat";
import { cn } from "@/lib/utils";

const tableHeadClass =
  "px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground";

export default function OrgDetail() {
  const { id } = useParams<{ id: string }>();
  const orgId = id ?? "";

  const { data, isLoading, isError, error, refetch, isFetching } =
    usePlatformOrgDetail(orgId);

  // Notes state
  const [notesText, setNotesText] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (data) {
      setNotesText(data.adminNotes || "");
    }
  }, [data]);

  // Dialog states
  const [showPlanDialog, setShowPlanDialog] = useState(false);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [showTrialDialog, setShowTrialDialog] = useState(false);

  // Sub-data hooks
  const { data: membersData, isLoading: membersLoading } =
    usePlatformOrgMembers(orgId);
  const { data: invoicesData, isLoading: invoicesLoading } =
    usePlatformOrgInvoices(orgId);
  const { data: activityData, isLoading: activityLoading } =
    usePlatformOrgActivity(orgId);
  const { data: userActivityData, isLoading: userActivityLoading } =
    usePlatformOrgUserActivity(orgId);

  const updateNotes = useUpdateOrgNotes(orgId);

  const handleSaveNotes = () => {
    updateNotes.mutate(notesText, {
      onSuccess: () => {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
      },
    });
  };

  if (!id) {
    return (
      <>
        <AdminHeader title="Organization" />
        <main className="flex-1 overflow-y-auto p-8">
          <p className="text-muted-foreground">Invalid organization ID.</p>
        </main>
      </>
    );
  }

  return (
    <>
      <AdminHeader title={data?.name ?? "Organization"} />
      <main className="flex-1 space-y-6 overflow-y-auto p-8">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/orgs">Organizations</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>
                {isLoading ? (
                  <Skeleton className="inline-block h-4 w-32" />
                ) : (
                  data?.name ?? "Unknown"
                )}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        {isLoading && (
          <div className="space-y-6">
            <Card className="overflow-hidden border-border/60 p-0">
              <div className="space-y-4 p-6">
                <Skeleton className="h-8 w-56" />
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-6 w-20" />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              </div>
            </Card>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Skeleton className="h-40 w-full" />
                <Skeleton className="h-72 w-full" />
              </div>
              <Skeleton className="h-64 w-full" />
            </div>
          </div>
        )}

        {isError && (
          <Card className="border-border p-8 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="flex size-14 items-center justify-center rounded-lg bg-warning/15">
                <AlertCircle className="size-7 text-warning" />
              </div>
              <p className="text-sm text-muted-foreground">
                {error instanceof Error
                  ? error.message
                  : "Failed to load organization"}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link to="/orgs">
                    <ArrowLeft size={14} className="mr-1" />
                    Back to list
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetch()}
                  disabled={isFetching}
                >
                  <RefreshCw
                    size={14}
                    className={isFetching ? "mr-1 animate-spin" : "mr-1"}
                  />
                  Retry
                </Button>
              </div>
            </div>
          </Card>
        )}

        {data && (
          <div className="space-y-6">
            {/* Identity hero */}
            <Card className="relative overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-0 shadow-sm">
              <div
                className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/10 blur-3xl"
                aria-hidden
              />
              <div className="relative space-y-5 p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 shadow-sm">
                        <Building2 size={20} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                          Organization
                        </p>
                        <h2 className="truncate text-2xl font-bold tracking-tight text-foreground">
                          {data.name}
                        </h2>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={cn(
                          "px-3 py-1 text-sm font-bold",
                          PLAN_STYLES[data.subscription.plan] ??
                            PLAN_STYLES.starter
                        )}
                      >
                        {PLAN_LABELS[data.subscription.plan] ??
                          data.subscription.plan}
                      </Badge>
                      <Badge
                        className={cn(
                          "text-sm font-semibold",
                          STATUS_STYLES[data.subscription.status] ??
                            STATUS_STYLES.active
                        )}
                      >
                        {STATUS_LABELS[data.subscription.status] ??
                          data.subscription.status}
                      </Badge>
                      {data.subscription.trialEndsAt && (
                        <Badge
                          variant="outline"
                          className="border-warning/40 text-warning"
                        >
                          Trial ends{" "}
                          {new Date(
                            data.subscription.trialEndsAt
                          ).toLocaleDateString()}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowPlanDialog(true)}
                      className="gap-1.5 dark:text-foreground"
                    >
                      <Pencil size={14} />
                      Change Plan
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowStatusDialog(true)}
                      className="gap-1.5 dark:text-foreground"
                    >
                      <ToggleLeft size={14} />
                      Change Status
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowTrialDialog(true)}
                      className="gap-1.5 dark:text-foreground"
                    >
                      <Clock size={14} />
                      Extend Trial
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-border/50 bg-background/60 px-4 py-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      <CalendarDays size={12} />
                      Created
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-foreground">
                      {formatDate(data.createdAt)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-background/60 px-4 py-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      <Mail size={12} />
                      Owner
                    </p>
                    <p
                      className="mt-1.5 truncate text-sm font-semibold text-foreground"
                      title={data.ownerEmail ?? undefined}
                    >
                      {data.ownerEmail || "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-background/60 px-4 py-3">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      <Users size={12} />
                      Members
                    </p>
                    <p className="mt-1.5 text-sm font-semibold tabular-nums text-foreground">
                      {data.memberCount}
                    </p>
                  </div>
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                {/* Usage */}
                <Card className="overflow-hidden border-none bg-background">
                  <div className="border-b border-border/40 bg-muted/30 px-6 py-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Capacity
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-foreground">
                      Usage
                    </h3>
                  </div>
                  <div className="py-4">
                    <OrgUsageBars
                      usage={data.usage}
                      subscription={data.subscription}
                    />
                  </div>
                </Card>

                {/* Tabbed detail */}
                <Tabs defaultValue="members" className="w-full">
                  <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-lg border border-border/60 bg-muted/40 p-1">
                    <TabsTrigger
                      value="members"
                      className="gap-2 py-2.5 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:text-primary"
                    >
                      <Users size={15} />
                      Members
                    </TabsTrigger>
                    <TabsTrigger
                      value="invoices"
                      className="gap-2 py-2.5 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:text-primary"
                    >
                      <CreditCard size={15} />
                      Invoices
                    </TabsTrigger>
                    <TabsTrigger
                      value="activity"
                      className="gap-2 py-2.5 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:text-primary"
                    >
                      <History size={15} />
                      Activity Log
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="members" className="mt-4 focus-visible:outline-none">
                    <Card className="overflow-hidden border-border/60 bg-card p-0 shadow-sm">
                      <div className="border-b border-border/40 bg-muted/30 px-5 py-4">
                        <h4 className="font-semibold text-foreground">
                          Organization Members
                        </h4>
                      </div>
                      <div className="p-4">
                        {membersLoading ? (
                          <div className="space-y-2">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                          </div>
                        ) : !membersData?.members ||
                          membersData.members.length === 0 ? (
                          <div className="p-8 text-center text-sm text-muted-foreground">
                            No members found in this organization.
                          </div>
                        ) : (
                          <div className="overflow-hidden rounded-lg border border-border/60">
                            <Table className="w-full table-fixed">
                              <TableHeader>
                                <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
                                  <TableHead className={cn("w-[28%]", tableHeadClass)}>
                                    Name
                                  </TableHead>
                                  <TableHead className={cn("w-[32%]", tableHeadClass)}>
                                    Email
                                  </TableHead>
                                  <TableHead className={cn("w-[18%]", tableHeadClass)}>
                                    Role
                                  </TableHead>
                                  <TableHead className={cn("w-[22%]", tableHeadClass)}>
                                    Joined
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {membersData.members.map((m) => (
                                  <TableRow
                                    key={m.id}
                                    className="border-border/40 hover:bg-muted/20"
                                  >
                                    <TableCell className="w-[28%] whitespace-normal break-words px-4 py-3.5 font-medium text-foreground">
                                      {m.name}
                                    </TableCell>
                                    <TableCell className="w-[32%] whitespace-normal break-all px-4 py-3.5 text-muted-foreground">
                                      {m.email}
                                    </TableCell>
                                    <TableCell className="w-[18%] px-4 py-3.5">
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "capitalize font-semibold",
                                          m.role === "owner" &&
                                            "border-primary/25 bg-primary/10 text-primary",
                                          m.role === "admin" &&
                                            "border-highlight/25 bg-highlight/10 text-highlight",
                                          m.role === "member" &&
                                            "border-border bg-muted text-muted-foreground"
                                        )}
                                      >
                                        {m.role}
                                      </Badge>
                                    </TableCell>
                                    <TableCell className="w-[22%] whitespace-normal px-4 py-3.5 text-sm text-muted-foreground">
                                      {new Date(m.joinedAt).toLocaleDateString()}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    </Card>
                  </TabsContent>

                  <TabsContent value="invoices" className="mt-4 focus-visible:outline-none">
                    <Card className="overflow-hidden border-border/60 bg-card p-0 shadow-sm">
                      <div className="border-b border-border/40 bg-muted/30 px-5 py-4">
                        <h4 className="font-semibold text-foreground">
                          Stripe Invoices
                        </h4>
                      </div>
                      <div className="p-4">
                        {invoicesLoading ? (
                          <div className="space-y-2">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                          </div>
                        ) : !invoicesData?.invoices ||
                          invoicesData.invoices.length === 0 ? (
                          <div className="p-8 text-center text-sm text-muted-foreground">
                            No billing invoices found or Stripe customer is not
                            linked.
                          </div>
                        ) : (
                          <div className="overflow-hidden rounded-lg border border-border/60">
                            <Table className="w-full table-fixed">
                              <TableHeader>
                                <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
                                  <TableHead className={cn("w-[28%]", tableHeadClass)}>
                                    Invoice ID
                                  </TableHead>
                                  <TableHead className={cn("w-[16%]", tableHeadClass)}>
                                    Date
                                  </TableHead>
                                  <TableHead className={cn("w-[18%]", tableHeadClass)}>
                                    Amount
                                  </TableHead>
                                  <TableHead className={cn("w-[18%]", tableHeadClass)}>
                                    Status
                                  </TableHead>
                                  <TableHead className={cn("w-[20%]", tableHeadClass)}>
                                    Action
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {invoicesData.invoices.map((inv) => (
                                  <TableRow
                                    key={inv.id}
                                    className="border-border/40 hover:bg-muted/20"
                                  >
                                    <TableCell
                                      className="w-[28%] whitespace-normal break-all px-4 py-3.5 font-mono text-sm text-foreground"
                                      title={inv.id}
                                    >
                                      {inv.id}
                                    </TableCell>
                                    <TableCell className="w-[16%] whitespace-normal px-4 py-3.5 text-sm text-muted-foreground">
                                      {new Date(
                                        inv.created * 1000
                                      ).toLocaleDateString()}
                                    </TableCell>
                                    <TableCell className="w-[18%] px-4 py-3.5 font-medium tabular-nums text-foreground">
                                      {new Intl.NumberFormat(undefined, {
                                        style: "currency",
                                        currency: inv.currency.toUpperCase(),
                                      }).format(inv.amountCents / 100)}
                                    </TableCell>
                                    <TableCell className="w-[18%] px-4 py-3.5">
                                      <Badge
                                        className={cn(
                                          "text-sm font-semibold capitalize",
                                          inv.status === "paid" &&
                                            "bg-success/15 text-success hover:bg-success/15",
                                          inv.status === "open" &&
                                            "bg-primary/15 text-primary hover:bg-primary/15",
                                          inv.status === "uncollectible" &&
                                            "bg-destructive/15 text-destructive hover:bg-destructive/15"
                                        )}
                                      >
                                        {inv.status}
                                      </Badge>
                                    </TableCell>
                                    <TableCell className="w-[20%] px-4 py-3.5">
                                      {inv.pdfUrl ? (
                                        <Button variant="ghost" size="sm" asChild>
                                          <a
                                            href={inv.pdfUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                          >
                                            <FileDown size={14} className="mr-1" />
                                            PDF
                                          </a>
                                        </Button>
                                      ) : (
                                        "—"
                                      )}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    </Card>
                  </TabsContent>

                  <TabsContent value="activity" className="mt-4 focus-visible:outline-none space-y-4">
                    <Card className="overflow-hidden border-border/60 bg-card p-0 shadow-sm">
                      <div className="border-b border-border/40 bg-muted/30 px-5 py-4">
                        <h4 className="font-semibold text-foreground">
                          User activity
                        </h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          Invites, roles, ownership, logins, and plan changes by org members.
                        </p>
                      </div>
                      <div className="p-4">
                        {userActivityLoading ? (
                          <div className="space-y-2">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                          </div>
                        ) : !userActivityData?.activity ||
                          userActivityData.activity.length === 0 ? (
                          <div className="p-8 text-center text-sm text-muted-foreground">
                            No user activity recorded for this organization yet.
                          </div>
                        ) : (
                          <div className="overflow-hidden rounded-lg border border-border/60">
                            <Table className="w-full table-fixed">
                              <TableHeader>
                                <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
                                  <TableHead className={cn("w-[22%]", tableHeadClass)}>
                                    Actor
                                  </TableHead>
                                  <TableHead className={cn("w-[16%]", tableHeadClass)}>
                                    Action
                                  </TableHead>
                                  <TableHead className={cn("w-[38%]", tableHeadClass)}>
                                    Details
                                  </TableHead>
                                  <TableHead className={cn("w-[24%]", tableHeadClass)}>
                                    Timestamp
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {userActivityData.activity.map((act) => {
                                  const detail = formatActivityDetailReadable(
                                    act.action,
                                    act.details,
                                    act.targetEmail
                                  );
                                  return (
                                    <TableRow
                                      key={act.id}
                                      className="border-border/40 hover:bg-muted/20"
                                    >
                                      <TableCell className="w-[22%] whitespace-normal break-words px-4 py-3.5 text-sm font-medium text-foreground">
                                        <div>{act.actorName || act.actorEmail || "System"}</div>
                                        {act.actorEmail && act.actorName ? (
                                          <div className="text-xs text-muted-foreground break-all">
                                            {act.actorEmail}
                                          </div>
                                        ) : null}
                                      </TableCell>
                                      <TableCell className="w-[16%] px-4 py-3.5">
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            "text-sm font-bold capitalize",
                                            activityActionClass(act.action)
                                          )}
                                        >
                                          {act.action.replace(/_/g, " ")}
                                        </Badge>
                                      </TableCell>
                                      <TableCell
                                        className="w-[38%] whitespace-normal break-words px-4 py-3.5 text-sm text-muted-foreground"
                                        title={detail}
                                      >
                                        {detail}
                                      </TableCell>
                                      <TableCell className="w-[24%] whitespace-normal px-4 py-3.5 text-sm text-muted-foreground">
                                        {new Date(act.createdAt).toLocaleString()}
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    </Card>

                    <Card className="overflow-hidden border-border/60 bg-card p-0 shadow-sm">
                      <div className="border-b border-border/40 bg-muted/30 px-5 py-4">
                        <h4 className="font-semibold text-foreground">
                          Platform overrides
                        </h4>
                        <p className="text-xs text-muted-foreground mt-1">
                          Manual changes made by platform admins.
                        </p>
                      </div>
                      <div className="p-4">
                        {activityLoading ? (
                          <div className="space-y-2">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                          </div>
                        ) : !activityData?.activity ||
                          activityData.activity.length === 0 ? (
                          <div className="p-8 text-center text-sm text-muted-foreground">
                            No platform override records for this organization.
                          </div>
                        ) : (
                          <div className="overflow-hidden rounded-lg border border-border/60">
                            <Table className="w-full table-fixed">
                              <TableHeader>
                                <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
                                  <TableHead className={cn("w-[24%]", tableHeadClass)}>
                                    Administrator
                                  </TableHead>
                                  <TableHead className={cn("w-[16%]", tableHeadClass)}>
                                    Action
                                  </TableHead>
                                  <TableHead className={cn("w-[36%]", tableHeadClass)}>
                                    Details
                                  </TableHead>
                                  <TableHead className={cn("w-[24%]", tableHeadClass)}>
                                    Timestamp
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {activityData.activity.map((act) => (
                                  <TableRow
                                    key={act.id}
                                    className="border-border/40 hover:bg-muted/20"
                                  >
                                    <TableCell className="w-[24%] whitespace-normal break-all px-4 py-3.5 text-sm font-medium text-foreground">
                                      {act.adminEmail}
                                    </TableCell>
                                    <TableCell className="w-[16%] px-4 py-3.5">
                                      <Badge
                                        variant="outline"
                                        className={cn(
                                          "text-sm font-bold capitalize",
                                          activityActionClass(act.action)
                                        )}
                                      >
                                        {act.action.replace(/_/g, " ")}
                                      </Badge>
                                    </TableCell>
                                    <TableCell
                                      className="w-[36%] whitespace-normal break-words px-4 py-3.5 text-sm text-muted-foreground"
                                      title={formatActivityDetailReadable(
                                        act.action,
                                        act.details
                                      )}
                                    >
                                      {formatActivityDetailReadable(
                                        act.action,
                                        act.details
                                      )}
                                    </TableCell>
                                    <TableCell className="w-[24%] whitespace-normal px-4 py-3.5 text-sm text-muted-foreground">
                                      {new Date(act.createdAt).toLocaleString()}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    </Card>
                  </TabsContent>
                </Tabs>
              </div>

              {/* Sidebar */}
              <div className="space-y-6">
                <Card className="flex flex-col gap-4 overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-0 shadow-sm">
                  <div className="border-b border-border/40 bg-muted/30 px-5 py-4">
                    <h3 className="font-semibold text-foreground">
                      Internal Notes
                    </h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Private notes visible only to platform administrators.
                    </p>
                  </div>
                  <div className="flex flex-col gap-4 px-5 pb-5">
                    <Textarea
                      placeholder="Enter notes about this organization..."
                      value={notesText}
                      onChange={(e) => setNotesText(e.target.value)}
                      className="min-h-[140px] resize-none border-border/60 bg-background/60"
                    />
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex min-h-[28px] items-center gap-1.5">
                        {saveSuccess && (
                          <span className="flex animate-in fade-in slide-in-from-left-2 items-center gap-1 text-sm text-success duration-300">
                            <Check size={14} className="stroke-[3]" /> Saved
                          </span>
                        )}
                      </div>
                      <Button
                        size="sm"
                        onClick={handleSaveNotes}
                        disabled={updateNotes.isPending}
                        className="gap-1.5 text-primary-foreground dark:text-foreground"
                      >
                        {updateNotes.isPending ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Save size={14} />
                        )}
                        Save Notes
                      </Button>
                    </div>
                  </div>
                </Card>

                {data.stripeBilling && (
                  <Card className="overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-0 shadow-sm">
                    <div className="border-b border-border/40 bg-muted/30 px-5 py-4">
                      <h3 className="flex items-center gap-2 font-semibold text-foreground">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
                          <CreditCard size={16} />
                        </span>
                        Stripe billing
                      </h3>
                    </div>
                    <dl className="grid grid-cols-1 gap-y-4 p-5 text-sm">
                      <div>
                        <dt className="text-sm text-muted-foreground">Customer</dt>
                        <dd
                          className="mt-1 truncate rounded-lg border border-border/50 bg-muted/40 p-2.5 font-mono text-sm text-foreground"
                          title={data.stripeBilling.customerId ?? ""}
                        >
                          {data.stripeBilling.customerId ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-sm text-muted-foreground">
                          Subscription
                        </dt>
                        <dd
                          className="mt-1 truncate rounded-lg border border-border/50 bg-muted/40 p-2.5 font-mono text-sm text-foreground"
                          title={data.stripeBilling.subscriptionId ?? ""}
                        >
                          {data.stripeBilling.subscriptionId ?? "—"}
                        </dd>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <dt className="text-sm text-muted-foreground">
                            Stripe status
                          </dt>
                          <dd className="mt-1 font-medium capitalize text-foreground">
                            {data.stripeBilling.status}
                            {data.stripeBilling.cancelAtPeriodEnd &&
                              " (canceling)"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-sm text-muted-foreground">
                            Est. monthly
                          </dt>
                          <dd className="mt-1 font-medium tabular-nums text-foreground">
                            {new Intl.NumberFormat(undefined, {
                              style: "currency",
                              currency:
                                data.stripeBilling.currency.toUpperCase(),
                            }).format(
                              data.stripeBilling.monthlyAmountCents / 100
                            )}
                          </dd>
                        </div>
                      </div>
                      <div>
                        <dt className="text-sm text-muted-foreground">
                          Quantity & Billing Interval
                        </dt>
                        <dd className="mt-1 text-sm text-foreground">
                          {data.stripeBilling.quantity} seat
                          {data.stripeBilling.quantity === 1 ? "" : "s"}
                          {data.stripeBilling.interval
                            ? ` · billed ${data.stripeBilling.interval}`
                            : ""}
                        </dd>
                      </div>
                    </dl>
                  </Card>
                )}

                {data.subscription.limits.modules.length > 0 && (
                  <Card className="overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-0 shadow-sm">
                    <div className="border-b border-border/40 bg-muted/30 px-5 py-4">
                      <h3 className="flex items-center gap-2 font-semibold text-foreground">
                        <span className="flex size-8 items-center justify-center rounded-lg bg-success/10 text-success ring-1 ring-success/15">
                          <Layers size={16} />
                        </span>
                        Included Modules
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-2 p-5">
                      {data.subscription.limits.modules.map((mod) => (
                        <span
                          key={mod}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border/50 bg-background/60 px-3 py-1.5 text-sm font-semibold capitalize text-foreground"
                        >
                          <CheckCircle2 size={13} className="text-success" />
                          {mod}
                        </span>
                      ))}
                    </div>
                  </Card>
                )}
              </div>
            </div>
          </div>
        )}

        <ChangePlanDialog
          orgId={orgId}
          orgName={data?.name ?? ""}
          currentPlan={data?.subscription.plan ?? "starter"}
          open={showPlanDialog}
          onOpenChange={setShowPlanDialog}
        />
        <ChangeStatusDialog
          orgId={orgId}
          orgName={data?.name ?? ""}
          currentStatus={data?.subscription.status ?? "active"}
          open={showStatusDialog}
          onOpenChange={setShowStatusDialog}
        />
        <ExtendTrialDialog
          orgId={orgId}
          orgName={data?.name ?? ""}
          currentTrialEnd={data?.subscription.trialEndsAt}
          open={showTrialDialog}
          onOpenChange={setShowTrialDialog}
        />
      </main>
    </>
  );
}
