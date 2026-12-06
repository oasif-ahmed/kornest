import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { CalendarDays, Clock, Users, Building2, CheckCircle2, Check, X, Info } from "lucide-react";
import { format } from "date-fns";
import type { LeaveRequest } from "./leaveTypes";
import { getEmployeeSubtitle, getLeaveTypeBadgeColor, getLeaveTypeLabel, getRequestEmployee, getStatusBadge } from "./leaveUtils";

export function LeaveDashboard({
  statsData,
  isHRAdmin,
  lowBalanceData,
  dashboardPendingList,
  approvedRequests,
  balanceCards = [],
  onApprove,
  onReject,
  onBulkApprove,
  showScopeToggle,
  scope,
  onScopeChange,
}: {
  statsData: any;
  isHRAdmin: boolean;
  lowBalanceData: any;
  dashboardPendingList: LeaveRequest[];
  approvedRequests: LeaveRequest[];
  balanceCards?: Array<{
    key: string;
    label: string;
    category: string;
    total: number;
    used: number;
    remaining: number;
  }>;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string, employeeName: string) => void;
  onBulkApprove: () => void;
  showScopeToggle: boolean;
  scope: "all" | "team" | "mine";
  onScopeChange: (scope: "all" | "team" | "mine") => void;
}) {
  return (
    <div className="space-y-8">
      {showScopeToggle && (
        <div className="flex justify-end">
          <Select value={scope} onValueChange={(v) => onScopeChange(v as "all" | "team" | "mine")}>
            <SelectTrigger className="h-8 w-32 text-sm font-semibold rounded-lg bg-card border-border dark:border-border">
              <SelectValue placeholder="Scope" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="team">My team</SelectItem>
              <SelectItem value="mine">Mine</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden hover:shadow-md transition-shadow">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Total Requests This Month</p>
              <h3 className="text-3xl font-extrabold text-foreground">{statsData?.totalRequestsThisMonth || 0}</h3>
              {typeof statsData?.monthOverMonthDelta === "number" && (
                <span
                  className={`text-[11px] font-semibold flex items-center gap-1 mt-1 ${
                    statsData.monthOverMonthDelta >= 0 ? "text-emerald-500" : "text-rose-500"
                  }`}
                >
                  {statsData.monthOverMonthDelta >= 0 ? "+" : ""}
                  {statsData.monthOverMonthDelta} from last month
                </span>
              )}
            </div>
            <div className="w-12 h-12 bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary rounded-lg flex items-center justify-center">
              <CalendarDays className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden hover:shadow-md transition-shadow">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Pending Approvals</p>
              <h3 className="text-3xl font-extrabold text-foreground">{statsData?.pendingApprovalsCount || 0}</h3>
              <span className="text-[11px] font-semibold text-muted-foreground dark:text-muted-foreground flex items-center gap-1 mt-1">
                Requires HR action today
              </span>
            </div>
            <div className="w-12 h-12 bg-amber-50 dark:bg-amber-950/30 text-amber-500 dark:text-amber-400 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden hover:shadow-md transition-shadow">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Currently On Leave</p>
              <h3 className="text-3xl font-extrabold text-foreground">{statsData?.currentlyOnLeaveCount || 0}</h3>
              <span className="text-[11px] font-semibold text-muted-foreground dark:text-muted-foreground flex items-center gap-1 mt-1">
                Across departments
              </span>
            </div>
            <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500 dark:text-emerald-400 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden hover:shadow-md transition-shadow">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground uppercase tracking-wider mb-1">Leave Days Used (Org)</p>
              <h3 className="text-3xl font-extrabold text-foreground">{statsData?.leaveDaysUsedOrg || 0}</h3>
              <span className="text-[11px] font-semibold text-muted-foreground dark:text-muted-foreground flex items-center gap-1 mt-1">
                Of total days available
              </span>
            </div>
            <div className="w-12 h-12 bg-blue-50 dark:bg-blue-950/30 text-blue-500 dark:text-blue-400 rounded-lg flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {isHRAdmin && (lowBalanceData?.alerts?.length ?? 0) > 0 && (
        <Card className="bg-card border-amber-200 dark:border-amber-900/50 shadow-sm rounded-lg overflow-hidden">
          <CardHeader className="p-6 border-b border-border dark:border-border">
            <CardTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              Low Leave Balance Alerts
              <Badge className="bg-amber-500 text-white font-bold text-[10px] px-2 py-0.5 rounded-full">
                {lowBalanceData.alerts.length}
              </Badge>
            </CardTitle>
            <CardDescription className="text-muted-foreground text-sm font-semibold">
              Employees with {lowBalanceData.threshold} or fewer days remaining
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted dark:bg-background/50">
                  <TableRow>
                    <TableHead className="font-bold text-sm">Employee</TableHead>
                    <TableHead className="font-bold text-sm">Department</TableHead>
                    <TableHead className="font-bold text-sm">Leave Type</TableHead>
                    <TableHead className="font-bold text-sm text-right">Remaining</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowBalanceData.alerts.slice(0, 8).map((alert: {
                    userId: string;
                    firstName: string;
                    lastName: string;
                    department: string;
                    leaveType: string;
                    remaining: number;
                    total: number;
                  }) => (
                    <TableRow key={`${alert.userId}-${alert.leaveType}`}>
                      <TableCell className="py-3 font-bold text-sm">
                        {alert.firstName} {alert.lastName}
                      </TableCell>
                      <TableCell className="py-3 text-sm text-muted-foreground">
                        {alert.department || "—"}
                      </TableCell>
                      <TableCell className="py-3 text-sm capitalize">{getLeaveTypeLabel(alert.leaveType)}</TableCell>
                      <TableCell className="py-3 text-sm font-bold text-right">
                        {alert.remaining} / {alert.total}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Grid content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Pending Leave Requests */}
          <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
            <CardHeader className="p-6 border-b border-border dark:border-border flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold text-foreground flex items-center gap-2">
                  Pending Leave Requests
                  <Badge className="bg-orange-500 text-white font-bold text-[10px] px-2 py-0.5 rounded-full">{dashboardPendingList.length} pending</Badge>
                </CardTitle>
                <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
                  {isHRAdmin
                    ? "Review and act on employee leave applications waiting for approval."
                    : "Track your leave applications waiting for manager approval."}
                </CardDescription>
              </div>
              {isHRAdmin && (
                <Button onClick={onBulkApprove} variant="outline" className="border-border dark:border-border bg-card text-primary dark:text-primary hover:bg-primary/10 dark:hover:bg-primary/10 text-sm font-bold px-3 py-1.5 h-auto rounded-lg">
                  Bulk Approve
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {dashboardPendingList.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground dark:text-muted-foreground flex flex-col items-center gap-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                  <span className="font-semibold text-sm">All caught up!</span>
                  <span className="text-sm font-semibold">No pending leave requests require review.</span>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted dark:bg-background/50">
                      <TableRow className="border-b border-border dark:border-border">
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Employee</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Leave Type</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">From</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">To</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Days</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Status</TableHead>
                        {isHRAdmin && (
                          <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm text-right">Actions</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dashboardPendingList.map((req: LeaveRequest) => {
                        const employee = getRequestEmployee(req);
                        return (
                          <TableRow key={req.id} className="border-b border-border dark:border-border hover:bg-muted/50 dark:hover:bg-card/30">
                            <TableCell className="py-3.5">
                              <div className="flex items-center gap-3">
                                <Avatar className="w-9 h-9 border border-border dark:border-border">
                                  <AvatarImage src={employee.avatarUrl} alt={employee.firstName} />
                                  <AvatarFallback className="text-sm font-bold bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary">
                                    {employee.firstName[0]}{employee.lastName[0]}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex flex-col min-w-0">
                                  <span className="text-sm font-bold text-foreground dark:text-foreground">{employee.firstName} {employee.lastName}</span>
                                  {getEmployeeSubtitle(employee) && (
                                    <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold truncate">
                                      {getEmployeeSubtitle(employee)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="py-3.5">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${getLeaveTypeBadgeColor(req.leaveType)}`}>
                                {getLeaveTypeLabel(req.leaveType)}
                              </span>
                            </TableCell>
                            <TableCell className="py-3.5 text-sm text-muted-foreground dark:text-muted-foreground font-medium">
                              {format(new Date(req.startDate), "MMM d")}
                            </TableCell>
                            <TableCell className="py-3.5 text-sm text-muted-foreground dark:text-muted-foreground font-medium">
                              {format(new Date(req.endDate), "MMM d")}
                            </TableCell>
                            <TableCell className="py-3.5 text-sm font-bold text-foreground dark:text-foreground">
                              {req.totalDays}
                            </TableCell>
                            <TableCell className="py-3.5">
                              {getStatusBadge(req.status)}
                            </TableCell>
                            {isHRAdmin && (
                              <TableCell className="py-3.5 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    onClick={() => onApprove(req.id)}
                                    size="icon"
                                    className="h-7 w-7 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg border-none transition-colors"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button
                                    onClick={() => onReject(req.id, `${employee.firstName} ${employee.lastName}`)}
                                    size="icon"
                                    className="h-7 w-7 bg-rose-500 hover:bg-rose-600 text-white rounded-lg border-none transition-colors"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Approved Requests */}
          <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
            <CardHeader className="p-6 border-b border-border dark:border-border">
              <CardTitle className="text-lg font-bold text-foreground">Recent Approved Requests</CardTitle>
              <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
                Leave approved this month for reference.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {approvedRequests.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground dark:text-muted-foreground text-sm font-medium">
                  No approved leave requests to show.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted dark:bg-background/50">
                      <TableRow className="border-b border-border dark:border-border">
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Employee</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Leave Type</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Duration</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Days</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Status</TableHead>
                        <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm text-right">Approved By</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {approvedRequests.map((req: LeaveRequest) => (
                        <TableRow key={req.id} className="border-b border-border dark:border-border hover:bg-muted/50 dark:hover:bg-card/30">
                          <TableCell className="py-3.5">
                            <div className="flex items-center gap-3">
                              <Avatar className="w-9 h-9 border border-border dark:border-border">
                                <AvatarImage src={req.userId.avatarUrl} alt={req.userId.firstName} />
                                <AvatarFallback className="text-sm font-bold bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary">
                                  {req.userId.firstName[0]}{req.userId.lastName[0]}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex flex-col min-w-0">
                                <span className="text-sm font-bold text-foreground dark:text-foreground">{req.userId.firstName} {req.userId.lastName}</span>
                                {getEmployeeSubtitle(req.userId) && (
                                  <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold truncate">
                                    {getEmployeeSubtitle(req.userId)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-3.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${getLeaveTypeBadgeColor(req.leaveType)}`}>
                              {getLeaveTypeLabel(req.leaveType)}
                            </span>
                          </TableCell>
                          <TableCell className="py-3.5 text-sm text-muted-foreground dark:text-muted-foreground font-medium">
                            {format(new Date(req.startDate), "MMM d")} - {format(new Date(req.endDate), "MMM d")}
                          </TableCell>
                          <TableCell className="py-3.5 text-sm font-bold text-foreground dark:text-foreground">
                            {req.totalDays}
                          </TableCell>
                          <TableCell className="py-3.5">
                            {getStatusBadge(req.status)}
                          </TableCell>
                          <TableCell className="py-3.5 text-sm font-bold text-muted-foreground dark:text-muted-foreground text-right">
                            {req.approvedBy || "HR Admin"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* On Leave Today */}
          <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
            <CardHeader className="p-6 pb-4 flex flex-row items-center justify-between border-b border-border dark:border-border">
              <div>
                <CardTitle className="text-md font-bold text-foreground">On Leave Today</CardTitle>
                <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
                  Employees currently absent — {format(new Date(), "MMMM d, yyyy")}
                </CardDescription>
              </div>
              {statsData?.onLeaveToday?.length > 0 && (
                <Badge className="bg-orange-500 text-white font-bold text-[10px] px-2 py-0.5 rounded-full">
                  {statsData.onLeaveToday.length} out
                </Badge>
              )}
            </CardHeader>
            <CardContent className="p-4 divide-y divide-border/50 dark:divide-border/50">
              {(!statsData?.onLeaveToday || statsData.onLeaveToday.length === 0) ? (
                <p className="text-center text-muted-foreground dark:text-muted-foreground text-sm font-semibold py-4">Everyone is present today.</p>
              ) : (
                statsData.onLeaveToday.map((absent: any) => (
                  <div key={absent.id} className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-3">
                      <Avatar className="w-9 h-9 border border-border dark:border-border">
                        <AvatarImage src={absent.avatarUrl} alt={absent.firstName} />
                        <AvatarFallback className="text-sm font-bold bg-muted dark:bg-card text-muted-foreground dark:text-muted-foreground">
                          {absent.firstName[0]}{absent.lastName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-foreground dark:text-foreground">{absent.firstName} {absent.lastName}</span>
                        <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">
                          {getLeaveTypeLabel(absent.leaveType)} Leave — Returns {format(new Date(absent.endDate), "MMM d")}
                        </span>
                      </div>
                    </div>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full capitalize ${getLeaveTypeBadgeColor(absent.leaveType)}`}>
                      {absent.leaveType}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Policies summary widget — only policies assigned to this employee */}
          <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
            <CardHeader className="p-6 pb-2 border-b border-border dark:border-border">
              <CardTitle className="text-md font-bold text-foreground">My Leave Policies</CardTitle>
              <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
                Policies assigned to you for this fiscal year
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              {balanceCards.length === 0 ? (
                <p className="text-sm text-muted-foreground font-semibold">
                  No leave policies assigned yet. Ask HR to assign policies under Assignments.
                </p>
              ) : (
                balanceCards.map((card) => (
                  <div key={card.key} className="flex items-start justify-between gap-4">
                    <div className="space-y-0.5">
                      <h4 className="text-sm font-bold text-foreground dark:text-foreground">{card.label}</h4>
                      <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold leading-relaxed">
                        {card.used} used · {card.remaining} remaining
                      </p>
                    </div>
                    <Badge className="bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary border border-primary/20 dark:border-primary/20 font-extrabold text-[10px] px-2.5 py-0.5 rounded-full h-fit shrink-0">
                      {card.total} days
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Need to Know block */}
          <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden p-6 space-y-4">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <Info className="w-4 h-4 text-primary" />
              Need to Know
            </h3>
            <div className="space-y-4 text-sm font-semibold">
              {balanceCards.length > 0 ? (
                balanceCards.slice(0, 3).map((card) => (
                  <div key={card.key} className="flex items-start gap-2.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                    <div>
                      <p className="text-foreground dark:text-muted-foreground font-bold">{card.label}</p>
                      <p className="text-[10px] text-muted-foreground dark:text-muted-foreground mt-0.5">
                        {card.total} days assigned · {card.remaining} remaining
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[10px] text-muted-foreground dark:text-muted-foreground">
                  No leave policies assigned to you yet.
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
