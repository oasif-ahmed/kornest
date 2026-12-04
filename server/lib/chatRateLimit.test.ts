import { describe, expect, it, beforeEach, vi, afterEach } from "vitest";
import {
  consumeChatSendRateLimit,
  resetChatSendRateLimits,
} from "./chatRateLimit";
import {
  CHAT_SEND_RATE_LIMIT_MAX,
  CHAT_SEND_RATE_LIMIT_WINDOW_MS,
} from "../../shared/chat";

describe("consumeChatSendRateLimit", () => {
  beforeEach(() => {
    resetChatSendRateLimits();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests under the limit", () => {
    for (let i = 0; i < CHAT_SEND_RATE_LIMIT_MAX; i += 1) {
      const result = consumeChatSendRateLimit("user-1");
      expect(result.allowed).toBe(true);
    }
  });

  it("returns 429-style metadata when limit exceeded", () => {
    for (let i = 0; i < CHAT_SEND_RATE_LIMIT_MAX; i += 1) {
      consumeChatSendRateLimit("user-1");
    }

    const blocked = consumeChatSendRateLimit("user-1");
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.retryAfterSec).toBeGreaterThan(0);
    }
  });

  it("resets after the window elapses", () => {
    for (let i = 0; i < CHAT_SEND_RATE_LIMIT_MAX; i += 1) {
      consumeChatSendRateLimit("user-1");
    }

    vi.advanceTimersByTime(CHAT_SEND_RATE_LIMIT_WINDOW_MS + 1);

    const result = consumeChatSendRateLimit("user-1");
    expect(result.allowed).toBe(true);
  });

  it("tracks users independently", () => {
    for (let i = 0; i < CHAT_SEND_RATE_LIMIT_MAX; i += 1) {
      consumeChatSendRateLimit("user-a");
    }

    expect(consumeChatSendRateLimit("user-a").allowed).toBe(false);
    expect(consumeChatSendRateLimit("user-b").allowed).toBe(true);
  });
});
