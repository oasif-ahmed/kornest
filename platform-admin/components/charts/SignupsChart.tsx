import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@ui/card";
import { format } from "date-fns";
import { CHART_COLORS, CHART_TOOLTIP_STYLE } from "@/lib/chart-colors";

interface SignupsChartProps {
  data: { date: string; count: number }[];
}

const cardClassName =
  "relative col-span-2 overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm";

export function SignupsChart({ data }: SignupsChartProps) {
  if (!data || data.length < 2) {
    return (
      <Card className={cardClassName}>
        <CardHeader className="border-b border-border/40 pb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Growth trend
          </p>
          <CardTitle className="text-base font-semibold text-foreground">
            Signups (Last 30 Days)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex h-[300px] items-center justify-center text-muted-foreground">
          Not enough data yet
        </CardContent>
      </Card>
    );
  }

  const formattedData = data.map((item) => ({
    ...item,
    displayDate: format(new Date(item.date), "MMM d"),
  }));

  const totalSignups = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className={cardClassName}>
      <div
        className="pointer-events-none absolute -right-16 -top-20 size-52 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />

      <CardHeader className="relative flex flex-row items-start justify-between gap-4 border-b border-border/40 pb-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Growth trend
          </p>
          <CardTitle className="text-base font-semibold text-foreground">
            Signups (Last 30 Days)
          </CardTitle>
        </div>
        <div className="rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-right">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Period total
          </p>
          <p className="text-lg font-bold tabular-nums tracking-tight text-foreground">
            {totalSignups.toLocaleString()}
          </p>
        </div>
      </CardHeader>

      <CardContent className="relative pt-5">
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={formattedData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorSignups" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.35} />
                  <stop offset="55%" stopColor={CHART_COLORS.primary} stopOpacity={0.1} />
                  <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={CHART_COLORS.border}
                strokeOpacity={0.7}
              />
              <XAxis
                dataKey="displayDate"
                axisLine={false}
                tickLine={false}
                tick={{ fill: CHART_COLORS.muted, fontSize: 11 }}
                dy={8}
                minTickGap={28}
              />
              <YAxis
                width={28}
                axisLine={false}
                tickLine={false}
                tick={{ fill: CHART_COLORS.muted, fontSize: 11 }}
                tickMargin={4}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP_STYLE}
                cursor={{
                  stroke: CHART_COLORS.primary,
                  strokeWidth: 1,
                  strokeDasharray: "4 4",
                  strokeOpacity: 0.45,
                }}
              />
              <Area
                type="monotone"
                dataKey="count"
                name="Signups"
                stroke={CHART_COLORS.primary}
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorSignups)"
                activeDot={{
                  r: 5,
                  stroke: "hsl(var(--card))",
                  strokeWidth: 2,
                  fill: CHART_COLORS.primary,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
