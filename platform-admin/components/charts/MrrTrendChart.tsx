import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@ui/card";
import { CHART_COLORS, CHART_TOOLTIP_STYLE } from "@/lib/chart-colors";

interface MrrTrendChartProps {
  data: { month: string; amountCents: number; count: number }[];
}

const cardClassName =
  "relative flex h-full w-full min-h-0 flex-col overflow-hidden border-border/60 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm";

export function MrrTrendChart({ data }: MrrTrendChartProps) {
  if (!data || data.length === 0) {
    return (
      <Card className={cardClassName}>
        <CardHeader className="shrink-0 border-b border-border/40 pb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Revenue
          </p>
          <CardTitle className="text-base font-semibold text-foreground">
            Collected Revenue Trend
          </CardTitle>
        </CardHeader>
        <CardContent className="flex min-h-[240px] flex-1 items-center justify-center text-muted-foreground">
          No data available
        </CardContent>
      </Card>
    );
  }

  const formattedData = data.map((item) => ({
    month: item.month,
    revenue: item.amountCents / 100,
  }));

  return (
    <Card className={cardClassName}>
      <CardHeader className="relative shrink-0 border-b border-border/40 pb-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Revenue
        </p>
        <CardTitle className="text-base font-semibold text-foreground">
          Collected Revenue Trend
        </CardTitle>
      </CardHeader>
      <CardContent className="relative flex min-h-0 flex-1 flex-col pt-4">
        <div className="min-h-[240px] w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={formattedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.border} />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: CHART_COLORS.muted, fontSize: 12 }}
                dy={10}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: CHART_COLORS.muted, fontSize: 12 }}
                tickFormatter={(value) => `$${value}`}
              />
              <Tooltip
                cursor={{ fill: CHART_COLORS.surface }}
                formatter={(value: number) => [`$${value.toFixed(2)}`, "Revenue"]}
                contentStyle={CHART_TOOLTIP_STYLE}
              />
              <Bar
                dataKey="revenue"
                fill={CHART_COLORS.success}
                radius={[4, 4, 0, 0]}
                barSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
