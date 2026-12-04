import mongoose from "mongoose";
import { Notice, NoticeReceipt } from "../models";
import {
  hasReceipt,
  receiptCount,
  receiptUserId,
  getReceiptAt,
} from "./noticeReceipts";

/**
 * Upsert a read receipt in NoticeReceipt (NB-P2-007) and dual-write legacy seenBy.
 */
export async function markNoticeRead(
  notice: any,
  userId: string,
  organizationId: string
): Promise<boolean> {
  const now = new Date();
  const result = await NoticeReceipt.findOneAndUpdate(
    { noticeId: notice._id, userId },
    {
      $setOnInsert: {
        noticeId: notice._id,
        organizationId,
        userId,
      },
      $set: { readAt: now },
    },
    { upsert: true, new: true }
  );

  // Dual-write legacy array for back-compat during migration
  if (!hasReceipt(notice.seenBy, userId)) {
    notice.seenBy = notice.seenBy || [];
    notice.seenBy.push({ userId: new mongoose.Types.ObjectId(userId), readAt: now });
    notice.markModified?.("seenBy");
    await notice.save();
    return true;
  }

  // Ensure readAt exists on receipt
  if (result && !result.readAt) {
    result.readAt = now;
    await result.save();
  }
  return false;
}

export async function markNoticeAcknowledged(
  notice: any,
  userId: string,
  organizationId: string
): Promise<boolean> {
  const now = new Date();
  await NoticeReceipt.findOneAndUpdate(
    { noticeId: notice._id, userId },
    {
      $setOnInsert: {
        noticeId: notice._id,
        organizationId,
        userId,
      },
      $set: { readAt: now, ackAt: now },
    },
    { upsert: true, new: true }
  );

  let dirty = false;
  if (!hasReceipt(notice.seenBy, userId)) {
    notice.seenBy = notice.seenBy || [];
    notice.seenBy.push({ userId: new mongoose.Types.ObjectId(userId), readAt: now });
    dirty = true;
  }
  if (!hasReceipt(notice.acknowledgedBy, userId)) {
    notice.acknowledgedBy = notice.acknowledgedBy || [];
    notice.acknowledgedBy.push({ userId: new mongoose.Types.ObjectId(userId), ackAt: now });
    dirty = true;
  }
  if (dirty) {
    notice.markModified?.("seenBy");
    notice.markModified?.("acknowledgedBy");
    await notice.save();
  }
  return dirty;
}

export async function getReceiptCountsForNotices(
  noticeIds: mongoose.Types.ObjectId[]
): Promise<Map<string, { seen: number; acked: number }>> {
  const map = new Map<string, { seen: number; acked: number }>();
  if (noticeIds.length === 0) return map;

  const rows = await NoticeReceipt.aggregate([
    { $match: { noticeId: { $in: noticeIds } } },
    {
      $group: {
        _id: "$noticeId",
        seen: { $sum: { $cond: [{ $ifNull: ["$readAt", false] }, 1, 0] } },
        acked: { $sum: { $cond: [{ $ifNull: ["$ackAt", false] }, 1, 0] } },
      },
    },
  ]);

  for (const row of rows) {
    map.set(row._id.toString(), { seen: row.seen || 0, acked: row.acked || 0 });
  }
  return map;
}

export async function getUserReceiptFlags(
  userId: string,
  noticeIds: mongoose.Types.ObjectId[]
): Promise<Map<string, { hasRead: boolean; hasAcked: boolean }>> {
  const map = new Map<string, { hasRead: boolean; hasAcked: boolean }>();
  if (noticeIds.length === 0) return map;

  const rows = await NoticeReceipt.find({
    userId,
    noticeId: { $in: noticeIds },
  })
    .select("noticeId readAt ackAt")
    .lean();

  for (const row of rows as any[]) {
    map.set(row.noticeId.toString(), {
      hasRead: !!row.readAt,
      hasAcked: !!row.ackAt,
    });
  }
  return map;
}

/**
 * One-time / incremental migration from embedded arrays → NoticeReceipt.
 */
export async function migrateNoticeReceiptsFromArrays(limit = 50): Promise<number> {
  const notices = await Notice.find({
    $or: [
      { "seenBy.0": { $exists: true } },
      { "acknowledgedBy.0": { $exists: true } },
    ],
  })
    .select("_id organizationId seenBy acknowledgedBy")
    .limit(limit)
    .lean();

  let created = 0;
  for (const notice of notices as any[]) {
    const orgId = notice.organizationId;
    const noticeId = notice._id;
    const byUser = new Map<string, { readAt?: Date; ackAt?: Date }>();

    for (const entry of notice.seenBy || []) {
      const uid = receiptUserId(entry);
      if (!uid) continue;
      const existing = byUser.get(uid) || {};
      existing.readAt =
        typeof entry === "object" && entry?.readAt
          ? new Date(entry.readAt)
          : existing.readAt || notice.updatedAt || new Date();
      byUser.set(uid, existing);
    }
    for (const entry of notice.acknowledgedBy || []) {
      const uid = receiptUserId(entry);
      if (!uid) continue;
      const existing = byUser.get(uid) || {};
      existing.ackAt =
        typeof entry === "object" && entry?.ackAt
          ? new Date(entry.ackAt)
          : existing.ackAt || new Date();
      if (!existing.readAt) existing.readAt = existing.ackAt;
      byUser.set(uid, existing);
    }

    for (const [uid, times] of byUser) {
      try {
        const r = await NoticeReceipt.updateOne(
          { noticeId, userId: uid },
          {
            $setOnInsert: {
              noticeId,
              organizationId: orgId,
              userId: uid,
              readAt: times.readAt,
              ackAt: times.ackAt,
            },
          },
          { upsert: true }
        );
        if (r.upsertedCount) created++;
      } catch {
        // duplicate key — ignore
      }
    }
  }
  return created;
}

export async function buildReceiptRowsFromCollection(
  noticeId: string,
  audienceUserIds: string[],
  users: { _id: any; firstName: string; lastName: string; email?: string }[]
) {
  const receipts = await NoticeReceipt.find({
    noticeId,
    userId: { $in: audienceUserIds },
  }).lean();
  const byUser = new Map(receipts.map((r: any) => [r.userId.toString(), r]));

  return users.map((u) => {
    const uid = u._id.toString();
    const r = byUser.get(uid);
    const hasRead = !!r?.readAt;
    const hasAcked = !!r?.ackAt;
    return {
      userId: uid,
      name: `${u.firstName} ${u.lastName}`,
      email: u.email || "",
      hasRead,
      hasAcknowledged: hasAcked,
      readAt: r?.readAt ? new Date(r.readAt).toISOString() : null,
      ackAt: r?.ackAt ? new Date(r.ackAt).toISOString() : null,
      status: hasAcked ? ("acknowledged" as const) : hasRead ? ("read" as const) : ("pending" as const),
    };
  });
}

export { getReceiptAt, hasReceipt, receiptCount, receiptUserId };
