import mongoose from "mongoose";
import { Notification } from "../models/Notification";
import { emitToUser } from "./socketEmitter";
import type { AppNotification, NotificationEntityType, NotificationType } from "../../shared/notification";
import { filterUserObjectIds } from "../../shared/assignees";

const DEDUPE_WINDOW_MS = 5 * 60 * 1000;

export interface CreateNotificationInput {
  organizationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  actorId?: string;
  actorName?: string;
  entityType?: NotificationEntityType;
  entityId?: string;
  href?: string;
  metadata?: Record<string, unknown>;
}

function truncateBody(text: string, max = 200): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 3)}...`;
}

export function serializeNotification(doc: any): AppNotification {
  return {
    id: doc._id?.toString() || doc.id,
    type: doc.type,
    title: doc.title,
    body: doc.body,
    read: !!doc.read,
    dismissed: !!doc.dismissed,
    actorId: doc.actorId?.toString(),
    actorName: doc.actorName,
    entityType: doc.entityType,
    entityId: doc.entityId,
    href: doc.href,
    metadata: doc.metadata || {},
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    readAt: doc.readAt ? new Date(doc.readAt).toISOString() : undefined,
  };
}

async function getUnreadCountForUser(userId: string): Promise<number> {
  return (Notification as any).countDocuments({
    userId: new mongoose.Types.ObjectId(userId),
    read: false,
    dismissed: false,
  });
}

async function pushToUser(userId: string, notification: AppNotification) {
  const unreadCount = await getUnreadCountForUser(userId);
  emitToUser(userId, "notification:new", notification);
  emitToUser(userId, "notification:count", { unreadCount });
}

export async function createNotification(input: CreateNotificationInput): Promise<AppNotification | null> {
  if (!mongoose.Types.ObjectId.isValid(input.userId)) return null;
  if (!mongoose.Types.ObjectId.isValid(input.organizationId)) return null;

  // Don't notify yourself for your own actions
  if (input.actorId && input.actorId === input.userId) return null;

  const since = new Date(Date.now() - DEDUPE_WINDOW_MS);
  if (input.entityType && input.entityId) {
    const existing = await (Notification as any).findOne({
      userId: input.userId,
      type: input.type,
      entityType: input.entityType,
      entityId: input.entityId,
      dismissed: false,
      createdAt: { $gte: since },
    });
    if (existing) {
      existing.title = input.title;
      existing.body = truncateBody(input.body);
      existing.read = false;
      existing.readAt = undefined;
      existing.actorId = input.actorId
        ? new mongoose.Types.ObjectId(input.actorId)
        : existing.actorId;
      existing.actorName = input.actorName ?? existing.actorName;
      existing.href = input.href ?? existing.href;
      existing.metadata = input.metadata ?? existing.metadata;
      await existing.save();
      const serialized = serializeNotification(existing);
      await pushToUser(input.userId, serialized);
      return serialized;
    }
  }

  const doc = await (Notification as any).create({
    organizationId: input.organizationId,
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: truncateBody(input.body),
    actorId: input.actorId ? new mongoose.Types.ObjectId(input.actorId) : undefined,
    actorName: input.actorName,
    entityType: input.entityType,
    entityId: input.entityId,
    href: input.href,
    metadata: input.metadata || {},
  });

  const serialized = serializeNotification(doc);
  await pushToUser(input.userId, serialized);
  return serialized;
}

export async function createNotificationsForUsers(
  userIds: string[],
  input: Omit<CreateNotificationInput, "userId">
): Promise<void> {
  const unique = [...new Set(userIds.filter((id) => mongoose.Types.ObjectId.isValid(id)))];
  await Promise.all(
    unique.map((userId) =>
      createNotification({
        ...input,
        userId,
      })
    )
  );
}

export function notifyInBackground(promise: Promise<unknown>) {
  promise.catch((err) => {
    console.error("[notifications] Background notify failed:", err);
  });
}

export async function listNotifications(
  userId: string,
  options: { limit?: number; unreadOnly?: boolean } = {}
): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
  const limit = Math.min(options.limit ?? 30, 100);
  const filter: Record<string, unknown> = {
    userId: new mongoose.Types.ObjectId(userId),
    dismissed: false,
  };
  if (options.unreadOnly) filter.read = false;

  const [docs, unreadCount] = await Promise.all([
    (Notification as any).find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
    getUnreadCountForUser(userId),
  ]);

  return {
    notifications: docs.map(serializeNotification),
    unreadCount,
  };
}

export async function getUnreadCount(userId: string): Promise<number> {
  return getUnreadCountForUser(userId);
}

export async function markNotificationRead(
  userId: string,
  notificationId: string
): Promise<AppNotification | null> {
  if (!mongoose.Types.ObjectId.isValid(notificationId)) return null;
  const doc = await (Notification as any).findOneAndUpdate(
    {
      _id: notificationId,
      userId: new mongoose.Types.ObjectId(userId),
      dismissed: false,
    },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  ).lean();
  if (!doc) return null;
  const unreadCount = await getUnreadCountForUser(userId);
  emitToUser(userId, "notification:count", { unreadCount });
  return serializeNotification(doc);
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const result = await (Notification as any).updateMany(
    { userId: new mongoose.Types.ObjectId(userId), read: false, dismissed: false },
    { $set: { read: true, readAt: new Date() } }
  );
  emitToUser(userId, "notification:count", { unreadCount: 0 });
  return result.modifiedCount ?? 0;
}

export async function dismissNotification(userId: string, notificationId: string): Promise<boolean> {
  if (!mongoose.Types.ObjectId.isValid(notificationId)) return false;
  const doc = await (Notification as any).findOneAndUpdate(
    {
      _id: notificationId,
      userId: new mongoose.Types.ObjectId(userId),
    },
    { $set: { dismissed: true, read: true, readAt: new Date() } },
    { new: true }
  );
  if (!doc) return false;
  const unreadCount = await getUnreadCountForUser(userId);
  emitToUser(userId, "notification:count", { unreadCount });
  return true;
}

export async function dismissAllNotifications(userId: string): Promise<number> {
  const result = await (Notification as any).updateMany(
    { userId: new mongoose.Types.ObjectId(userId), dismissed: false },
    { $set: { dismissed: true, read: true, readAt: new Date() } }
  );
  emitToUser(userId, "notification:count", { unreadCount: 0 });
  return result.modifiedCount ?? 0;
}

export async function markNotificationsReadByEntity(
  userId: string,
  entityType: NotificationEntityType,
  entityId: string
): Promise<void> {
  await (Notification as any).updateMany(
    {
      userId: new mongoose.Types.ObjectId(userId),
      entityType,
      entityId,
      read: false,
      dismissed: false,
    },
    { $set: { read: true, readAt: new Date() } }
  );
  const unreadCount = await getUnreadCountForUser(userId);
  emitToUser(userId, "notification:count", { unreadCount });
}

function normalizeAssigneeIds(assignees: string[] | undefined): string[] {
  return filterUserObjectIds(assignees);
}

export async function notifyNewTaskAssignees(options: {
  organizationId: string;
  taskId: string;
  taskTitle: string;
  priority?: string;
  assignees: string[];
  actorId?: string;
  actorName?: string;
}) {
  const recipients = normalizeAssigneeIds(options.assignees);
  await createNotificationsForUsers(recipients, {
    organizationId: options.organizationId,
    type: "task_assigned",
    title: "Task assigned to you",
    body: `${options.taskTitle}${options.priority ? ` — ${options.priority} priority` : ""}`,
    actorId: options.actorId,
    actorName: options.actorName,
    entityType: "task",
    entityId: options.taskId,
    href: `/tasks?taskId=${options.taskId}`,
  });
}

export async function notifyTaskAssigneeChanges(options: {
  organizationId: string;
  taskId: string;
  taskTitle: string;
  priority?: string;
  oldAssignees: string[];
  newAssignees: string[];
  actorId?: string;
  actorName?: string;
}) {
  const oldSet = new Set(normalizeAssigneeIds(options.oldAssignees));
  const added = normalizeAssigneeIds(options.newAssignees).filter((id) => !oldSet.has(id));
  if (added.length === 0) return;
  await notifyNewTaskAssignees({
    organizationId: options.organizationId,
    taskId: options.taskId,
    taskTitle: options.taskTitle,
    priority: options.priority,
    assignees: added,
    actorId: options.actorId,
    actorName: options.actorName,
  });
}

export async function notifyLeavePendingApproval(options: {
  organizationId: string;
  requestId: string;
  approverUserId: string;
  requesterName: string;
  leaveType: string;
  totalDays: number;
  actorId?: string;
  actorName?: string;
}) {
  await createNotification({
    organizationId: options.organizationId,
    userId: options.approverUserId,
    type: "leave_pending",
    title: "Leave approval required",
    body: `${options.requesterName} requested ${options.totalDays} day(s) ${options.leaveType} leave`,
    actorId: options.actorId,
    actorName: options.actorName,
    entityType: "leave",
    entityId: options.requestId,
    href: "/leave?tab=approvals",
  });
  await sendLeaveEmailIfEnabled(options.approverUserId, {
    subject: "Leave approval required",
    headline: "Leave approval required",
    body: `${options.requesterName} requested ${options.totalDays} day(s) ${options.leaveType} leave.`,
    ctaLabel: "Review request",
    ctaPath: "/leave?tab=approvals",
  });
}

export async function notifyLeaveOutcome(options: {
  organizationId: string;
  requestId: string;
  requesterUserId: string;
  approved: boolean;
  rejectReason?: string;
  actorId?: string;
  actorName?: string;
}) {
  await createNotification({
    organizationId: options.organizationId,
    userId: options.requesterUserId,
    type: options.approved ? "leave_approved" : "leave_rejected",
    title: options.approved ? "Leave request approved" : "Leave request rejected",
    body: options.approved
      ? "Your leave request has been approved."
      : options.rejectReason
        ? `Reason: ${options.rejectReason}`
        : "Your leave request was rejected.",
    actorId: options.actorId,
    actorName: options.actorName,
    entityType: "leave",
    entityId: options.requestId,
    href: "/leave?tab=requests",
  });
  await sendLeaveEmailIfEnabled(options.requesterUserId, {
    subject: options.approved ? "Leave request approved" : "Leave request rejected",
    headline: options.approved ? "Leave request approved" : "Leave request rejected",
    body: options.approved
      ? "Your leave request has been approved."
      : options.rejectReason
        ? `Your leave request was rejected. Reason: ${options.rejectReason}`
        : "Your leave request was rejected.",
    ctaLabel: "View requests",
    ctaPath: "/leave?tab=requests",
  });
}

export async function notifyLeaveCancelled(options: {
  organizationId: string;
  requestId: string;
  approverUserId: string;
  requesterName: string;
  actorId?: string;
  actorName?: string;
  /** When cancelling approved leave, notify the employee instead */
  notifyEmployeeUserId?: string;
}) {
  const targetUserId = options.notifyEmployeeUserId || options.approverUserId;
  await createNotification({
    organizationId: options.organizationId,
    userId: targetUserId,
    type: "leave_cancelled",
    title: "Leave request cancelled",
    body: options.notifyEmployeeUserId
      ? "Your approved leave was cancelled and days were restored to your balance."
      : `${options.requesterName} cancelled their pending leave request.`,
    actorId: options.actorId,
    actorName: options.actorName,
    entityType: "leave",
    entityId: options.requestId,
    href: options.notifyEmployeeUserId ? "/leave?tab=requests" : "/leave?tab=approvals",
  });
  await sendLeaveEmailIfEnabled(targetUserId, {
    subject: "Leave request cancelled",
    headline: "Leave request cancelled",
    body: options.notifyEmployeeUserId
      ? "Your approved leave was cancelled and days were restored to your balance."
      : `${options.requesterName} cancelled their pending leave request.`,
    ctaLabel: "Open leave",
    ctaPath: options.notifyEmployeeUserId ? "/leave?tab=requests" : "/leave?tab=approvals",
  });
}

async function sendLeaveEmailIfEnabled(
  userId: string,
  payload: { subject: string; headline: string; body: string; ctaLabel: string; ctaPath: string }
) {
  try {
    const { User } = await import("../models");
    const { EmailService } = await import("./EmailService");
    const user = await User.findById(userId).select("email notificationPreferences").lean();
    if (!user?.email) return;
    const prefs = (user as any).notificationPreferences || {};
    if (prefs.emailNotifications === false || prefs.leaveEmail === false) return;
    await EmailService.sendLeaveEmail(user.email, payload);
  } catch (err) {
    console.error("[notifyLeave] email failed:", err);
  }
}

export async function notifyDmReceived(options: {
  organizationId: string;
  messageId: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  content: string;
}) {
  await createNotification({
    organizationId: options.organizationId,
    userId: options.recipientId,
    type: "chat_dm",
    title: `Message from ${options.senderName}`,
    body: options.content || "Sent an attachment",
    actorId: options.senderId,
    actorName: options.senderName,
    entityType: "message",
    entityId: options.messageId,
    href: `/chat?dm=${options.senderId}`,
    metadata: { senderId: options.senderId },
  });
}

export async function notifyNoticePublished(options: {
  organizationId: string;
  noticeId: string;
  title: string;
  content: string;
  audienceUserIds: string[];
  authorId: string;
  authorName: string;
  actionRequired?: boolean;
}) {
  const recipients = options.audienceUserIds.filter(
    (id) => id !== options.authorId && mongoose.Types.ObjectId.isValid(id)
  );
  await createNotificationsForUsers(recipients, {
    organizationId: options.organizationId,
    type: options.actionRequired ? "notice_ack_required" : "notice_published",
    title: options.actionRequired ? "Notice requires acknowledgement" : "New notice published",
    body: options.title,
    actorId: options.authorId,
    actorName: options.authorName,
    entityType: "notice",
    entityId: options.noticeId,
    href: `/noticeboard/${options.noticeId}`,
    metadata: { preview: truncateBody(options.content, 120) },
  });
}

export async function notifyNoticeAckReminder(options: {
  organizationId: string;
  noticeId: string;
  title: string;
  userIds: string[];
}) {
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const eligible: string[] = [];

  for (const userId of options.userIds) {
    if (!mongoose.Types.ObjectId.isValid(userId)) continue;
    const existing = await (Notification as any).findOne({
      userId: new mongoose.Types.ObjectId(userId),
      type: "notice_ack_reminder",
      entityType: "notice",
      entityId: options.noticeId,
      createdAt: { $gte: since24h },
    });
    if (!existing) eligible.push(userId);
  }

  if (eligible.length === 0) return;

  await createNotificationsForUsers(eligible, {
    organizationId: options.organizationId,
    type: "notice_ack_reminder",
    title: "Reminder: acknowledge notice",
    body: options.title,
    entityType: "notice",
    entityId: options.noticeId,
    href: `/noticeboard/${options.noticeId}`,
  });
}

export async function notifyMemberJoined(options: {
  organizationId: string;
  memberId: string;
  memberName: string;
  adminUserIds: string[];
}) {
  await createNotificationsForUsers(options.adminUserIds, {
    organizationId: options.organizationId,
    type: "team_invite_accepted",
    title: "New team member joined",
    body: `${options.memberName} joined your workspace`,
    actorId: options.memberId,
    actorName: options.memberName,
    entityType: "user",
    entityId: options.memberId,
    href: "/settings?tab=members",
  });
}
