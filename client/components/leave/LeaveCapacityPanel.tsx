import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Users } from "lucide-react";
import { cn } from "@/lib/utils";

type CapacityRow = {
  department: string;
  headcount: number;
  onLeave: number;
  available: number;
  onLeavePct: number;
  understaffed: boolean;
};

export function LeaveCapacityPanel({
  date,
  onDateChange,
  loading,
  data,
}: {
  date: string;
  onDateChange: (value: string) => void;
  loading: boolean;
  data?: {
    date: string;
    thresholdPct: number;
    departments: CapacityRow[];
    alerts: CapacityRow[];
  };
}) {
  const departments = data?.departments ?? [];
  const alerts = data?.alerts ?? [];

  return (
    <div className="space-y-6 w-full">
      <Card className="bg-card border-border shadow-sm rounded-lg">
        <CardHeader className="p-6 border-b border-border flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-md font-bold text-foreground flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Department capacity
            </CardTitle>
            <CardDescription className="text-sm font-semibold text-muted-foreground">
              Headcount vs approved leave for a selected day. Understaffed when on-leave ≥ {data?.thresholdPct ?? 30}%.
            </CardDescription>
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] font-bold uppercase text-muted-foreground">Date</Label>
            <Input type="date" value={date} onChange={(e) => onDateChange(e.target.value)} className="h-9 w-44" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {alerts.length > 0 && (
            <div className="mx-6 mt-6 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-900/40 p-4 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-bold text-foreground">
                  {alerts.length} department{alerts.length === 1 ? "" : "s"} understaffed on {date}
                </p>
                <p className="text-[11px] text-muted-foreground font-semibold mt-1">
                  {alerts.map((a) => a.department).join(", ")}
                </p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="p-8 text-sm font-semibold text-muted-foreground">Loading capacity...</div>
          ) : departments.length === 0 ? (
            <div className="p-8 text-sm font-semibold text-muted-foreground">No department data.</div>
          ) : (
            <div className="overflow-x-auto mt-4">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr className="text-left">
                    <th className="px-6 py-3 font-bold">Department</th>
                    <th className="px-4 py-3 font-bold text-right">Headcount</th>
                    <th className="px-4 py-3 font-bold text-right">On leave</th>
                    <th className="px-4 py-3 font-bold text-right">Available</th>
                    <th className="px-4 py-3 font-bold text-right">On leave %</th>
                    <th className="px-6 py-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((row) => (
                    <tr key={row.department} className="border-t border-border">
                      <td className="px-6 py-3 font-bold text-foreground">{row.department}</td>
                      <td className="px-4 py-3 text-right font-semibold">{row.headcount}</td>
                      <td className="px-4 py-3 text-right font-semibold">{row.onLeave}</td>
                      <td className="px-4 py-3 text-right font-semibold">{row.available}</td>
                      <td className="px-4 py-3 text-right font-semibold">{row.onLeavePct}%</td>
                      <td className="px-6 py-3">
                        <Badge
                          className={cn(
                            "font-bold text-[10px]",
                            row.understaffed
                              ? "bg-amber-500 text-white"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          )}
                        >
                          {row.understaffed ? "Understaffed" : "OK"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
