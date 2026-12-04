import mongoose from "mongoose";

/** Normalize legacy ObjectId entries and `{ userId, readAt|ackAt }` subdocs. */
export function receiptUserId(entry: unknown): string {
  if (entry == null) return "";
  if (typeof entry === "object" && entry !== null && "userId" in entry) {
    const id = (entry as { userId: unknown }).userId;
    return id != null ? String(id) : "";
  }
  return String(entry);
}

export function hasReceipt(entries: unknown[] | undefined, userId: string): boolean {
  if (!Array.isArray(entries) || !userId) return false;
  return entries.some((e) => receiptUserId(e) === userId);
}

export function receiptCount(entries: unknown[] | undefined): number {
  if (!Array.isArray(entries)) return 0;
  const ids = new Set(entries.map(receiptUserId).filter(Boolean));
  return ids.size;
}

export function toSeenByIds(entries: unknown[] | undefined): string[] {
  if (!Array.isArray(entries)) return [];
  return Array.from(new Set(entries.map(receiptUserId).filter(Boolean)));
}

export function toAcknowledgedByIds(entries: unknown[] | undefined): string[] {
  return toSeenByIds(entries);
}

export function pushSeen(
  notice: { seenBy: unknown[]; markModified?: (path: string) => void },
  userId: string
): boolean {
  if (hasReceipt(notice.seenBy, userId)) return false;
  notice.seenBy.push({
    userId: new mongoose.Types.ObjectId(userId),
    readAt: new Date(),
  });
  notice.markModified?.("seenBy");
  return true;
}

export function pushAck(
  notice: { acknowledgedBy: unknown[]; markModified?: (path: string) => void },
  userId: string
): boolean {
  if (hasReceipt(notice.acknowledgedBy, userId)) return false;
  notice.acknowledgedBy.push({
    userId: new mongoose.Types.ObjectId(userId),
    ackAt: new Date(),
  });
  notice.markModified?.("acknowledgedBy");
  return true;
}

export function getReceiptAt(
  entries: unknown[] | undefined,
  userId: string,
  field: "readAt" | "ackAt"
): Date | null {
  if (!Array.isArray(entries)) return null;
  for (const entry of entries) {
    if (receiptUserId(entry) !== userId) continue;
    if (typeof entry === "object" && entry !== null && field in entry) {
      const value = (entry as Record<string, unknown>)[field];
      if (value) return new Date(value as string | Date);
    }
    return null;
  }
  return null;
}
