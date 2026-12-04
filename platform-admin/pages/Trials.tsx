import { useState } from "react";
import { format } from "date-fns";
import { Clock, RefreshCw, AlertTriangle, ShieldCheck, Users } from "lucide-react";
import { Card } from "@ui/card";
import { Button } from "@ui/button";
import { Skeleton } from "@ui/skeleton";
import { Badge } from "@ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { StatCard } from "@/components/overview/StatCard";
import { useTrials } from "@/hooks/useTrials";
import { TrialsExpiringChart } from "@/components/charts/TrialsExpiringChart";
import { cn } from "@/lib/utils";

const FILTER_OPTIONS = [
  {
    id: "all" as const,
    label: "All active trials",
    icon: Users,
  },
  {
    id: "expiring" as const,
    label: "Expiring soon (< 7 days)",
    icon: Clock,
  },
  {
    id: "grace" as const,
    label: "Grace period",
    icon: AlertTriangle,
  },
] as const;

export default function Trials() {
  const [filter, setFilter] = useState<"all" | "expiring" | "grace">("all");
  const { data, isLoading, refetch, isFetching } = useTrials(filter);

  const summary = data?.summary;
  const urgentCount = summary?.expiringWithin7Days ?? data?.expiringByWeek[0]?.count ?? 0;

  return (
    <>
      <AdminHeader title="Trials & Lifecycle" />
      <main className="flex-1 overflow-y-auto p-8 space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">Trials Management</h2>
          <Button variant="outline" size="sm" className="text-primary-foreground dark:text-foreground" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={16} className={isFetching ? "animate-spin mr-2" : "mr-2"} />
            Refresh
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : data ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Active trials"
                value={summary?.activeTrials ?? data.orgs.length}
                icon={<Users size={20} />}
              />
              <StatCard
                label="Expiring ≤ 7 days"
                value={urgentCount}
                icon={<Clock size={20} />}
                className={urgentCount > 0 ? "border-amber-200 dark:border-amber-900" : undefined}
              />
              <StatCard
                label="Expiring 8–14 days"
                value={summary?.expiring8to14Days ?? data.expiringByWeek[1]?.count ?? 0}
                icon={<ShieldCheck size={20} />}
              />
              <StatCard
                label="Grace period"
                value={summary?.gracePeriod ?? 0}
                icon={<AlertTriangle size={20} />}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3">
                <div className="mb-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                    Trial list
                  </p>
                  <div
                    role="tablist"
                    aria-label="Filter trials"
                    className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-border/60 bg-muted/40 p-1 shadow-sm"
                  >
                    {FILTER_OPTIONS.map((option) => {
                      const isActive = filter === option.id;
                      const Icon = option.icon;
                      const showUrgentBadge =
                        option.id === "expiring" && urgentCount > 0;

                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setFilter(option.id)}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-all",
                            isActive
                            ? option.id === "expiring"
                              ? "bg-warning/15 text-warning ring-warning/20"
                              : option.id === "grace"
                                ? "bg-destructive/10 text-destructive ring-destructive/20"
                                : "bg-primary/10 text-primary ring-primary/15"
                            : null
                          )}
                        >
                          <span
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center rounded-md ring-1",
                              isActive
                                ? option.id === "expiring"
                                  ? "bg-warning/15 text-warning ring-warning/20"
                                  : option.id === "grace"
                                    ? "bg-destructive/10 text-destructive ring-destructive/20"
                                    : "bg-primary/10 text-primary ring-primary/15"
                                : null
                            )}
                          >
                            <Icon size={13} />
                          </span>
                          <span className="whitespace-nowrap">{option.label}</span>
                          {showUrgentBadge && (
                            <Badge
                              className={cn(
                                "ml-0.5 border-0 px-1.5 py-0 text-[10px] font-bold tabular-nums",
                                isActive
                                  ? "bg-warning text-warning-foreground hover:bg-warning"
                                  : "bg-warning/15 text-warning hover:bg-warning/15"
                              )}
                            >
                              {urgentCount}
                            </Badge>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {urgentCount > 0 && filter !== "expiring" && (
                  <p className="text-sm text-amber-700 dark:text-amber-400 mb-3">
                    {urgentCount} trial{urgentCount === 1 ? "" : "s"} need attention within 7 days — use
                    &quot;Expiring soon&quot; to review.
                  </p>
                )}

                <Card className="overflow-hidden border-border/60 bg-card/40 shadow-sm">
                  <Table className="table-fixed w-full">
                    <TableHeader>
                      <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-[34%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Organization
                        </TableHead>
                        <TableHead className="w-[16%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Status
                        </TableHead>
                        <TableHead className="w-[22%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Trial ends at
                        </TableHead>
                        <TableHead className="w-[28%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Time left
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!data.orgs || data.orgs.length === 0 ? (
                        <TableRow className="border-border/40">
                          <TableCell
                            colSpan={4}
                            className="h-32 text-center text-muted-foreground"
                          >
                            No organizations found for this filter
                          </TableCell>
                        </TableRow>
                      ) : (
                        data.orgs.map((org) => {
                          const endsAt = org.trialEndsAt ? new Date(org.trialEndsAt) : null;
                          const daysLeft = endsAt
                            ? Math.ceil((endsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                            : 0;

                          return (
                            <TableRow
                              key={org.id}
                              className="border-border/40 transition-colors hover:bg-muted/30"
                            >
                              <TableCell className="w-[34%] align-top px-4 py-3.5">
                                <span className="break-words font-medium leading-snug text-foreground">
                                  {org.name}
                                </span>
                              </TableCell>
                              <TableCell className="w-[16%] align-top px-4 py-3.5">
                                <Badge
                                  variant="outline"
                                  className="max-w-full whitespace-normal break-words border-primary/25 bg-primary/10 text-primary"
                                >
                                  {org.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="w-[22%] align-top px-4 py-3.5">
                                <span className="break-words text-sm leading-snug text-muted-foreground">
                                  {endsAt ? format(endsAt, "MMM d, yyyy") : "N/A"}
                                </span>
                              </TableCell>
                              <TableCell className="w-[28%] align-top px-4 py-3.5">
                                {daysLeft < 0 ? (
                                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-destructive">
                                    <AlertTriangle size={14} className="shrink-0" />
                                    <span className="break-words">
                                      Expired {Math.abs(daysLeft)} days ago
                                    </span>
                                  </span>
                                ) : daysLeft <= 7 ? (
                                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-warning">
                                    <Clock size={14} className="shrink-0" />
                                    <span className="break-words">{daysLeft} days left</span>
                                  </span>
                                ) : (
                                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-success">
                                    <ShieldCheck size={14} className="shrink-0" />
                                    <span className="break-words">{daysLeft} days left</span>
                                  </span>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </Card>
              </div>
              <div className="lg:col-span-2">
                <TrialsExpiringChart data={data.expiringByWeek} />
              </div>
            </div>
          </>
        ) : null}
      </main>
    </>
  );
}
