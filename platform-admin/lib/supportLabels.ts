import type {
  SupportCategoryId,
  SupportTicketPriority,
  SupportTicketStatus,
} from "@shared/support";
import { SUPPORT_CATEGORIES } from "@shared/supportContent";

export const TICKET_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting on customer",
  resolved: "Resolved",
  closed: "Closed",
};

export const TICKET_PRIORITY_LABELS: Record<SupportTicketPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export function categoryLabel(id: SupportCategoryId): string {
  return SUPPORT_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export function statusBadgeClass(status: SupportTicketStatus): string {
  switch (status) {
    case "open":
      return "border-primary/30 bg-primary/10 text-primary";
    case "in_progress":
      return "border-primary/40 bg-primary/15 text-primary";
    case "waiting":
      return "border-warning/35 bg-warning/10 text-warning";
    case "resolved":
      return "border-success/30 bg-success/10 text-success";
    case "closed":
      return "border-border/50 bg-muted/60 text-muted-foreground";
    default:
      return "";
  }
}

export function priorityBadgeClass(priority: SupportTicketPriority): string {
  switch (priority) {
    case "urgent":
      return "border-destructive/35 bg-destructive/10 text-destructive";
    case "high":
      return "border-warning/35 bg-warning/10 text-warning";
    case "normal":
      return "border-primary/20 bg-primary/5 text-primary/90";
    case "low":
      return "border-border/50 bg-muted/50 text-muted-foreground";
    default:
      return "";
  }
}
