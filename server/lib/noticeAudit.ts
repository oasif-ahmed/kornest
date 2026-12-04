import { NoticeAuditLog } from "../models/NoticeAuditLog";

export type NoticeAuditAction =
  | "created"
  | "updated"
  | "published"
  | "scheduled"
  | "archived"
  | "restored"
  | "deleted"
  | "pinned"
  | "unpinned"
  | "acknowledged"
  | "read";

export async function logNoticeAudit(options: {
  organizationId: string;
  noticeId: string;
  actorId: string;
  actorName?: string;
  action: NoticeAuditAction;
  meta?: Record<string, unknown>;
}) {
  try {
    await NoticeAuditLog.create({
      organizationId: options.organizationId,
      noticeId: options.noticeId,
      actorId: options.actorId,
      actorName: options.actorName,
      action: options.action,
      meta: options.meta,
    });
  } catch (err) {
    console.error("[NoticeAudit] failed to write log:", err);
  }
}
