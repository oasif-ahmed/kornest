import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, UserPlus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LeavePolicyItem } from "./leaveTypes";
import {
  POLICY_CATEGORY_LABELS,
  POLICY_USAGE_BAR_COLORS,
  getApprovalLabel,
  getCarryOverLabel,
  getPolicyIcon,
  getPolicyIconStyles,
} from "./leaveUtils";

export function LeavePolicies({
  isHRAdmin,
  policiesData,
  policiesLoading,
  reportsYear,
  onOpenCreatePolicy,
  onOpenAssignPolicy,
  onEditPolicy,
  onDeletePolicy,
}: {
  isHRAdmin: boolean;
  policiesData: any;
  policiesLoading: boolean;
  reportsYear: number;
  onOpenCreatePolicy: () => void;
  onOpenAssignPolicy: () => void;
  onEditPolicy: (policy: LeavePolicyItem) => void;
  onDeletePolicy: (policy: LeavePolicyItem) => void;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 w-full">
      <div className="lg:col-span-3 space-y-6">
        {isHRAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={onOpenCreatePolicy}
              className="h-9 bg-primary hover:bg-primary text-white font-bold text-sm px-4 rounded-lg border-none"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Policy
            </Button>
            <Button
              onClick={onOpenAssignPolicy}
              variant="outline"
              className="h-9 font-bold text-sm px-4 rounded-lg border-border dark:border-border"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Assign to Employees
            </Button>
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card border-border dark:border-border p-5 rounded-lg shadow-sm">
            <span className="text-2xl font-extrabold text-foreground">
              {policiesData?.summary?.totalPolicyTypes ?? 0}
            </span>
            <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">Total policy types</p>
          </Card>
          <Card className="bg-card border-border dark:border-border p-5 rounded-lg shadow-sm">
            <span className="text-2xl font-extrabold text-foreground">
              {policiesData?.summary?.totalEntitlementDays ?? 0}
            </span>
            <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">Total entitlement days</p>
          </Card>
          <Card className="bg-card border-border dark:border-border p-5 rounded-lg shadow-sm">
            <span className="text-2xl font-extrabold text-foreground">
              {policiesData?.summary?.carryOverPolicies ?? 0}
            </span>
            <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">Policies with carry-over</p>
          </Card>
          <Card className="bg-card border-border dark:border-border p-5 rounded-lg shadow-sm">
            <span className="text-2xl font-extrabold text-foreground">
              {policiesData?.summary?.requireApproval ?? 0}
            </span>
            <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-bold uppercase tracking-wider mt-1">Require approval</p>
          </Card>
        </div>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden p-6 space-y-6">
          {policiesLoading ? (
            <div className="py-16 text-center text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
              Loading leave policies...
            </div>
          ) : (policiesData?.policies?.length ?? 0) === 0 ? (
            <div className="py-16 text-center text-muted-foreground dark:text-muted-foreground text-sm font-semibold">
              No leave policies configured for this organization yet.
            </div>
          ) : (
            policiesData.policies.map((policy: LeavePolicyItem) => {
              const PolicyIcon = getPolicyIcon(policy.key);
              return (
                <div key={policy.id} className="border border-border dark:border-border p-5 rounded-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", getPolicyIconStyles(policy.key))}>
                        <PolicyIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-foreground">{policy.label}</h4>
                          <Badge variant="outline" className="text-[9px] font-bold px-2 py-0.5 rounded-full border-border dark:border-border">
                            {POLICY_CATEGORY_LABELS[policy.category] ?? "Other"} type
                          </Badge>
                        </div>
                        <p className="text-[10px] text-muted-foreground font-semibold mt-0.5">{policy.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-full",
                        policy.isActive ? "bg-emerald-500 text-white" : "bg-muted-foreground text-white"
                      )}>
                        {policy.isActive ? "Active" : "Inactive"}
                      </Badge>
                      {isHRAdmin && (
                        <>
                          <Button
                            variant="outline"
                            className="h-7 text-[10px] font-bold px-2.5 rounded-lg border-border dark:border-border"
                            onClick={() => onEditPolicy(policy)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            className="h-7 text-[10px] font-bold px-2.5 rounded-lg border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900"
                            onClick={() => onDeletePolicy(policy)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 border-t border-border/50 dark:border-border/80 pt-4 text-sm font-semibold">
                    <div>
                      <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold uppercase">Entitlement</p>
                      <p className="text-foreground dark:text-foreground font-extrabold mt-1">{policy.totalDays} days / yr</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold uppercase">Carry Over</p>
                      <p className="text-foreground dark:text-foreground font-extrabold mt-1">{getCarryOverLabel(policy.carryOverDays)}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-muted-foreground dark:text-muted-foreground font-bold uppercase">Approval</p>
                      <p className="text-foreground dark:text-foreground font-extrabold mt-1">{getApprovalLabel(policy.approvalType)}</p>
                    </div>
                  </div>
                  {policy.rules.length > 0 && (
                    <ul className="list-disc list-inside text-[11px] text-muted-foreground dark:text-muted-foreground space-y-1 font-semibold border-t border-border/50 dark:border-border/80 pt-3">
                      {policy.rules.map((rule) => (
                        <li key={rule}>{rule}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })
          )}
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden p-6 space-y-4">
          <div>
            <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">Entitlement by Role</h3>
            <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold mt-1">
              Reference tiers derived from your org policy defaults
            </p>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted dark:bg-background/40">
                <TableRow className="border-b border-border dark:border-border">
                  <TableHead className="font-bold text-muted-foreground text-[10px] py-2 h-auto">Role</TableHead>
                  <TableHead className="font-bold text-muted-foreground text-[10px] py-2 h-auto">Annual</TableHead>
                  <TableHead className="font-bold text-muted-foreground text-[10px] py-2 h-auto">Sick</TableHead>
                  <TableHead className="font-bold text-muted-foreground text-[10px] py-2 h-auto text-right">Casual</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="text-sm font-semibold text-muted-foreground dark:text-muted-foreground">
                {(policiesData?.roleTiers ?? []).map((tier: { role: string; annual: number; sick: number; casual: number }, index: number) => (
                  <TableRow key={tier.role} className={index === (policiesData?.roleTiers?.length ?? 0) - 1 ? "border-none" : "border-b border-border dark:border-border/80"}>
                    <TableCell className="py-2.5">{tier.role}</TableCell>
                    <TableCell className="py-2.5 font-bold">{tier.annual}</TableCell>
                    <TableCell className="py-2.5">{tier.sick}</TableCell>
                    <TableCell className="py-2.5 text-right">{tier.casual}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden p-6 space-y-4">
          <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider">
            Policy Usage (FY {policiesData?.year ?? reportsYear})
          </h3>
          <div className="space-y-4">
            {(policiesData?.usage ?? []).map((item: { key: string; label: string; daysUsed: number; percentage: number }) => (
              <div key={item.key}>
                <div className="flex justify-between text-sm font-semibold text-muted-foreground dark:text-muted-foreground mb-1">
                  <span>{item.label.replace(" Leave", "")}</span>
                  <span className="text-foreground dark:text-foreground">{item.daysUsed}d</span>
                </div>
                <div className="h-2 w-full bg-muted dark:bg-card rounded-lg overflow-hidden">
                  <div
                    className={cn("h-full rounded-lg transition-all", POLICY_USAGE_BAR_COLORS[item.key] ?? "bg-muted")}
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
            {(policiesData?.usage ?? []).every((item: { daysUsed: number }) => item.daysUsed === 0) && (
              <p className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold text-center py-4">
                No approved leave usage recorded yet this year.
              </p>
            )}
          </div>
        </Card>

        <Card className="bg-card border-border dark:border-border shadow-sm rounded-lg overflow-hidden p-6 space-y-4">
          <h3 className="text-sm font-extrabold text-foreground uppercase tracking-wider border-b border-border dark:border-border pb-2">
            Application Rules
          </h3>
          <div className="space-y-4 text-sm font-semibold">
            {(policiesData?.applicationRules ?? []).map((rule: { title: string; description: string }) => (
              <div key={rule.title} className="flex items-start gap-2.5">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <div>
                  <p className="text-foreground dark:text-muted-foreground font-bold">{rule.title}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{rule.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
