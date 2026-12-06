import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { CheckCircle2, Paperclip } from "lucide-react";
import { format } from "date-fns";
import type { LeaveRequest } from "./leaveTypes";
import { getEmployeeSubtitle, getLeaveTypeBadgeColor, getLeaveTypeLabel, getRequestEmployee } from "./leaveUtils";

export interface DelegateFormState {
  delegateApproverId: string;
  delegateStartDate: string;
  delegateEndDate: string;
}

export interface DelegateMember {
  id: string;
  firstName: string;
  lastName: string;
}

export function LeaveApprovals({
  approvalsList,
  onApprove,
  onReject,
  onBulkApprove,
  delegateForm,
  onDelegateFormChange,
  delegateMembers,
  currentDelegate,
  onSaveDelegation,
  onClearDelegation,
  isSavingDelegation,
  canApprove = false,
}: {
  approvalsList: LeaveRequest[];
  onApprove: (requestId: string) => void;
  onReject: (requestId: string, employeeName: string) => void;
  onBulkApprove: () => void;
  delegateForm: DelegateFormState;
  onDelegateFormChange: (form: DelegateFormState) => void;
  delegateMembers: DelegateMember[];
  currentDelegate?: { firstName: string; lastName: string } | null;
  onSaveDelegation: () => void;
  onClearDelegation: () => void;
  isSavingDelegation: boolean;
  canApprove?: boolean;
}) {
  return (
    <div className="space-y-6 w-full">
      <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden w-full">
        <CardHeader className="p-6 border-b border-border dark:border-border flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-lg font-bold text-foreground">Leave Approvals</CardTitle>
            <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-semibold mt-1">
              Manage requests waiting for your review.
            </CardDescription>
          </div>
          {canApprove && (
            <Button onClick={onBulkApprove} className="bg-primary hover:bg-primary text-white font-bold text-sm px-4 h-9 rounded-lg border-none shadow-md shadow-primary/10">
              Bulk Approve
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0 w-full">
          {approvalsList.length === 0 ? (
            <div className="p-16 text-center text-muted-foreground dark:text-muted-foreground flex flex-col items-center gap-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500" />
              <span className="font-bold text-base">No pending approvals!</span>
              <span className="text-sm">There are no leave requests currently awaiting your approval.</span>
            </div>
          ) : (
            <div className="overflow-x-auto w-full">
              <Table className="w-full">
                <TableHeader className="bg-muted dark:bg-background/50">
                  <TableRow className="border-b border-border dark:border-border">
                    <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Employee</TableHead>
                    <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Leave Type</TableHead>
                    <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Dates</TableHead>
                    <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Total Days</TableHead>
                    <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Reason/Notes</TableHead>
                    <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm">Document</TableHead>
                    {canApprove && (
                      <TableHead className="font-bold text-muted-foreground dark:text-muted-foreground text-sm text-right">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {approvalsList.map((req: LeaveRequest) => {
                    const employee = getRequestEmployee(req);
                    return (
                      <TableRow key={req.id} className="border-b border-border dark:border-border hover:bg-muted/50 dark:hover:bg-card/30">
                        <TableCell className="py-4">
                          <div className="flex items-center gap-3">
                            <Avatar className="w-10 h-10 border border-border dark:border-border">
                              <AvatarImage src={employee.avatarUrl} alt={employee.firstName} />
                              <AvatarFallback className="text-sm font-bold bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary">
                                {employee.firstName[0]}{employee.lastName[0]}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                              <span className="text-sm font-bold text-foreground dark:text-foreground">{employee.firstName} {employee.lastName}</span>
                              {getEmployeeSubtitle(employee) && (
                                <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-0.5">
                                  {getEmployeeSubtitle(employee)}
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${getLeaveTypeBadgeColor(req.leaveType)}`}>
                            {getLeaveTypeLabel(req.leaveType)}
                          </span>
                        </TableCell>
                        <TableCell className="py-4 text-sm text-muted-foreground dark:text-muted-foreground font-semibold">
                          {format(new Date(req.startDate), "MMM d, yyyy")} - {format(new Date(req.endDate), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="py-4 text-sm font-bold text-foreground dark:text-foreground">
                          {req.totalDays} {req.totalDays === 1 ? "day" : "days"}
                        </TableCell>
                        <TableCell className="py-4 text-sm text-muted-foreground dark:text-muted-foreground font-medium max-w-xs truncate" title={req.reason}>
                          {req.reason}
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
                              View
                            </a>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        {canApprove && (
                        <TableCell className="py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              onClick={() => onApprove(req.id)}
                              className="h-8 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm px-3 rounded-lg border-none"
                            >
                              Approve
                            </Button>
                            <Button
                              onClick={() => onReject(req.id, `${employee.firstName} ${employee.lastName}`)}
                              className="h-8 bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm px-3 rounded-lg border-none"
                            >
                              Reject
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

      {canApprove && (
      <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden">
        <CardHeader className="p-6 border-b border-border dark:border-border">
          <CardTitle className="text-md font-bold text-foreground">Approval delegation</CardTitle>
          <CardDescription className="text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
            Route your pending leave approvals to a colleague while you're away.
            {currentDelegate && (
              <span className="block mt-1 text-foreground font-bold">
                Currently delegated to {currentDelegate.firstName} {currentDelegate.lastName}
              </span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Delegate to</Label>
              <Select
                value={delegateForm.delegateApproverId}
                onValueChange={(value) => onDelegateFormChange({ ...delegateForm, delegateApproverId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a colleague" />
                </SelectTrigger>
                <SelectContent>
                  {delegateMembers.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.firstName} {member.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Start date</Label>
              <Input
                type="date"
                value={delegateForm.delegateStartDate}
                onChange={(e) => onDelegateFormChange({ ...delegateForm, delegateStartDate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>End date</Label>
              <Input
                type="date"
                value={delegateForm.delegateEndDate}
                onChange={(e) => onDelegateFormChange({ ...delegateForm, delegateEndDate: e.target.value })}
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={onClearDelegation} disabled={isSavingDelegation}>
              Clear
            </Button>
            <Button
              onClick={onSaveDelegation}
              disabled={isSavingDelegation || !delegateForm.delegateApproverId}
              className="bg-primary hover:bg-primary text-white"
            >
              {isSavingDelegation ? "Saving..." : "Save delegation"}
            </Button>
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
