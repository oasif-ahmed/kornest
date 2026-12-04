import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, FileText, Clock, Users, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { cn } from "@/lib/utils";
import { REPORT_LEAVE_TYPE_STYLES } from "./leaveUtils";

export function LeaveReports({
  reportsLoading,
  departmentChartData,
  reportsData,
  reportsYear,
  leaveTypeShareData,
}: {
  reportsLoading: boolean;
  departmentChartData: Array<{ name: string; days: number; fill: string }>;
  reportsData: any;
  reportsYear: number;
  leaveTypeShareData: Array<{ key: string; label: string; days: number; percentage: number }>;
}) {
  const absenteeism = reportsData?.absenteeism ?? [];
  const turnaround = reportsData?.approvalTurnaround;

  return (
    <div className="space-y-6 w-full">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden w-full">
          <CardHeader className="p-6 border-b border-border dark:border-border">
            <CardTitle className="text-md font-bold text-foreground">Leave Breakdown by Department</CardTitle>
            <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
              Approved leave days consumed by department in {reportsYear}.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {reportsLoading ? (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm font-semibold">
                Loading report data...
              </div>
            ) : departmentChartData.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-muted-foreground gap-2 px-6">
                <Building2 className="w-8 h-8 text-muted-foreground" />
                <span className="text-sm font-semibold">No approved leave data yet</span>
              </div>
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart layout="vertical" data={departmentChartData} margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                    <XAxis type="number" fontSize={10} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" fontSize={10} tickLine={false} axisLine={false} width={90} />
                    <Tooltip
                      formatter={(value: number) => [`${value} day${value === 1 ? "" : "s"}`, "Approved leave"]}
                      labelStyle={{ fontWeight: 700 }}
                    />
                    <Bar dataKey="days" radius={[0, 4, 4, 0]}>
                      {departmentChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden w-full">
          <CardHeader className="p-6 border-b border-border dark:border-border">
            <CardTitle className="text-md font-bold text-foreground">Leave Type Share</CardTitle>
            <CardDescription className="text-muted-foreground text-sm font-semibold">
              Distribution of approved leave days by category in {reportsYear}
              {reportsData?.totalDays ? ` · ${reportsData.totalDays} days total` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            {reportsLoading ? (
              <div className="h-[260px] flex items-center justify-center text-muted-foreground text-sm font-semibold">
                Loading report data...
              </div>
            ) : (reportsData?.totalDays ?? 0) === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center text-muted-foreground gap-2 px-6">
                <FileText className="w-8 h-8" />
                <span className="text-sm font-semibold">No approved leave yet</span>
              </div>
            ) : (
              <div className="h-[260px] w-full flex flex-col justify-center">
                <div className="space-y-4">
                  {leaveTypeShareData.map((item) => {
                    const style = REPORT_LEAVE_TYPE_STYLES[item.key] ?? { bar: "bg-muted", label: item.label };
                    return (
                      <div key={item.key}>
                        <div className="flex justify-between text-sm font-bold text-muted-foreground mb-1.5">
                          <span>
                            {style.label} ({item.percentage}%)
                          </span>
                          <span>
                            {item.days} day{item.days === 1 ? "" : "s"}
                          </span>
                        </div>
                        <div className="h-3 w-full bg-muted rounded-lg overflow-hidden">
                          <div
                            className={cn("h-full rounded-lg transition-all", style.bar)}
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
        <Card className="bg-card border-border shadow-sm rounded-lg overflow-hidden">
          <CardHeader className="p-6 border-b border-border">
            <CardTitle className="text-md font-bold text-foreground flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Absenteeism frequency
            </CardTitle>
            <CardDescription className="text-sm font-semibold text-muted-foreground">
              Employees ranked by approved leave request count in {reportsYear}.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {reportsLoading ? (
              <div className="p-8 text-sm text-muted-foreground font-semibold">Loading...</div>
            ) : absenteeism.length === 0 ? (
              <div className="p-8 text-sm text-muted-foreground font-semibold">No frequency data yet.</div>
            ) : (
              <div className="divide-y divide-border">
                {absenteeism.slice(0, 10).map((row: any) => (
                  <div key={row.userId} className="flex items-center justify-between px-6 py-3">
                    <div>
                      <p className="text-sm font-bold text-foreground">{row.name}</p>
                      <p className="text-[11px] text-muted-foreground font-semibold">{row.department || "Unassigned"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-foreground">{row.requestCount} requests</p>
                      <p className="text-[11px] text-muted-foreground font-semibold">
                        {row.totalDays} days · {row.sickDays ?? 0} sick
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm rounded-lg overflow-hidden">
          <CardHeader className="p-6 border-b border-border">
            <CardTitle className="text-md font-bold text-foreground flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              Approval turnaround
            </CardTitle>
            <CardDescription className="text-sm font-semibold text-muted-foreground">
              Time from submission to approval (hours).
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {reportsLoading ? (
              <p className="text-sm text-muted-foreground font-semibold">Loading...</p>
            ) : !turnaround || (turnaround.sampleSize ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground font-semibold">No approved samples yet.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Avg</p>
                    <p className="text-xl font-extrabold text-foreground">{Math.round(turnaround.avgHours)}h</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Median</p>
                    <p className="text-xl font-extrabold text-foreground">{Math.round(turnaround.medianHours)}h</p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">P90</p>
                    <p className="text-xl font-extrabold text-foreground">{Math.round(turnaround.p90Hours)}h</p>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground font-semibold">
                  Based on {turnaround.sampleSize} approved request{turnaround.sampleSize === 1 ? "" : "s"}.
                </p>
                {(turnaround.byDepartment ?? []).slice(0, 5).map((d: any) => (
                  <div key={d.name} className="flex justify-between text-sm font-semibold">
                    <span className="text-muted-foreground">{d.name}</span>
                    <span className="text-foreground">{Math.round(d.avgHours)}h avg · {d.count}</span>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
