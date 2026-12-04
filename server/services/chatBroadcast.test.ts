import { describe, expect, it } from "vitest";
import { resolveOrgChatRoomForMessage } from "./chatBroadcast";

describe("resolveOrgChatRoomForMessage", () => {
  it("builds org-scoped DM room from conversationKey", async () => {
    const roomId = await resolveOrgChatRoomForMessage("org123", {
      type: "dm",
      conversationKey: "user-a-user-b",
    });
    expect(roomId).toBe("CHAT:ORG:ORG123:DM:USER-A-USER-B");
  });

  it("returns null for invalid DM key", async () => {
    const roomId = await resolveOrgChatRoomForMessage("org123", {
      type: "dm",
      conversationKey: "single-id",
    });
    expect(roomId).toBeNull();
  });
});
