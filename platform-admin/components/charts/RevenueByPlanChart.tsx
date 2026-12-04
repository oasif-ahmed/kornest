import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Card, CardHeader, CardTitle, CardContent } from "@ui/card";
import { CHART_COLORS, CHART_TOOLTIP_STYLE } from "@/lib/chart-colors";

interface RevenueByPlanChartProps {
  data: { plan: string; mrrCents: number }[];
}

export function RevenueByPlanChart({ data }: RevenueByPlanChartProps) {
  if (!data || data.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Revenue by Plan</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px] flex items-center justify-center text-muted-foreground">
          No data available
        </CardContent>
      </Card>
    );
  }

  const formattedData = data.map(item => ({
    plan: item.plan.charAt(0).toUpperCase() + item.plan.slice(1),
    mrr: item.mrrCents / 100
  }));

  return (
    <Card className="shadow-sm border-border dark:border-border">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Revenue by Plan</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={formattedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_COLORS.border} />
              <XAxis 
                dataKey="plan" 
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
                formatter={(value: number) => [`$${value.toFixed(2)}`, "MRR"]}
                contentStyle={CHART_TOOLTIP_STYLE}
              />
              <Bar 
                dataKey="mrr" 
                fill={CHART_COLORS.primary} 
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
