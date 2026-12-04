export type NotificationType =
  | "task_assigned"
  | "task_updated"
  | "task_comment"
  | "leave_submitted"
  | "leave_approved"
  | "leave_rejected"
  | "leave_pending"
  | "leave_cancelled"
  | "notice_published"
  | "notice_ack_required"
  | "notice_ack_reminder"
  | "chat_dm"
  | "chat_channel"
  | "meeting_invite"
  | "meeting_reminder"
  | "team_invite_accepted"
  | "system";

export type NotificationEntityType =
  | "task"
  | "leave"
  | "notice"
  | "message"
  | "meeting"
  | "user"
  | "channel";

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  dismissed: boolean;
  actorId?: string;
  actorName?: string;
  entityType?: NotificationEntityType;
  entityId?: string;
  href?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  readAt?: string;
}

export interface NotificationsListResponse {
  notifications: AppNotification[];
  unreadCount: number;
}
