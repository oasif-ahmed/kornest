import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/utils";
import { DashboardPanel } from "./DashboardPanel";
import { PieChart as PieChartIcon } from "lucide-react";

interface BreakdownData {
  name: string;
  value: number;
  color: string;
}

interface IssueBreakdownChartProps {
  data: BreakdownData[];
  totalIssues: number;
  className?: string;
}

export function IssueBreakdownChart({ data, totalIssues, className }: IssueBreakdownChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <DashboardPanel accent="violet" padding="lg" className={cn("h-full", className)}>
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-violet-600">
          <PieChartIcon className="size-4" />
          Work distribution
        </div>
        <h3 className="text-xl font-extrabold tracking-tight text-foreground">Sprint board</h3>
        <p className="mt-1 text-sm text-muted-foreground">Tasks by status in the active sprint</p>
      </div>

      <div className="relative mx-auto mb-6 h-[160px] w-[160px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={72}
              paddingAngle={3}
              dataKey="value"
              stroke="none"
              cornerRadius={6}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "10px",
                fontSize: "13px",
                color: "hsl(var(--foreground))",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold tabular-nums text-foreground">{totalIssues}</span>
          <span className="text-sm font-medium text-muted-foreground">tasks</span>
        </div>
      </div>

      <div className="space-y-3">
        {data.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.name}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium text-muted-foreground">
                  <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-extrabold tabular-nums text-foreground">
                  {item.value}
                  <span className="ml-1 font-medium text-muted-foreground">({pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-lg bg-muted/60">
                <div
                  className="h-full rounded-lg transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </DashboardPanel>
  );
}
