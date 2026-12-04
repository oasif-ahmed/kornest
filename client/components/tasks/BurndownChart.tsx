import {
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";
import { CHART_COLORS } from "@/lib/chart-colors";
import { Card } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { authFetch } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

interface BurndownData {
  days: {
    date: string;
    remainingPoints: number | null;
    idealPoints: number;
  }[];
  initialPoints: number;
  currentRemaining?: number | null;
  caption?: string;
  limitations?: string[];
}

export function BurndownChart({ sprintId }: { sprintId: string }) {
  const { data, isLoading } = useQuery<BurndownData>({
    queryKey: [...queryKeys.sprints.detail(sprintId), "burndown"],
    queryFn: async () => {
      const response = await authFetch(`/api/sprints/${sprintId}/burndown`);
      if (!response.ok) throw new Error("Failed to fetch burndown data");
      return response.json();
    },
  });

  if (isLoading) {
    return <Skeleton className="h-[300px] w-full rounded-lg" />;
  }

  if (!data || data.days.length === 0) {
    return (
      <div className="h-[300px] flex items-center justify-center text-muted-foreground italic bg-muted/50 dark:bg-background/50 rounded-lg border border-dashed border-border dark:border-border">
        {data?.caption || "No burndown data available yet."}
      </div>
    );
  }

  const chartData = data.days.map((d) => ({
    ...d,
    dateLabel: new Date(d.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  }));

  return (
    <Card className="overflow-hidden border-border bg-card shadow-sm dark:border-border">
      <div className="mb-6 flex items-center justify-between p-6 pb-0">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">Burndown Chart</h3>
          <p className="mt-0.5 text-sm font-medium text-muted-foreground">
            {data.caption || "Sprint progress over time"}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-lg bg-primary shadow-[0_0_8px_hsl(var(--primary)/0.4)]" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
              Actual
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-lg bg-muted dark:bg-muted" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
              Ideal
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 h-[250px] w-full px-6">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHART_COLORS.primary} stopOpacity={0.1} />
                <stop offset="95%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.border} />
            <XAxis
              dataKey="dateLabel"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: CHART_COLORS.muted }}
              dy={10}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: CHART_COLORS.muted }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                borderRadius: "12px",
                border: `1px solid ${CHART_COLORS.border}`,
                boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                fontSize: "12px",
                color: "hsl(var(--foreground))",
              }}
              cursor={{ stroke: CHART_COLORS.primary, strokeWidth: 1, strokeDasharray: "4 4" }}
            />
            <Area
              type="monotone"
              dataKey="remainingPoints"
              stroke={CHART_COLORS.primary}
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#colorActual)"
              name="Actual Remaining"
              animationDuration={1500}
              connectNulls={false}
              dot={{ r: 4, fill: CHART_COLORS.primary, strokeWidth: 2, stroke: "hsl(var(--card))" }}
              activeDot={{ r: 6, strokeWidth: 0, fill: CHART_COLORS.primary }}
            />
            <Line
              type="monotone"
              dataKey="idealPoints"
              stroke={CHART_COLORS.muted}
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
              name="Ideal Burndown"
              animationDuration={1000}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {data.limitations && data.limitations.length > 0 && (
        <p className="border-t border-border/40 px-6 py-3 text-xs leading-relaxed text-muted-foreground">
          Known limits: {data.limitations[0]}
          {data.limitations.length > 1 ? ` ${data.limitations[1]}` : ""}
        </p>
      )}
    </Card>
  );
}
