import { HardDrive, Users, Video } from "lucide-react";
import { formatBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrgDetailUsage, OrgDetailSubscription } from "@/hooks/usePlatformOrgDetail";

function formatPercent(percent: number) {
  if (percent > 0 && percent < 1) return percent.toFixed(2);
  return percent.toFixed(percent % 1 === 0 ? 0 : 1);
}

function UsageBar({
  label,
  icon,
  usedLabel,
  limitLabel,
  percent,
}: {
  label: string;
  icon: React.ReactNode;
  usedLabel: string;
  limitLabel: string;
  percent: number;
}) {
  const isHigh = percent >= 90;
  const isMid = percent >= 70 && percent < 90;
  const capped = Math.min(100, percent);

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border/60 bg-gradient-to-br from-card via-card to-primary/5 p-5 shadow-sm transition-shadow hover:shadow-md">
      <div
        className="pointer-events-none absolute -right-10 -top-12 size-28 rounded-full bg-primary/10 blur-3xl transition-opacity group-hover:opacity-90"
        aria-hidden
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Capacity
          </p>
          <h4 className="mt-1 flex items-center gap-2 text-base font-semibold text-foreground">
            {label}
          </h4>
        </div>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 shadow-sm">
          {icon}
        </span>
      </div>

      <div className="relative mt-5 flex items-end justify-between gap-3">
        <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
          {formatPercent(percent)}
          <span className="ml-1 text-sm font-medium text-muted-foreground">% used</span>
        </p>
        <p className="text-right text-sm tabular-nums text-muted-foreground">
          <span className="font-semibold text-foreground">{usedLabel}</span>
          <span className="mx-1 text-muted-foreground/70">/</span>
          {limitLabel}
        </p>
      </div>

      <div className="relative mt-4 h-2.5 w-full overflow-hidden rounded-full bg-muted/80 ring-1 ring-border/40">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            isHigh
              ? "bg-destructive"
              : isMid
                ? "bg-warning"
                : "bg-primary"
          )}
          style={{ width: `${capped}%` }}
        />
      </div>

      <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-border/50 pt-3">
        <span
          className={cn(
            "inline-flex rounded-full px-2.5 py-1 text-sm font-medium ring-1",
            isHigh
              ? "bg-destructive/10 text-destructive ring-destructive/20"
              : isMid
                ? "bg-warning/10 text-warning ring-warning/20"
                : "bg-success/10 text-success ring-success/20"
          )}
        >
          {isHigh ? "Near limit" : isMid ? "Elevated" : "Healthy"}
        </span>
        <span className="text-sm tabular-nums text-muted-foreground">
          {capped >= 100 ? "At capacity" : `${formatPercent(100 - capped)}% free`}
        </span>
      </div>
    </div>
  );
}

interface OrgUsageBarsProps {
  usage: OrgDetailUsage;
  subscription: OrgDetailSubscription;
}

export function OrgUsageBars({ usage, subscription }: OrgUsageBarsProps) {
  const storagePercent =
    usage.storageLimitBytes > 0
      ? (usage.storageUsedBytes / usage.storageLimitBytes) * 100
      : 0;

  const seatPercent =
    subscription.seatLimit > 0
      ? (usage.seatCount / subscription.seatLimit) * 100
      : 0;

  const videoPercent =
    usage.videoMinutesLimit > 0
      ? (usage.videoMinutesUsed / usage.videoMinutesLimit) * 100
      : 0;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <UsageBar
        label="Storage"
        icon={<HardDrive size={18} />}
        usedLabel={formatBytes(usage.storageUsedBytes)}
        limitLabel={formatBytes(usage.storageLimitBytes)}
        percent={storagePercent}
      />
      <UsageBar
        label="Team seats"
        icon={<Users size={18} />}
        usedLabel={String(usage.seatCount)}
        limitLabel={String(subscription.seatLimit)}
        percent={seatPercent}
      />
      {usage.videoMinutesLimit > 0 ? (
        <UsageBar
          label="Video minutes"
          icon={<Video size={18} />}
          usedLabel={`${usage.videoMinutesUsed} min`}
          limitLabel={`${usage.videoMinutesLimit} min`}
          percent={videoPercent}
        />
      ) : (
        <div className="relative flex h-full flex-col overflow-hidden rounded-xl border border-dashed border-border/70 bg-muted/20 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Capacity
              </p>
              <h4 className="mt-1 text-base font-semibold text-foreground">
                Video not included
              </h4>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground ring-1 ring-border/60">
              <Video size={18} />
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            This organization&apos;s plan does not include video minutes.
          </p>
          <div className="mt-auto border-t border-border/40 pt-3">
            <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-sm font-medium text-muted-foreground ring-1 ring-border/60">
              Not on plan
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
