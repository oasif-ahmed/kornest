import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { FileText, Search, ChevronLeft, ChevronRight, Paperclip } from "lucide-react";
import { format } from "date-fns";
import type { LeaveRequest } from "./leaveTypes";
import {
  getEmployeeSubtitle,
  getLeaveTypeBadgeColor,
  getLeaveTypeLabel,
  getRequestEmployee,
  getRequestUserId,
  getStatusBadge,
} from "./leaveUtils";

export interface LeaveRequestsPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function LeaveRequestsTable({
  requests,
  isLoading,
  isHRAdmin,
  isManager,
  localUserId,
  currentYear,
  scope,
  onScopeChange,
  statusFilter,
  onStatusFilterChange,
  search,
  onSearchChange,
  pagination,
  onPageChange,
  onCancelRequest,
  onRejectRequest,
  onSubmitDraft,
}: {
  requests: LeaveRequest[];
  isLoading?: boolean;
  isHRAdmin: boolean;
  isManager: boolean;
  localUserId?: string;
  currentYear: number;
  scope: "all" | "team" | "mine";
  onScopeChange: (scope: "all" | "team" | "mine") => void;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  pagination?: LeaveRequestsPagination | null;
  onPageChange: (page: number) => void;
  onCancelRequest: (id: string) => void;
  onRejectRequest: (id: string, employeeName: string) => void;
  onSubmitDraft?: (id: string) => void;
}) {
  const query = search.trim().toLowerCase();
  const filteredRequests = query
    ? requests.filter((req) => {
        const employee = getRequestEmployee(req);
        const haystack = `${employee.firstName} ${employee.lastName} ${req.leaveType} ${req.reason}`.toLowerCase();
        return haystack.includes(query);
      })
    : requests;

  return (
    <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden w-full">
      <CardHeader className="p-6 border-b border-border dark:border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <CardTitle className="text-md font-bold text-foreground">
            {isHRAdmin ? "Team Leave Requests" : "My Leave Requests"}
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground dark:text-muted-foreground font-semibold">
            {pagination ? `${pagination.total} request${pagination.total === 1 ? "" : "s"}` : `${filteredRequests.length} requests`}
            {isHRAdmin ? " across your organization" : ` this financial year (FY ${currentYear})`}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(isHRAdmin || isManager) && (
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
          )}
          <Select value={statusFilter} onValueChange={onStatusFilterChange}>
            <SelectTrigger className="h-8 w-32 text-sm font-semibold rounded-lg bg-card border-border dark:border-border">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
            <input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search requests..."
              className="pl-9 pr-4 py-1.5 text-sm border border-border dark:border-border bg-card rounded-lg focus:outline-none focus:ring-1 focus:ring-primary font-semibold w-48"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 w-full">
        <div className="overflow-x-auto w-full">
          <Table className="w-full">
            <TableHeader className="bg-muted dark:bg-background/50">
              <TableRow className="border-b border-border dark:border-border">
                {isHRAdmin && (
                  <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Employee</TableHead>
                )}
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Leave Type</TableHead>
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Date Range</TableHead>
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Duration</TableHead>
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Applied On</TableHead>
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Reviewed By</TableHead>
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Status</TableHead>
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Document</TableHead>
                <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={isHRAdmin ? 9 : 8} className="py-12 text-center text-muted-foreground text-sm font-semibold">
                    Loading requests...
                  </TableCell>
                </TableRow>
              ) : filteredRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={isHRAdmin ? 9 : 8} className="py-12 text-center text-muted-foreground dark:text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="w-8 h-8 text-muted-foreground" />
                      <span className="text-sm font-semibold">
                        {isHRAdmin ? "No team leave requests found" : "No leave requests found"}
                      </span>
                      <span className="text-sm">
                        {isHRAdmin
                          ? "Employee requests will appear here once submitted."
                          : "Submit your first request using Apply for Leave."}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredRequests.map((req: LeaveRequest) => {
                  const employee = getRequestEmployee(req);
                  const isFutureApproved =
                    req.status === "approved" && new Date(req.startDate) > new Date();
                  return (
                    <TableRow key={req.id} className="border-b border-border dark:border-border hover:bg-muted/50 dark:hover:bg-card/30">
                      {isHRAdmin && (
                        <TableCell className="py-4">
                          <div className="flex items-center gap-2">
                            <Avatar className="w-7 h-7 border border-border dark:border-border">
                              <AvatarImage src={employee.avatarUrl} alt={employee.firstName} />
                              <AvatarFallback className="text-[9px] font-bold">
                                {employee.firstName[0]}{employee.lastName[0]}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                              <span className="text-sm font-bold text-foreground dark:text-foreground">
                                {employee.firstName} {employee.lastName}
                              </span>
                              {getEmployeeSubtitle(employee) && (
                                <span className="text-[9px] text-muted-foreground font-semibold">
                                  {getEmployeeSubtitle(employee)}
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                      )}
                      <TableCell className="py-4">
                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${getLeaveTypeBadgeColor(req.leaveType)}`}>
                            {getLeaveTypeLabel(req.leaveType)}
                          </span>
                          <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold truncate max-w-[120px]">{req.reason}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-4 text-sm text-foreground dark:text-muted-foreground font-bold">
                        {format(new Date(req.startDate), "MMM d")} - {format(new Date(req.endDate), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="py-4 text-sm text-muted-foreground dark:text-muted-foreground font-bold">
                        {req.totalDays} {req.totalDays === 1 ? "day" : "days"}
                      </TableCell>
                      <TableCell className="py-4 text-sm text-muted-foreground dark:text-muted-foreground font-semibold">
                        {format(new Date(req.createdAt), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
                          {req.status === "pending"
                            ? "Awaiting review"
                            : req.approvedBy || "—"}
                        </span>
                      </TableCell>
                      <TableCell className="py-4">
                        {getStatusBadge(req.status)}
                      </TableCell>
                      <TableCell className="py-4">
                        {req.supportingDocumentUrl ? (
                          <a
                            href={req.supportingDocumentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-primary hover:underline"
                          >
                            <Paperclip className="w-3 h-3" />
                            View document
                          </a>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="py-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          {req.status === "draft" && getRequestUserId(req.userId) === localUserId && onSubmitDraft && (
                            <Button
                              onClick={() => onSubmitDraft(req.id)}
                              className="h-7 text-[10px] font-bold px-2.5 rounded-lg bg-primary text-white"
                            >
                              Submit
                            </Button>
                          )}
                          {(req.status === "pending" || req.status === "draft") &&
                            getRequestUserId(req.userId) === localUserId && (
                            <Button
                              variant="outline"
                              onClick={() => onCancelRequest(req.id)}
                              className="h-7 text-[10px] font-bold px-2.5 rounded-lg"
                            >
                              Cancel
                            </Button>
                          )}
                          {req.status === "pending" && isHRAdmin && (
                            <Button variant="outline" onClick={() => onRejectRequest(req.id, `${employee.firstName} ${employee.lastName}`)} className="h-7 text-[10px] font-bold px-2.5 rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-950 dark:hover:bg-rose-950/20">
                              Reject
                            </Button>
                          )}
                          {isFutureApproved && isHRAdmin && (
                            <Button
                              variant="outline"
                              onClick={() => onCancelRequest(req.id)}
                              className="h-7 text-[10px] font-bold px-2.5 rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-950 dark:hover:bg-rose-950/20"
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-t border-border dark:border-border">
            <span className="text-[11px] text-muted-foreground font-semibold">
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} total
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3 text-sm font-bold rounded-lg"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(pagination.page - 1)}
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3 text-sm font-bold rounded-lg"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
              >
                Next
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
