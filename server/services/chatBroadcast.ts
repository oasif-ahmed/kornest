import {
  buildOrgChatChannelRoomId,
  buildOrgChatDmRoomId,
} from "../../shared/chat";
import { Channel } from "../models";
import { emitToOrgRoom, emitToRoom, emitToUser } from "./socketEmitter";

type MessageDoc = {
  type?: string;
  channelId?: unknown;
  conversationKey?: string;
};

export async function resolveOrgChatRoomForMessage(
  organizationId: string,
  msg: MessageDoc
): Promise<string | null> {
  const orgId = organizationId.trim();
  if (!orgId) return null;

  if (msg.type === "dm" && msg.conversationKey) {
    const parts = msg.conversationKey.split("-");
    if (parts.length < 2) return null;
    return buildOrgChatDmRoomId(orgId, parts[0], parts[1]);
  }

  if (msg.type === "channel" && msg.channelId) {
    const channel = await (Channel as any).findById(msg.channelId).select("slug").lean();
    if (!channel?.slug) return null;
    return buildOrgChatChannelRoomId(orgId, channel.slug);
  }

  return null;
}

function emitDmToParticipants(
  message: Record<string, unknown>,
  senderId: string,
  recipientId: string,
  event: "chat-message" | "message:edit" | "message:reaction",
  payload?: Record<string, unknown>
) {
  const data = payload ?? message;
  for (const userId of [recipientId, senderId]) {
    emitToUser(userId, event, data);
  }
}

/** Broadcast a new team-chat message after REST persistence (CHAT-P1-001). */
export async function broadcastChatMessage(
  organizationId: string,
  message: Record<string, unknown>,
  opts?: { channelSlug?: string; recipientId?: string; senderId?: string }
) {
  let roomId: string | null = null;

  if (opts?.recipientId && opts?.senderId) {
    roomId = buildOrgChatDmRoomId(organizationId, opts.senderId, opts.recipientId);
  } else if (opts?.channelSlug) {
    roomId = buildOrgChatChannelRoomId(organizationId, opts.channelSlug);
  } else {
    roomId = await resolveOrgChatRoomForMessage(organizationId, message);
  }

  if (roomId) {
    emitToRoom(roomId, "chat-message", message);
  }

  // DM: also push to user sockets (works even if DM room join failed or tab closed before client emit)
  if (opts?.recipientId && opts?.senderId) {
    emitDmToParticipants(message, opts.senderId, opts.recipientId, "chat-message");
  }
}

export async function broadcastMessageEdit(
  organizationId: string,
  message: Record<string, unknown>,
  opts?: { recipientId?: string; senderId?: string }
) {
  const roomId = await resolveOrgChatRoomForMessage(organizationId, message);
  const payload = { message };
  if (roomId) {
    emitToRoom(roomId, "message:edit", payload);
  }
  if (opts?.recipientId && opts?.senderId && message.type === "dm") {
    emitDmToParticipants(message, opts.senderId, opts.recipientId, "message:edit", payload);
  }
}

export async function broadcastMessageReaction(
  organizationId: string,
  message: Record<string, unknown>,
  opts?: { recipientId?: string; senderId?: string }
) {
  const roomId = await resolveOrgChatRoomForMessage(organizationId, message);
  const payload = { message };
  if (roomId) {
    emitToRoom(roomId, "message:reaction", payload);
  }
  if (opts?.recipientId && opts?.senderId && message.type === "dm") {
    emitDmToParticipants(message, opts.senderId, opts.recipientId, "message:reaction", payload);
  }
}

function dmParticipantIds(conversationKey: string): [string, string] | null {
  const parts = conversationKey.split("-");
  if (parts.length < 2) return null;
  return [parts[0], parts[1]];
}

export function dmBroadcastOpts(message: Record<string, unknown>):
  | { recipientId: string; senderId: string }
  | undefined {
  if (message.type !== "dm" || typeof message.conversationKey !== "string") return undefined;
  const ids = dmParticipantIds(message.conversationKey);
  if (!ids) return undefined;
  const senderId = (message.userId as string) || ids[0];
  const recipientId = ids[0] === senderId ? ids[1] : ids[0];
  return { senderId, recipientId };
}

/** Notify org members that a channel was deleted (CHAT-P1-002). */
export function broadcastChannelDeleted(organizationId: string, channelId: string) {
  emitToOrgRoom(organizationId, "channel:deleted", { channelId });
}
