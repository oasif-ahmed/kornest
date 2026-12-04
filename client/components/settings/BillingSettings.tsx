import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  CreditCard,
  HardDrive,
  Users,
  Video,
  Sparkles,
  Loader2,
  RefreshCw,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  ExternalLink,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useBillingPlan } from "@/hooks/useBilling";
import { useCreateCheckout } from "@/hooks/useCheckout";
import { useBillingPortal } from "@/hooks/useBillingPortal";
import { useBillingInvoices } from "@/hooks/useBillingInvoices";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { authFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

function BillingPanel({
  children,
  className,
  accent = "default",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  accent?: "default" | "primary";
  id?: string;
}) {
  return (
    <div
      id={id}
      className={cn(
        "ui-panel ui-panel-padding",
        accent === "primary" && "border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent",
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r",
          accent === "primary"
            ? "from-primary/60 via-violet-500/25 to-transparent"
            : "from-primary/40 via-violet-500/20 to-transparent"
        )}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  team: "Team",
  business: "Business",
  enterprise: "Enterprise",
};

const PLAN_STYLES: Record<string, string> = {
  starter: "border border-border/40 bg-muted text-muted-foreground",
  team: "border border-primary/20 bg-primary/10 text-primary",
  business: "border border-violet-500/20 bg-violet-500/10 text-violet-600",
  enterprise: "border border-violet-500/20 bg-violet-500/10 text-violet-600",
};

const INVOICE_STATUS_STYLES: Record<string, string> = {
  paid: "border border-emerald-500/20 bg-emerald-500/10 text-emerald-600",
  open: "border border-amber-500/20 bg-amber-500/10 text-amber-600",
  draft: "border border-border/40 bg-muted text-muted-foreground",
  void: "border border-border/40 bg-muted text-muted-foreground",
  uncollectible: "border border-rose-500/20 bg-rose-500/10 text-rose-600",
};

function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100);
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function UsageBar({
  label,
  icon,
  used,
  limit,
  percent,
  unit = "",
}: {
  label: string;
  icon: React.ReactNode;
  used: number;
  limit: number;
  percent: number;
  unit?: string;
}) {
  const isHigh = percent >= 90;
  const isMid = percent >= 70 && percent < 90;

  return (
    <div className="space-y-2.5 rounded-lg border border-border/40 bg-muted/20 p-4">
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 font-semibold text-foreground">
          {icon}
          {label}
        </span>
        <span className="text-muted-foreground tabular-nums">
          {used}
          {unit ? ` ${unit}` : ""} / {limit}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-lg bg-muted">
        <div
          className={cn(
            "h-full rounded-lg transition-all duration-500",
            isHigh ? "bg-rose-500" : isMid ? "bg-amber-500" : "bg-primary"
          )}
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        {percent > 0 && percent < 1 ? percent.toFixed(2) : percent.toFixed(percent % 1 === 0 ? 0 : 1)}% used
      </p>
    </div>
  );
}

export function BillingSettings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, isLoading, isError, error, refetch, isFetching } = useBillingPlan();
  const canManageBilling = user?.role === "owner" || user?.role === "admin";
  const checkout = useCreateCheckout();
  const portal = useBillingPortal();
  const invoicesQuery = useBillingInvoices(canManageBilling);
  const [billingInterval, setBillingInterval] = useState<"monthly" | "annual">("annual");

  useEffect(() => {
    const checkoutResult = searchParams.get("checkout");
    if (!checkoutResult) return;

    let cancelled = false;

    const finish = (next: URLSearchParams) => {
      next.delete("checkout");
      next.delete("session_id");
      setSearchParams(next, { replace: true });
    };

    const run = async () => {
      const next = new URLSearchParams(searchParams);

      if (checkoutResult === "success") {
        const sessionId = searchParams.get("session_id");
        if (sessionId) {
          try {
            const res = await authFetch("/api/billing/checkout/confirm", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sessionId }),
            });
            const data = await res.json().catch(() => ({}));
            if (!cancelled) {
              if (res.ok && data.applied) {
                toast({
                  title: "Subscription active",
                  description: `You're now on the ${data.plan ?? "paid"} plan.`,
                });
              } else {
                toast({
                  title: "Payment received",
                  description:
                    data.error || "Plan sync pending — click Refresh or wait a moment.",
                  variant: "destructive",
                });
              }
            }
          } catch {
            if (!cancelled) {
              toast({
                title: "Payment received",
                description: "Click Refresh to update your plan.",
              });
            }
          }
        } else {
          toast({
            title: "Checkout complete",
            description: "Click Refresh if your plan hasn't updated yet.",
          });
        }
        await refetch();
      } else if (checkoutResult === "canceled") {
        toast({
          title: "Checkout canceled",
          description: "No changes were made to your subscription.",
        });
      }

      if (!cancelled) finish(next);
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, toast, refetch]);

  useEffect(() => {
    if (searchParams.get("portal") !== "return") return;
    refetch();
    toast({
      title: "Billing updated",
      description: "Your subscription details have been refreshed.",
    });
    const next = new URLSearchParams(searchParams);
    next.delete("portal");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, toast, refetch]);

  const startCheckout = (plan: "team" | "business") => {
    checkout.mutate(
      { plan, interval: billingInterval },
      {
        onError: (err) => {
          toast({
            title: "Checkout failed",
            description: err instanceof Error ? err.message : "Please try again",
            variant: "destructive",
          });
        },
      }
    );
  };

  const openPortal = () => {
    portal.mutate(undefined, {
      onError: (err) => {
        toast({
          title: "Could not open billing portal",
          description: err instanceof Error ? err.message : "Please try again",
          variant: "destructive",
        });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-border/40 bg-card/60 py-24 text-muted-foreground backdrop-blur-md">
        <Loader2 className="mr-2 size-6 animate-spin text-primary" />
        Loading plan & usage…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <BillingPanel className="text-center">
        <p className="mb-4 text-muted-foreground">
          {error instanceof Error ? error.message : "Failed to load billing information"}
        </p>
        <Button variant="outline" className="border-border/60" onClick={() => refetch()}>
          <RefreshCw size={16} className="mr-2" />
          Retry
        </Button>
      </BillingPanel>
    );
  }

  const plan = data.subscription.plan;
  const planLabel = PLAN_LABELS[plan] ?? plan;
  const storagePercent =
    data.usage.storageLimitBytes > 0
      ? Math.min(100, (data.usage.storageUsedBytes / data.usage.storageLimitBytes) * 100)
      : 0;
  const videoPercent =
    data.usage.videoMinutesLimit > 0
      ? Math.min(100, Math.round((data.usage.videoMinutesUsed / data.usage.videoMinutesLimit) * 100))
      : 0;
  const seatPercent =
    data.subscription.seatLimit > 0
      ? Math.min(100, Math.round((data.usage.seatCount / data.subscription.seatLimit) * 100))
      : 0;
  const hasStripeSubscription = data.subscription.hasStripeSubscription === true;
  const hasScheduledCancellation = data.subscription.hasScheduledCancellation === true;
  const cancelDate =
    data.subscription.cancelAt || data.subscription.currentPeriodEnd;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full space-y-6"
    >
      <BillingPanel>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-lg bg-gradient-to-br from-primary/15 to-violet-500/10 text-primary">
                <CreditCard size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Current plan</h3>
                <p className="text-sm text-muted-foreground">{data.organizationName}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Badge className={cn("px-3 py-1 text-sm font-bold", PLAN_STYLES[plan] ?? PLAN_STYLES.starter)}>
                {planLabel}
              </Badge>
              <Badge variant="outline" className="capitalize">
                {data.subscription.status}
              </Badge>
              {data.subscription.trialEndsAt && (
                <Badge variant="outline" className="border-amber-300 text-amber-600">
                  Trial ends {new Date(data.subscription.trialEndsAt).toLocaleDateString()}
                </Badge>
              )}
              {hasScheduledCancellation && cancelDate && plan !== "starter" && (
                <Badge variant="outline" className="border-amber-400 bg-amber-50 text-amber-700">
                  Cancels {new Date(cancelDate).toLocaleDateString()}
                </Badge>
              )}
              {!hasScheduledCancellation &&
                data.subscription.currentPeriodEnd &&
                plan !== "starter" && (
                <Badge variant="outline">
                  Renews {new Date(data.subscription.currentPeriodEnd).toLocaleDateString()}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" size="sm" className="border-border/60" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw size={14} className={cn("mr-1", isFetching && "animate-spin")} />
              Refresh
            </Button>
            {canManageBilling && plan !== "enterprise" && (
              <Button
                size="sm"
                variant="outline"
                className="border-border/60"
                onClick={() =>
                  document.getElementById("billing-upgrade")?.scrollIntoView({ behavior: "smooth" })
                }
              >
                Upgrade
                <ArrowUpRight size={14} className="ml-1" />
              </Button>
            )}
          </div>
        </div>
      </BillingPanel>

      <BillingPanel>
        <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-foreground">
          <HardDrive size={18} className="text-primary" />
          Usage this period
        </h3>
        <div className="space-y-4">
          <UsageBar
            label="Storage"
            icon={<HardDrive size={16} className="text-primary" />}
            used={formatBytes(data.usage.storageUsedBytes)}
            limit={formatBytes(data.usage.storageLimitBytes)}
            percent={storagePercent}
          />
          <UsageBar
            label="Team seats"
            icon={<Users size={16} className="text-primary" />}
            used={data.usage.seatCount}
            limit={data.subscription.seatLimit}
            percent={seatPercent}
          />
          {data.usage.videoMinutesLimit > 0 ? (
            <UsageBar
              label="Video minutes"
              icon={<Video size={16} className="text-primary" />}
              used={data.usage.videoMinutesUsed}
              limit={data.usage.videoMinutesLimit}
              percent={videoPercent}
              unit="min"
            />
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-border/40 bg-muted/20 p-4">
              <div className="flex size-10 items-center justify-center rounded-lg bg-muted/60">
                <Video size={18} className="text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Video not included</p>
                <p className="text-sm text-muted-foreground">Upgrade to Team or Business for Agora rooms.</p>
              </div>
            </div>
          )}
        </div>
        {storagePercent >= 90 && (
          <p className="mt-4 text-sm text-rose-600 dark:text-rose-400">
            Storage almost full. Upgrade your plan or remove attachments to continue uploading.
          </p>
        )}
      </BillingPanel>

      <BillingPanel>
        <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-foreground">
          <Sparkles size={18} className="text-primary" />
          Included modules
        </h3>
        <div className="flex flex-wrap gap-2">
          {data.subscription.limits.modules.map((mod) => (
            <span
              key={mod}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-muted/30 px-3 py-1.5 text-sm font-medium capitalize text-muted-foreground"
            >
              <CheckCircle2 size={14} className="text-emerald-500" />
              {mod}
            </span>
          ))}
        </div>
        {plan === "starter" && canManageBilling && (
          <p className="mt-4 text-sm text-muted-foreground">
            Upgrade to unlock chat, docs, rooms, leave management, and more.
          </p>
        )}
      </BillingPanel>

      {canManageBilling && hasStripeSubscription && (
        <BillingPanel>
          <h3 className="mb-2 text-base font-bold text-foreground">Subscription</h3>
          {hasScheduledCancellation && cancelDate && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400">
              Your subscription is scheduled to cancel on{" "}
              {new Date(cancelDate).toLocaleDateString()}. You keep Team access until then.
              Open the billing portal to undo cancellation if needed.
            </p>
          )}
          <p className="mb-4 text-sm text-muted-foreground">
            Per-seat billing — you are charged for {data.usage.seatCount} team member
            {data.usage.seatCount === 1 ? "" : "s"}. Adding or removing members updates your
            Stripe invoice automatically.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={openPortal} disabled={portal.isPending}>
              {portal.isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Manage payment & invoices
            </Button>
            <Button variant="outline" className="border-border/60" asChild>
              <Link to="/pricing">Compare plans</Link>
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Update card, download invoices, or cancel your subscription in the Stripe customer portal.
          </p>
        </BillingPanel>
      )}

      {canManageBilling && (
        <BillingPanel>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
              <FileText size={18} className="text-primary" />
              Invoice history
            </h3>
            <Button
              variant="outline"
              size="sm"
              className="border-border/60"
              onClick={() => invoicesQuery.refetch()}
              disabled={invoicesQuery.isFetching}
            >
              <RefreshCw
                size={14}
                className={cn("mr-1", invoicesQuery.isFetching && "animate-spin")}
              />
              Refresh
            </Button>
          </div>

          {invoicesQuery.isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="mr-2 size-5 animate-spin text-primary" />
              Loading invoices…
            </div>
          ) : invoicesQuery.isError ? (
            <p className="text-sm text-rose-600 dark:text-rose-400">
              {invoicesQuery.error instanceof Error
                ? invoicesQuery.error.message
                : "Failed to load invoices"}
            </p>
          ) : !invoicesQuery.data?.stripeConnected ? (
            <p className="text-sm text-muted-foreground">
              Stripe billing is not configured on this server.
            </p>
          ) : invoicesQuery.data.invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No invoices yet. Invoices appear here after your first paid subscription
              checkout.
            </p>
          ) : (
            <div className="overflow-hidden rounded-lg border border-border/40">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoicesQuery.data.invoices.map((inv) => {
                    const amountCents =
                      inv.status === "paid" ? inv.amountPaidCents : inv.amountDueCents;
                    const period =
                      inv.periodStart && inv.periodEnd
                        ? `${formatShortDate(inv.periodStart)} – ${formatShortDate(inv.periodEnd)}`
                        : "—";

                    return (
                      <TableRow key={inv.id}>
                        <TableCell className="font-medium">
                          {inv.number ?? inv.id.slice(-8).toUpperCase()}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatShortDate(inv.createdAt)}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {period}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatMoney(amountCents, inv.currency)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              "capitalize",
                              INVOICE_STATUS_STYLES[inv.status] ??
                                INVOICE_STATUS_STYLES.draft
                            )}
                          >
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {inv.hostedInvoiceUrl && (
                              <Button variant="ghost" size="sm" asChild>
                                <a
                                  href={inv.hostedInvoiceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  View
                                  <ExternalLink size={12} className="ml-1" />
                                </a>
                              </Button>
                            )}
                            {inv.invoicePdfUrl && (
                              <Button variant="ghost" size="sm" asChild>
                                <a
                                  href={inv.invoicePdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  PDF
                                </a>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </BillingPanel>
      )}

      {canManageBilling && plan !== "enterprise" && !hasStripeSubscription && (
        <BillingPanel id="billing-upgrade" accent="primary">
          <h3 className="mb-2 text-base font-bold text-foreground">Upgrade or change plan</h3>
          <p className="mb-2 text-sm text-muted-foreground">
            Per-seat billing — you pay for each team member on your plan. Promo codes can be applied at
            checkout.
          </p>
          {seatPercent >= 100 && plan === "starter" && (
            <p className="mb-4 text-sm text-rose-600 dark:text-rose-400">
              You have {data.usage.seatCount} members but Starter allows {data.subscription.seatLimit}.
              Upgrade to Team or Business to invite more people.
            </p>
          )}

          <div className="mb-4 inline-flex items-center rounded-lg border border-border/40 bg-card/60 p-1">
            <button
              type="button"
              onClick={() => setBillingInterval("monthly")}
              className={cn(
                "rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors",
                billingInterval === "monthly"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingInterval("annual")}
              className={cn(
                "rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors",
                billingInterval === "annual"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Annual (~20% off)
            </button>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            {plan !== "team" && plan !== "business" && (
              <Button
                variant="outline"
                className="border-border/60"
                onClick={() => startCheckout("team")}
                disabled={checkout.isPending}
              >
                {checkout.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Upgrade to Team
              </Button>
            )}
            {plan !== "business" && (
              <Button
                onClick={() => startCheckout("business")}
                disabled={checkout.isPending}
              >
                {checkout.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Upgrade to Business
                {plan === "starter" && (
                  <span className="ml-2 text-sm font-bold uppercase tracking-wide opacity-90">
                    Recommended
                  </span>
                )}
              </Button>
            )}
            <Button variant="outline" className="border-border/60" asChild>
              <Link to="/pricing">Compare plans</Link>
            </Button>
          </div>

          {data.usage.seatCount > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              Checkout quantity: {data.usage.seatCount} seat{data.usage.seatCount === 1 ? "" : "s"} ×{" "}
              {billingInterval === "annual" ? "annual" : "monthly"} rate
            </p>
          )}
        </BillingPanel>
      )}
    </motion.div>
  );
}
