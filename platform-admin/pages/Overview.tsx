import {
  Building2,
  UserPlus,
  CalendarDays,
  HardDrive,
  Loader2,
  RefreshCw,
  AlertCircle,
  CreditCard,
} from "lucide-react";
import { Card } from "@ui/card";
import { Button } from "@ui/button";
import { Skeleton } from "@ui/skeleton";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { StatCard } from "@/components/overview/StatCard";
import { MrrCreditCard } from "@/components/overview/MrrCreditCard";
import { PlanBreakdown } from "@/components/overview/PlanBreakdown";
import { RecentSignupsTable } from "@/components/overview/RecentSignupsTable";
import { SignupsChart } from "@/components/charts/SignupsChart";
import { PlanDistributionChart } from "@/components/charts/PlanDistributionChart";
import { usePlatformOverview } from "@/hooks/usePlatformOverview";
import { formatBytes } from "@/lib/format";

export default function Overview() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    usePlatformOverview();

  return (
    <>
      <AdminHeader title="Overview" />
      <main className="flex-1 overflow-y-auto p-8 space-y-8">
        {isLoading && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} className="p-6">
                  <Skeleton className="h-4 w-20 mb-3" />
                  <Skeleton className="h-8 w-28" />
                </Card>
              ))}
            </div>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        )}

        {isError && (
          <Card className="p-8 text-center border-border">
            <div className="flex flex-col items-center gap-4">
              <div className="w-14 h-14 rounded-lg bg-amber-100 dark:bg-amber-950 flex items-center justify-center">
                <AlertCircle className="w-7 h-7 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground mb-1">
                  Backend not ready
                </h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  {error instanceof Error
                    ? error.message
                    : "Unable to reach the platform API. Make sure the backend is running on port 8000."}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw
                  size={16}
                  className={isFetching ? "animate-spin mr-2" : "mr-2"}
                />
                Retry
              </Button>
            </div>
          </Card>
        )}

        {data && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-7">
              <div className="grid grid-cols-1 gap-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-3 lg:row-span-2 lg:grid-rows-subgrid">
                <StatCard
                  label="Total Organizations"
                  value={data.totalOrgs.toLocaleString()}
                  icon={<Building2 size={20} />}
                />
                <StatCard
                  label="Signups (7 days)"
                  value={data.signupsLast7Days.toLocaleString()}
                  icon={<UserPlus size={20} />}
                />
                <StatCard
                  label="Signups (30 days)"
                  value={data.signupsLast30Days.toLocaleString()}
                  icon={<CalendarDays size={20} />}
                />
                <StatCard
                  label="Total Storage Used"
                  value={formatBytes(data.totalStorageUsedBytes)}
                  icon={<HardDrive size={20} />}
                />
              </div>

              <div className="h-full min-h-0 sm:col-span-2 lg:col-span-2 lg:col-start-4 lg:row-span-2 lg:row-start-1">
                <PlanDistributionChart data={data.planCounts} />
              </div>

              {data.billing ? (
                <div className="h-full min-h-0 sm:col-span-2 lg:col-span-2 lg:col-start-6 lg:row-start-1">
                  <MrrCreditCard
                    className="h-full"
                    value={
                      data.billing.stripeConnected
                        ? new Intl.NumberFormat(undefined, {
                            style: "currency",
                            currency: data.billing.mrrCurrency.toUpperCase(),
                          }).format(data.billing.mrrCents / 100)
                        : "—"
                    }
                  />
                </div>
              ) : null}

              {data.billing ? (
                <div className="grid h-full min-h-0 grid-cols-1 gap-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-2 lg:col-start-6 lg:row-start-2">
                  <StatCard
                    label="Active Stripe Subs"
                    value={data.billing.activeStripeSubscriptions.toLocaleString()}
                    icon={<CreditCard size={20} />}
                  />
                  <StatCard
                    label="Orgs with Stripe Subs"
                    value={data.billing.orgsWithStripeSubscription.toLocaleString()}
                    icon={<Building2 size={20} />}
                  />
                </div>
              ) : null}
            </div>

            {data.billing && data.billing.cancelingStripeSubscriptions > 0 && (
              <p className="text-sm text-muted-foreground">
                {data.billing.cancelingStripeSubscriptions} subscription(s) scheduled to cancel
                (excluded from MRR).
              </p>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-7 gap-4">
            <div className="lg:col-span-5">
              {/* Plan Breakdown */}
            {/* <div>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                Plans Breakdown
              </h2>
              <PlanBreakdown planCounts={data.planCounts} />
            </div> */}

            {/* Recent Signups */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Recent Signups
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="text-muted-foreground"
                >
                  <RefreshCw
                    size={14}
                    className={isFetching ? "animate-spin mr-1" : "mr-1"}
                  />
                  Refresh
                </Button>
              </div>
              <RecentSignupsTable orgs={data.recentOrgs} />
            </div>
            </div>
              <div className="lg:col-span-2">
                <SignupsChart data={data.signupsByDay} />
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
