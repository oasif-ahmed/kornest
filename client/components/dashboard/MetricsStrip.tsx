import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MetricItem {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
  accent?: "primary" | "violet" | "emerald" | "amber" | "rose";
}

interface MetricsStripProps {
  metrics: MetricItem[];
  className?: string;
  title?: string;
}

const accentBar: Record<NonNullable<MetricItem["accent"]>, string> = {
  primary: "bg-primary",
  violet: "bg-violet-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
};

const accentGlow: Record<NonNullable<MetricItem["accent"]>, string> = {
  primary: "from-primary/12 to-transparent",
  violet: "from-violet-500/12 to-transparent",
  emerald: "from-emerald-500/12 to-transparent",
  amber: "from-amber-500/12 to-transparent",
  rose: "from-rose-500/12 to-transparent",
};

export function MetricsStrip({ metrics, className, title = "Workspace pulse" }: MetricsStripProps) {
  return (
    <div
      className={cn(
        "ui-panel",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-emerald-500/30" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_80%_at_0%_0%,hsl(var(--primary)/0.06),transparent_50%)]" />

      <div className="relative border-b border-border/30 px-5 py-3.5 md:px-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            Live
          </span>
        </div>
      </div>

      <div className="relative grid grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, index) => {
          const Icon = metric.icon;
          const accent = metric.accent ?? "primary";

          return (
            <div
              key={metric.label}
              className={cn(
                "group relative min-h-[7.5rem] p-5 transition-colors hover:bg-muted/25 md:p-6",
                index % 2 === 0 && index < metrics.length - 1 && "border-r border-border/30",
                index === 0 && "border-b border-border/30 lg:border-b-0",
                index === 1 && "border-b border-border/30 lg:border-b-0",
                index < 3 && "lg:border-r lg:border-border/30"
              )}
            >
              <div
                className={cn(
                  "pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r opacity-0 transition-opacity group-hover:opacity-100",
                  accentGlow[accent]
                )}
              />
              <div
                className={cn(
                  "absolute left-0 top-5 h-8 w-0.5 rounded-lg md:top-6",
                  accentBar[accent]
                )}
              />

              <div className="relative pl-3">
                <div className="mb-3 flex items-center gap-2">
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="text-sm font-medium text-muted-foreground">{metric.label}</span>
                </div>

                <p className="text-3xl font-extrabold tracking-tight text-foreground tabular-nums md:text-4xl">
                  {metric.value}
                </p>

                {metric.hint && (
                  <p className="mt-2 text-sm font-medium text-muted-foreground">{metric.hint}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
