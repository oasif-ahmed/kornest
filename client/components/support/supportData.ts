import type {
  SupportArticle,
  SupportCategoryId,
  SupportTicketPriority,
  SupportTicketStatus,
} from "@shared/support";
import {
  FAQ_FILTER_CATEGORIES,
  POPULAR_TOPICS,
  SUPPORT_ARTICLES,
  SUPPORT_CATEGORIES,
} from "@shared/supportContent";
import { BRAND_EMAIL } from "@shared/brand";

export {
  FAQ_FILTER_CATEGORIES,
  POPULAR_TOPICS,
  SUPPORT_ARTICLES,
  SUPPORT_CATEGORIES,
} from "@shared/supportContent";

export const SUPPORT_CONTACT_EMAIL = BRAND_EMAIL.support;

export const TICKET_STATUS_LABELS: Record<SupportTicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Action needed",
  resolved: "Resolved",
  closed: "Closed",
};

export const TICKET_PRIORITY_LABELS: Record<SupportTicketPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export const TICKET_PRIORITY_HINTS: Record<SupportTicketPriority, string> = {
  low: "General question — reply within a few days is fine",
  normal: "Standard issue affecting day-to-day work",
  high: "Blocking important work for your team",
  urgent: "Production outage or security-sensitive issue",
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

export function filterArticles(
  articles: SupportArticle[],
  query: string,
  categoryId: SupportCategoryId | "all"
): SupportArticle[] {
  const q = query.trim().toLowerCase();
  return articles.filter((article) => {
    if (categoryId !== "all" && article.categoryId !== categoryId) return false;
    if (!q) return true;
    return (
      article.title.toLowerCase().includes(q) ||
      article.summary.toLowerCase().includes(q)
    );
  });
}

export function searchArticlesTypeahead(
  articles: SupportArticle[],
  query: string,
  limit = 6
): SupportArticle[] {
  const q = query.trim().toLowerCase();
  if (q.length < 1) return [];
  return articles
    .filter(
      (a) =>
        a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q)
    )
    .slice(0, limit);
}
