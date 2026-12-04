import {
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  ComposedChart,
} from "recharts";
import { cn } from "@/lib/utils";
import { DashboardPanel } from "./DashboardPanel";
import { TrendingDown } from "lucide-react";

interface BurndownData {
  day: string;
  actual: number | null;
  ideal: number;
}

interface SprintBurndownChartProps {
  data: BurndownData[];
  sprintName: string;
  daysLeft: number;
  stats?: {
    completed: string;
    remaining: string;
    scopeChange: string;
  };
  caption?: string;
  className?: string;
}

export function SprintBurndownChart({
  data,
  sprintName,
  daysLeft,
  stats = { completed: "—", remaining: "—", scopeChange: "—" },
  caption,
  className,
}: SprintBurndownChartProps) {
  return (
    <DashboardPanel accent="primary" padding="lg" className={cn("h-full", className)}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
            <TrendingDown className="size-4" />
            Sprint velocity
          </div>
          <h3 className="text-xl font-extrabold tracking-tight text-foreground">Burndown</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {sprintName} · {daysLeft > 0 ? `${daysLeft} days left` : "Sprint ended"}
          </p>
          {caption && (
            <p className="mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">{caption}</p>
          )}
        </div>

        <div className="flex w-full gap-2 sm:w-auto sm:flex-wrap">
          {[
            { label: "Done", value: stats.completed },
            { label: "Left", value: stats.remaining },
            { label: "Scope", value: stats.scopeChange },
          ].map((chip) => (
            <div
              key={chip.label}
              className="min-w-0 flex-1 rounded-lg border border-border/40 bg-muted/30 px-3 py-2 text-center sm:flex-none"
            >
              <p className="text-sm font-extrabold text-foreground">{chip.value}</p>
              <p className="text-sm font-medium text-muted-foreground">{chip.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-4 flex items-center gap-5 text-sm font-medium text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-lg bg-primary" />
          Actual
        </span>
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-lg bg-muted-foreground/40" />
          Ideal
        </span>
      </div>

      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="burndownFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.18} />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 6" vertical={false} stroke="hsl(var(--border))" />
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))", fontWeight: 500 }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))", fontWeight: 500 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "12px",
                fontSize: "13px",
                fontWeight: 600,
                color: "hsl(var(--foreground))",
                boxShadow: "0 12px 32px rgba(15,23,42,0.1)",
              }}
            />
            <Area
              type="monotone"
              dataKey="actual"
              stroke="none"
              fill="url(#burndownFill)"
              connectNulls={false}
            />
            <Line
              type="monotone"
              dataKey="ideal"
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={2}
              dot={false}
              strokeDasharray="6 4"
              opacity={0.5}
            />
            <Line
              type="monotone"
              dataKey="actual"
              stroke="hsl(var(--primary))"
              strokeWidth={3}
              dot={false}
              activeDot={{ r: 5, fill: "hsl(var(--primary))", strokeWidth: 0 }}
              connectNulls={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </DashboardPanel>
  );
}
