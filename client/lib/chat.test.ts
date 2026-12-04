import { describe, it, expect } from "vitest";
import {
  buildOrgChatChannelRoomId,
  buildOrgChatDmRoomId,
  isOrgChatRoomId,
  parseOrgChatRoomId,
  resolveOrgChatRoomId,
  CHAT_SOCKET_JOIN_EVENT,
  CHAT_SOCKET_LEAVE_EVENT,
} from "@shared/chat";

describe("org-scoped chat room ids", () => {
  const orgA = "69b2cdf6f2c69468a93fecb5";
  const orgB = "aaaaaaaaaaaaaaaaaaaaaaaa";
  const user1 = "69e73b3c5c5ea9641d5d69f9";
  const user2 = "69e73b3d5c5ea9641d5d69fa";

  it("builds distinct channel rooms per org for the same slug", () => {
    const roomA = buildOrgChatChannelRoomId(orgA, "general");
    const roomB = buildOrgChatChannelRoomId(orgB, "general");
    expect(roomA).not.toBe(roomB);
    expect(roomA).toContain(orgA.toUpperCase());
    expect(roomB).toContain(orgB.toUpperCase());
  });

  it("builds DM rooms scoped to org", () => {
    const room = buildOrgChatDmRoomId(orgA, user1, user2);
    expect(isOrgChatRoomId(room)).toBe(true);
    expect(parseOrgChatRoomId(room)).toEqual({
      organizationId: orgA.toUpperCase(),
      kind: "dm",
      key: [user1, user2].sort().join("-").toUpperCase(),
    });
  });

  it("parses channel rooms", () => {
    const room = buildOrgChatChannelRoomId(orgA, "emergency-task-discussion");
    expect(parseOrgChatRoomId(room)).toEqual({
      organizationId: orgA.toUpperCase(),
      kind: "channel",
      key: "emergency-task-discussion",
    });
  });

  it("resolveOrgChatRoomId returns null without org", () => {
    expect(
      resolveOrgChatRoomId("", "channel", user1, "general", null)
    ).toBeNull();
  });

  it("does not treat meeting room ids as org chat rooms", () => {
    expect(isOrgChatRoomId("GENERAL")).toBe(false);
    expect(isOrgChatRoomId("507f1f77bcf86cd799439011")).toBe(false);
  });

  it("exports dedicated team chat socket events", () => {
    expect(CHAT_SOCKET_JOIN_EVENT).toBe("chat-join-room");
    expect(CHAT_SOCKET_LEAVE_EVENT).toBe("chat-leave-room");
  });
});
