import { cn } from "@/lib/utils";
import type { MetricItem } from "@/components/dashboard/MetricsStrip";

const accentPill: Record<NonNullable<MetricItem["accent"]>, string> = {
  primary: "border-primary/25 bg-primary/10 text-primary",
  violet: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  emerald: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  amber: "border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  rose: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

const accentValue: Record<NonNullable<MetricItem["accent"]>, string> = {
  primary: "text-primary",
  violet: "text-violet-700 dark:text-violet-300",
  emerald: "text-emerald-700 dark:text-emerald-300",
  amber: "text-amber-800 dark:text-amber-300",
  rose: "text-rose-700 dark:text-rose-300",
};

interface MetricsMobilePillsProps {
  metrics: MetricItem[];
  title?: string;
  className?: string;
}

export function MetricsMobilePills({
  metrics,
  title = "Workspace pulse",
  className,
}: MetricsMobilePillsProps) {
  return (
    <div className={cn("ui-panel", className)}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-emerald-500/30" />

      <div className="relative border-b border-border/30 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            Live
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 p-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          const accent = metric.accent ?? "primary";

          return (
            <span
              key={metric.label}
              title={metric.hint}
              className={cn(
                "inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold",
                accentPill[accent]
              )}
            >
              <Icon className="size-3.5 shrink-0 opacity-90" />
              <span className="truncate text-muted-foreground">{metric.label}</span>
              <span className={cn("shrink-0 tabular-nums font-extrabold", accentValue[accent])}>
                {metric.value}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
