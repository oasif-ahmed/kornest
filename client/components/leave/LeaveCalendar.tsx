import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { format, addMonths, subMonths, isSameMonth, isToday, getDay } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { HolidayItem, LeaveRequest } from "./leaveTypes";
import {
  getCalendarEntryStyle,
  getLeaveTypeLabel,
  getShortEmployeeName,
  requestCoversDay,
  toDateKeySafe,
} from "./leaveUtils";

export interface CalendarSummary {
  totalLeaveDays: number;
  employeesOnLeave: number;
  pendingApprovals: number;
  onLeaveToday: number;
}

export function LeaveCalendar({
  calendarMonth,
  onMonthChange,
  calendarDeptFilter,
  onDeptFilterChange,
  calendarTypeFilter,
  onTypeFilterChange,
  calendarDepartments,
  calendarGridDays,
  calendarRequests,
  calendarSummary,
  calendarTypeBreakdown,
  upcomingLeaves,
  calendarPendingApprovals,
  pendingCount,
  onApprove,
  canApprove,
  onViewHistory,
  onViewApprovals,
  holidays,
  showScopeToggle,
  scope,
  onScopeChange,
}: {
  calendarMonth: Date;
  onMonthChange: (date: Date) => void;
  calendarDeptFilter: string;
  onDeptFilterChange: (value: string) => void;
  calendarTypeFilter: string;
  onTypeFilterChange: (value: string) => void;
  calendarDepartments: string[];
  calendarGridDays: Date[];
  calendarRequests: LeaveRequest[];
  calendarSummary: CalendarSummary;
  calendarTypeBreakdown: Record<string, number>;
  upcomingLeaves: LeaveRequest[];
  calendarPendingApprovals: LeaveRequest[];
  pendingCount: number;
  onApprove: (requestId: string) => void;
  canApprove: boolean;
  onViewHistory: () => void;
  onViewApprovals: () => void;
  holidays: HolidayItem[];
  showScopeToggle: boolean;
  scope: "all" | "team" | "mine";
  onScopeChange: (scope: "all" | "team" | "mine") => void;
}) {
  const holidaysByDate = new Map<string, HolidayItem>();
  for (const holiday of holidays) {
    holidaysByDate.set(toDateKeySafe(holiday.date), holiday);
  }
  const holidaysThisMonth = holidays.filter((h) => isSameMonth(new Date(h.date), calendarMonth));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 w-full">
      <div className="lg:col-span-3 space-y-4">
        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg border-border dark:border-border"
                onClick={() => onMonthChange(subMonths(calendarMonth, 1))}
              >
                <ChevronLeft size={16} />
              </Button>
              <span className="text-md font-extrabold text-foreground">
                {format(calendarMonth, "MMMM yyyy")}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg border-border dark:border-border"
                onClick={() => onMonthChange(addMonths(calendarMonth, 1))}
              >
                <ChevronRight size={16} />
              </Button>
              <Button
                variant="outline"
                className="h-8 text-sm font-bold px-3 rounded-lg border-border dark:border-border"
                onClick={() => onMonthChange(new Date())}
              >
                Today
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {showScopeToggle && (
                <Select value={scope} onValueChange={(v) => onScopeChange(v as "all" | "team" | "mine")}>
                  <SelectTrigger className="h-8 text-sm font-semibold rounded-lg w-28 bg-card border-border dark:border-border">
                    <SelectValue placeholder="Scope" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="team">My team</SelectItem>
                    <SelectItem value="mine">Mine</SelectItem>
                  </SelectContent>
                </Select>
              )}
              <Select value={calendarDeptFilter} onValueChange={onDeptFilterChange}>
                <SelectTrigger className="h-8 text-sm font-semibold rounded-lg w-32 bg-card border-border dark:border-border">
                  <SelectValue placeholder="All Teams" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Teams</SelectItem>
                  {calendarDepartments.map((dept) => (
                    <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={calendarTypeFilter} onValueChange={onTypeFilterChange}>
                <SelectTrigger className="h-8 text-sm font-semibold rounded-lg w-28 bg-card border-border dark:border-border">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="sick">Sick</SelectItem>
                  <SelectItem value="casual">Casual</SelectItem>
                  <SelectItem value="parental">Parental</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-7 border border-border dark:border-border rounded-lg overflow-hidden">
            {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d, i) => (
              <div
                key={d}
                className={cn(
                  "py-3 text-center text-[10px] font-extrabold border-b border-border dark:border-border bg-muted/50 dark:bg-background/50",
                  i >= 5 ? "text-rose-500 dark:text-rose-400" : "text-muted-foreground dark:text-muted-foreground"
                )}
              >
                {d}
              </div>
            ))}

            {calendarGridDays.map((day, idx) => {
              const inMonth = isSameMonth(day, calendarMonth);
              const isWeekend = getDay(day) === 0 || getDay(day) === 6;
              const dayEntries = calendarRequests.filter((r) => requestCoversDay(r, day));
              const holiday = holidaysByDate.get(toDateKeySafe(day));
              const isTodayCell = isToday(day);
              const isLastCol = idx % 7 === 6;

              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "min-h-[90px] border-b border-border dark:border-border p-2 text-[10px] font-bold flex flex-col justify-between gap-1",
                    !isLastCol && "border-r",
                    !inMonth && "text-muted-foreground",
                    inMonth && isWeekend && "text-muted-foreground bg-muted/30 dark:bg-background/10",
                    inMonth && !isWeekend && "text-foreground dark:text-foreground",
                    inMonth && holiday && "bg-amber-50/60 dark:bg-amber-950/10",
                    isTodayCell && inMonth && "bg-primary/40 dark:bg-primary/10"
                  )}
                >
                  <span className={cn(isTodayCell && inMonth && "text-primary font-extrabold")}>
                    {format(day, "d")}
                  </span>
                  {inMonth && holiday && (
                    <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900 text-[8px] font-bold px-1 py-0 rounded w-full truncate justify-start">
                      Holiday: {holiday.name}
                    </Badge>
                  )}
                  {inMonth && dayEntries.length > 0 && (
                    <div className="space-y-1">
                      {dayEntries.slice(0, 3).map((req) => {
                        const style = getCalendarEntryStyle(req);
                        return (
                          <Badge
                            key={req.id}
                            className={cn(style.badge, "text-[8px] font-bold px-1 py-0 rounded flex items-center gap-1 w-full")}
                          >
                            <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", style.dot)} />
                            {getShortEmployeeName(req.userId)}
                          </Badge>
                        );
                      })}
                      {dayEntries.length > 3 && (
                        <span className="text-[8px] text-muted-foreground font-semibold">+{dayEntries.length - 3} more</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {holidaysThisMonth.length > 0 && (
          <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg p-6">
            <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider mb-3">
              Public holidays this month
            </h3>
            <div className="flex flex-wrap gap-2">
              {holidaysThisMonth.map((h) => (
                <Badge
                  key={h.id}
                  className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900 text-[10px] font-bold px-2 py-1 rounded-full"
                >
                  {format(new Date(h.date), "MMM d")} — {h.name}
                </Badge>
              ))}
            </div>
          </Card>
        )}
      </div>

      <div className="space-y-6">
        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg p-6">
          <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider mb-4">
            {format(calendarMonth, "MMMM yyyy")} — Summary
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="border border-border dark:border-border p-3 rounded-lg">
              <span className="text-2xl font-extrabold text-foreground">{calendarSummary.totalLeaveDays}</span>
              <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">Total Leave Days</p>
            </div>
            <div className="border border-border dark:border-border p-3 rounded-lg">
              <span className="text-2xl font-extrabold text-foreground">{calendarSummary.employeesOnLeave}</span>
              <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">Employees On Leave</p>
            </div>
            <div className="border border-border dark:border-border p-3 rounded-lg">
              <span className="text-2xl font-extrabold text-foreground">{calendarSummary.pendingApprovals}</span>
              <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">Pending Approval</p>
            </div>
            <div className="border border-border dark:border-border p-3 rounded-lg">
              <span className="text-2xl font-extrabold text-foreground">{calendarSummary.onLeaveToday}</span>
              <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">On Leave Today</p>
            </div>
          </div>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg p-6 space-y-4">
          <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Leave Types</h3>
          <div className="space-y-3 text-sm font-semibold">
            {[
              { key: "annual", label: "Annual Leave", color: "bg-blue-500" },
              { key: "sick", label: "Sick Leave", color: "bg-rose-500" },
              { key: "casual", label: "Casual Leave", color: "bg-amber-500" },
              { key: "parental", label: "Parental Leave", color: "bg-purple-500" },
              { key: "pending", label: "Pending", color: "bg-orange-500" },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={cn("w-2.5 h-2.5 rounded-lg", item.color)} />
                  <span>{item.label}</span>
                </div>
                <span className="text-muted-foreground">
                  {calendarTypeBreakdown[item.key] ?? 0} days
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Upcoming Leaves</h3>
            <Button variant="ghost" className="h-auto p-0 text-[10px] font-bold text-primary" onClick={onViewHistory}>
              View all
            </Button>
          </div>
          <div className="space-y-4">
            {upcomingLeaves.length === 0 ? (
              <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold text-center py-2">No upcoming leave scheduled.</p>
            ) : (
              upcomingLeaves.map((req) => (
                <div key={req.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="w-7 h-7">
                      <AvatarImage src={req.userId.avatarUrl} />
                      <AvatarFallback className="text-[8px] font-bold">
                        {req.userId.firstName[0]}{req.userId.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-bold text-foreground dark:text-muted-foreground">
                        {req.userId.firstName} {req.userId.lastName}
                      </p>
                      <p className="text-[9px] text-muted-foreground font-semibold mt-0.5">
                        {req.status === "pending" ? "Pending · " : `${getLeaveTypeLabel(req.leaveType)} · `}
                        {format(new Date(req.startDate), "MMM d")}
                        {format(new Date(req.startDate), "MMM") !== format(new Date(req.endDate), "MMM") ||
                        format(new Date(req.startDate), "d") !== format(new Date(req.endDate), "d")
                          ? ` – ${format(new Date(req.endDate), "MMM d")}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  {req.status === "pending" ? (
                    <Badge className="bg-orange-500 text-white font-extrabold text-[9px] px-2 py-0.5 rounded-full">Pending</Badge>
                  ) : (
                    <Badge className="bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-extrabold text-[9px] px-2 py-0.5 rounded-full">
                      {req.totalDays > 5 ? "Long" : `${req.totalDays}d`}
                    </Badge>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>

        {canApprove && (
        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Needs Approval</h3>
              <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold mt-0.5">
                {pendingCount} request{pendingCount === 1 ? "" : "s"} awaiting review
              </p>
            </div>
            <Button variant="ghost" className="h-auto p-0 text-[10px] font-bold text-primary flex items-center gap-1" onClick={onViewApprovals}>
              Review all
              <ChevronRight size={10} />
            </Button>
          </div>
          <div className="space-y-4">
            {calendarPendingApprovals.length === 0 ? (
              <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold text-center py-2">No pending approvals.</p>
            ) : (
              calendarPendingApprovals.map((req) => (
                <div key={req.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2.5">
                    <Avatar className="w-7 h-7">
                      <AvatarImage src={req.userId.avatarUrl} />
                      <AvatarFallback className="text-[8px] font-bold">
                        {req.userId.firstName[0]}{req.userId.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-bold text-foreground dark:text-muted-foreground">
                        {req.userId.firstName} {req.userId.lastName}
                      </p>
                      <p className="text-[9px] text-muted-foreground font-semibold mt-0.5">
                        {getLeaveTypeLabel(req.leaveType)} · {req.totalDays} {req.totalDays === 1 ? "day" : "days"} · {format(new Date(req.startDate), "MMM d")}–{format(new Date(req.endDate), "MMM d")}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className="h-7 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold rounded-lg px-2 border-none"
                    onClick={() => onApprove(req.id)}
                  >
                    Approve
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>
        )}
      </div>
    </div>
  );
}
