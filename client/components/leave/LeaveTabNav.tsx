import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { ChevronDown, MoreHorizontal } from "lucide-react";

export type LeaveTabId =
  | "dashboard"
  | "requests"
  | "calendar"
  | "history"
  | "balance"
  | "policies"
  | "assignments"
  | "approvals"
  | "reports"
  | "capacity"
  | "holidays"
  | "export";

type TabItem = {
  id: LeaveTabId;
  label: string;
  badge?: number;
};

const tabTriggerClass = (active: boolean) =>
  cn(
    "shrink-0 px-3.5 py-1.5 text-sm font-bold rounded-full transition-colors",
    active
      ? "bg-primary/10 text-primary"
      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
  );

export function LeaveTabNav({
  activeTab,
  onTabChange,
  isHRAdmin,
  isManager,
  requestsLabel,
  approvalsBadge = 0,
}: {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isHRAdmin: boolean;
  isManager: boolean;
  requestsLabel: string;
  approvalsBadge?: number;
}) {
  const primaryTabs: TabItem[] = [
    { id: "dashboard", label: "Dashboard" },
    { id: "requests", label: requestsLabel },
    { id: "calendar", label: "Calendar" },
    ...(isHRAdmin
      ? [{ id: "approvals" as const, label: "Approvals", badge: approvalsBadge }]
      : []),
    { id: "balance", label: "My Balance" },
    { id: "history", label: "History" },
  ];

  const moreTabs: TabItem[] = [
    { id: "policies", label: "Policies" },
    { id: "reports", label: "Reports" },
    ...(isHRAdmin || isManager ? [{ id: "capacity" as const, label: "Capacity" }] : []),
    ...(isHRAdmin
      ? [
          { id: "assignments" as const, label: "Assignments" },
          { id: "holidays" as const, label: "Holidays" },
          { id: "export" as const, label: "Export" },
        ]
      : []),
  ];

  const moreActive = moreTabs.some((t) => t.id === activeTab);
  const activeMoreLabel = moreTabs.find((t) => t.id === activeTab)?.label;

  return (
    <nav
      className="w-full rounded-xl border border-border bg-card p-1.5 shadow-sm"
      aria-label="Leave sections"
    >
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-thin">
        {primaryTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={cn(tabTriggerClass(activeTab === tab.id), "relative")}
          >
            {tab.label}
            {!!tab.badge && tab.badge > 0 && (
              <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                {tab.badge > 99 ? "99+" : tab.badge}
              </span>
            )}
          </button>
        ))}

        {moreTabs.length > 0 && (
          <>
            <div className="mx-1 hidden h-5 w-px shrink-0 bg-border sm:block" aria-hidden />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  className={cn(
                    tabTriggerClass(moreActive),
                    "h-auto gap-1.5 hover:bg-muted/60 data-[state=open]:bg-muted/60"
                  )}
                >
                  <MoreHorizontal className="size-3.5 opacity-70" />
                  <span>{moreActive ? activeMoreLabel : "More"}</span>
                  <ChevronDown className="size-3.5 opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {isHRAdmin ? "HR tools" : "More"}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {moreTabs.map((tab) => (
                  <DropdownMenuItem
                    key={tab.id}
                    onClick={() => onTabChange(tab.id)}
                    className={cn(
                      "font-semibold cursor-pointer",
                      activeTab === tab.id && "bg-primary/10 text-primary"
                    )}
                  >
                    {tab.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </nav>
  );
}
