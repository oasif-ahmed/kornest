import {
  CreditCard,
  AlertCircle,
  Activity,
  RefreshCw,
  FileText
} from "lucide-react";
import { Card } from "@ui/card";
import { Button } from "@ui/button";
import { Skeleton } from "@ui/skeleton";
import { Badge } from "@ui/badge";
import { format } from "date-fns";
import { AdminHeader } from "@/components/layout/AdminHeader";
import { StatCard } from "@/components/overview/StatCard";
import { MrrCreditCard } from "@/components/overview/MrrCreditCard";
import { useBillingOverview } from "@/hooks/useBillingOverview";
import { useBillingInvoices } from "@/hooks/useBillingInvoices";
import { MrrTrendChart } from "@/components/charts/MrrTrendChart";
import { RevenueByPlanChart } from "@/components/charts/RevenueByPlanChart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ui/table";

export default function Billing() {
  const { data: overview, isLoading: overviewLoading, refetch: refetchOverview, isFetching: overviewFetching } = useBillingOverview();
  const { data: invoicesData, isLoading: invoicesLoading, refetch: refetchInvoices, isFetching: invoicesFetching } = useBillingInvoices();

  const isLoading = overviewLoading || invoicesLoading;
  const isFetching = overviewFetching || invoicesFetching;

  const handleRefresh = () => {
    refetchOverview();
    refetchInvoices();
  };

  return (
    <>
      <AdminHeader title="Billing Hub" />
      <main className="flex-1 overflow-y-auto p-8 space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">Billing & Revenue</h2>
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isFetching}>
            <RefreshCw size={16} className={isFetching ? "animate-spin mr-2" : "mr-2"} />
            Refresh
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
              <div className="grid grid-cols-1 gap-4 lg:col-span-3">
                <Skeleton className="h-[168px] w-full rounded-xl" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i} className="p-6">
                      <Skeleton className="mb-3 h-4 w-20" />
                      <Skeleton className="h-8 w-28" />
                    </Card>
                  ))}
                </div>
              </div>
              <Skeleton className="h-full min-h-[320px] w-full lg:col-span-4" />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
              <Skeleton className="h-64 w-full lg:col-span-5" />
              <Skeleton className="h-64 w-full lg:col-span-2" />
            </div>
          </div>
        ) : overview ? (
          <>
            {/* Metrics + revenue trend */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
              <div className="h-full min-h-0 lg:col-span-3 lg:row-start-1">
                <MrrCreditCard
                  className="h-full"
                  value={new Intl.NumberFormat(undefined, {
                    style: "currency",
                    currency: "USD",
                  }).format((overview.mrrCents || 0) / 100)}
                />
              </div>

              <div className="h-full min-h-0 lg:col-span-4 lg:col-start-4 lg:row-span-2 lg:row-start-1">
                <MrrTrendChart data={overview.invoicesByMonth} />
              </div>

              <div className="grid h-full min-h-0 grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-3 lg:row-start-2">
                <StatCard
                  label="Active Subs"
                  value={overview.activeSubscriptions?.toLocaleString() || "0"}
                  icon={<Activity size={20} />}
                />
                <StatCard
                  label="Canceling Subs"
                  value={overview.cancelingSubscriptions?.toLocaleString() || "0"}
                  icon={<CreditCard size={20} />}
                />
                <StatCard
                  label="Failed Payments"
                  value={overview.failedPayments?.toLocaleString() || "0"}
                  icon={<AlertCircle size={20} className="text-red-500" />}
                />
              </div>
            </div>

            {/* Invoices + revenue by plan */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
              <div className="min-w-0 lg:col-span-4">
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  All Stripe Invoices
                </h2>
                <Card className="overflow-hidden border-border/60 bg-card/40 shadow-sm">
                  <Table className="table-fixed w-full">
                    <TableHeader>
                      <TableRow className="border-border/50 bg-muted/40 hover:bg-muted/40">
                        <TableHead className="w-[16%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Date
                        </TableHead>
                        <TableHead className="w-[30%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Organization
                        </TableHead>
                        <TableHead className="w-[16%] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Status
                        </TableHead>
                        <TableHead className="w-[18%] px-4 py-3 text-right text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Amount
                        </TableHead>
                        <TableHead className="w-[20%] px-4 py-3 text-right text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!invoicesData?.invoices || invoicesData.invoices.length === 0 ? (
                        <TableRow className="border-border/40">
                          <TableCell
                            colSpan={5}
                            className="h-32 text-center text-muted-foreground"
                          >
                            No invoices found
                          </TableCell>
                        </TableRow>
                      ) : (
                        invoicesData.invoices.map((inv) => (
                          <TableRow
                            key={inv.id}
                            className="border-border/40 transition-colors hover:bg-muted/30"
                          >
                            <TableCell className="w-[16%] align-top px-4 py-3.5">
                              <span className="break-words font-medium leading-snug text-foreground">
                                {format(new Date(inv.created * 1000), "MMM d, yyyy")}
                              </span>
                            </TableCell>
                            <TableCell className="w-[40%] align-top px-4 py-3.5">
                              <div className="break-words font-medium leading-snug text-foreground">
                                {inv.orgName}
                              </div>
                              <div className="mt-0.5 break-all text-[10px] leading-snug text-muted-foreground">
                                {inv.customerEmail}
                              </div>
                            </TableCell>
                            <TableCell className="w-[16%] align-top px-4 py-3.5">
                              <Badge
                                variant="outline"
                                className={
                                  inv.status === "paid"
                                    ? "max-w-full whitespace-normal break-words border-success/25 bg-success/10 text-success"
                                    : inv.status === "open" || inv.status === "past_due"
                                      ? "max-w-full whitespace-normal break-words border-warning/25 bg-warning/10 text-warning"
                                      : "max-w-full whitespace-normal break-words border-destructive/25 bg-destructive/10 text-destructive"
                                }
                              >
                                {inv.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="w-[18%] align-top px-4 py-3.5 text-right">
                              <span className="break-words font-bold tabular-nums leading-snug text-primary">
                                {new Intl.NumberFormat(undefined, {
                                  style: "currency",
                                  currency: inv.currency,
                                }).format(inv.amountCents / 100)}
                              </span>
                            </TableCell>
                            <TableCell className="w-[10%] align-top px-4 py-3.5 text-right">
                              {inv.pdfUrl ? (
                                <Button
                                  variant="outline"
                                  size="icon"
                                  asChild
                                  className="size-8 text-muted-foreground"
                                >
                                  <a
                                    href={inv.pdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Open invoice PDF"
                                  >
                                    <FileText size={16} />
                                  </a>
                                </Button>
                              ) : null}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </Card>
              </div>

              <div className="min-w-0 lg:col-span-3">
                <RevenueByPlanChart data={overview.revenueByPlan} />
              </div>
            </div>
          </>
        ) : null}
      </main>
    </>
  );
}
