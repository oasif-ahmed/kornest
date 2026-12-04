import { type ReactNode } from "react";
import { Activity, ArrowUpRight } from "lucide-react";
import { Card } from "@ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  className?: string;
}

function resolveMetricStatus(value: string | number): {
  label: string;
  className: string;
} {
  const text = String(value);
  if (text === "—" || text === "") {
    return {
      label: "Unavailable",
      className: "bg-muted text-muted-foreground ring-border/60",
    };
  }
  return {
    label: "Live signal",
    className: "bg-success/10 text-success ring-success/20",
  };
}

export function StatCard({ label, value, icon, className }: StatCardProps) {
  const status = resolveMetricStatus(value);

  return (
    <Card
      className={cn(
        "group relative flex h-full w-full min-w-0 flex-col overflow-hidden border-border bg-gradient-to-br from-card via-card to-primary/5 p-0 shadow-sm transition-all duration-200 hover:shadow-md",
        className
      )}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-primary/10 blur-3xl transition-opacity duration-300 group-hover:opacity-90"
        aria-hidden
      />

      <div className="relative flex flex-1 flex-col justify-between gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {label}
            </p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-3xl">
              {value}
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 shadow-sm">
            {icon}
          </span>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/60 pt-3">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ring-1",
              status.className
            )}
          >
            <Activity className="size-3.5" aria-hidden />
            {status.label}
          </span>
          <ArrowUpRight
            className="size-3.5 text-muted-foreground opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
            aria-hidden
          />
        </div>
      </div>
    </Card>
  );
}
