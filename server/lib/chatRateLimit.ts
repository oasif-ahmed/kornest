import {
  CHAT_SEND_RATE_LIMIT_MAX,
  CHAT_SEND_RATE_LIMIT_WINDOW_MS,
} from "../../shared/chat";

type RateBucket = {
  count: number;
  windowStartMs: number;
};

const buckets = new Map<string, RateBucket>();

export type ChatSendRateLimitResult =
  | { allowed: true; remaining: number }
  | { allowed: false; retryAfterSec: number };

function pruneExpiredBuckets(nowMs: number) {
  if (buckets.size < 5000) return;
  for (const [userId, bucket] of buckets) {
    if (nowMs - bucket.windowStartMs >= CHAT_SEND_RATE_LIMIT_WINDOW_MS) {
      buckets.delete(userId);
    }
  }
}

/** Fixed-window per-user limit for POST /api/messages. */
export function consumeChatSendRateLimit(userId: string): ChatSendRateLimitResult {
  const key = userId.trim();
  if (!key) {
    return { allowed: false, retryAfterSec: CHAT_SEND_RATE_LIMIT_WINDOW_MS / 1000 };
  }

  const nowMs = Date.now();
  pruneExpiredBuckets(nowMs);

  let bucket = buckets.get(key);
  if (!bucket || nowMs - bucket.windowStartMs >= CHAT_SEND_RATE_LIMIT_WINDOW_MS) {
    bucket = { count: 0, windowStartMs: nowMs };
    buckets.set(key, bucket);
  }

  if (bucket.count >= CHAT_SEND_RATE_LIMIT_MAX) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((bucket.windowStartMs + CHAT_SEND_RATE_LIMIT_WINDOW_MS - nowMs) / 1000)
    );
    return { allowed: false, retryAfterSec };
  }

  bucket.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, CHAT_SEND_RATE_LIMIT_MAX - bucket.count),
  };
}

/** Test helper */
export function resetChatSendRateLimits() {
  buckets.clear();
}
