import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@ui/card";
import { CHART_COLORS, CHART_TOOLTIP_STYLE } from "@/lib/chart-colors";

interface PlanDistributionChartProps {
  data: { starter: number; team: number; business: number; enterprise: number };
}

const COLORS = {
  starter: CHART_COLORS.muted,
  team: CHART_COLORS.primary,
  business: CHART_COLORS.highlight,
  enterprise: CHART_COLORS.success,
};

const cardClassName =
  "relative flex h-full w-full flex-col overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm";

export function PlanDistributionChart({ data }: PlanDistributionChartProps) {
  const chartData = [
    { name: "Starter", value: data.starter || 0, color: COLORS.starter },
    { name: "Team", value: data.team || 0, color: COLORS.team },
    { name: "Business", value: data.business || 0, color: COLORS.business },
    { name: "Enterprise", value: data.enterprise || 0, color: COLORS.enterprise },
  ].filter((item) => item.value > 0);

  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  if (chartData.length === 0) {
    return (
      <Card className={cardClassName}>
        <CardHeader className="border-b border-border/40 pb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Subscription mix
          </p>
          <CardTitle className="text-base font-semibold text-foreground">Plan Distribution</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 items-center justify-center text-muted-foreground">
          No active plans
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cardClassName}>
      <div
        className="pointer-events-none absolute -right-12 -top-16 size-44 rounded-full bg-primary/10 blur-3xl"
        aria-hidden
      />

      <CardHeader className="relative shrink-0 border-b border-border/40 pb-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Subscription mix
        </p>
        <CardTitle className="text-base font-semibold text-foreground">Plan Distribution</CardTitle>
      </CardHeader>

      <CardContent className="relative flex min-h-0 flex-1 flex-col">
        <div className="relative mx-auto min-h-[180px] w-full max-w-[260px] flex-1">
          <div
            className="pointer-events-none absolute inset-8 rounded-full bg-primary/5 blur-2xl"
            aria-hidden
          />
          <ResponsiveContainer width="100%" height="100%">
            <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius="58%"
                outerRadius="88%"
                paddingAngle={3}
                dataKey="value"
                stroke="hsl(var(--card))"
                strokeWidth={2}
                cornerRadius={8}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
            </PieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Total orgs
            </p>
            <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-foreground">
              {total.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="mt-4 grid shrink-0 grid-cols-2 gap-3 px-1">
          {chartData.map((item) => {
            const share = total > 0 ? Math.round((item.value / total) * 100) : 0;

            return (
              <div
                key={item.name}
                className="flex items-center gap-3 rounded-lg border border-border/50 bg-muted/30 px-3 py-2.5 transition-colors hover:bg-muted/50"
              >
                <div
                  className="size-3 shrink-0 rounded-full ring-2 ring-card"
                  style={{ backgroundColor: item.color }}
                />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-muted-foreground">{item.name}</span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-sm font-bold tabular-nums text-foreground">{item.value}</span>
                    <span className="text-[10px] font-semibold text-muted-foreground">({share}%)</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
