/**
 * Support Center shared types.
 * Client UI and API handlers share these shapes.
 */

export type SupportTicketStatus = "open" | "in_progress" | "waiting" | "resolved" | "closed";

export type SupportTicketPriority = "low" | "normal" | "high" | "urgent";

export type SupportCategoryId =
  | "account"
  | "billing"
  | "api"
  | "security"
  | "workspace"
  | "other";

export interface SupportCategory {
  id: SupportCategoryId;
  label: string;
  description: string;
}

export interface SupportArticle {
  id: string;
  categoryId: SupportCategoryId;
  title: string;
  summary: string;
  /** Optional deep-link when help content is hosted elsewhere */
  href?: string;
}

export interface SupportTicketMessage {
  id: string;
  author: "user" | "agent" | "system";
  authorName: string;
  body: string;
  createdAt: string;
  attachments?: SupportTicketAttachment[];
}

export interface SupportTicketAttachment {
  name: string;
  url: string;
  fileId?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface SupportTicket {
  id: string;
  /** Org-scoped human-readable ticket number (shown as #1042). */
  number: number;
  subject: string;
  categoryId: SupportCategoryId;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  description: string;
  createdAt: string;
  updatedAt: string;
  messages?: SupportTicketMessage[];
  attachments?: SupportTicketAttachment[];
}

export interface CreateSupportTicketInput {
  subject: string;
  categoryId: SupportCategoryId;
  priority: SupportTicketPriority;
  description: string;
  /** Files already uploaded via POST /api/upload */
  attachments?: SupportTicketAttachment[];
}

export interface CreateSupportTicketReplyInput {
  body: string;
  /** Files already uploaded via POST /api/upload */
  attachments?: SupportTicketAttachment[];
}

export interface SupportSystemStatus {
  status: "operational" | "degraded" | "outage";
  label: string;
  updatedAt: string;
}

/** Platform admin — extended ticket with org/user context */
export interface PlatformSupportTicketListItem extends SupportTicket {
  organizationId: string;
  organizationName: string;
  userId: string;
  userEmail: string;
  userName: string;
}

export interface PlatformSupportStats {
  total: number;
  open: number;
  byStatus: Record<string, number>;
  urgentOpen: number;
  articleCount: number;
  publishedArticleCount: number;
}

export interface PlatformSupportArticle {
  id: string;
  categoryId: SupportCategoryId;
  title: string;
  summary: string;
  href: string;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
