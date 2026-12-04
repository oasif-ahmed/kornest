/** Prefix for org-scoped team chat Socket.IO rooms (distinct from meeting rooms). */
export const ORG_CHAT_ROOM_PREFIX = "CHAT:ORG:";

export const CHAT_MESSAGES_DEFAULT_LIMIT = 50;
export const CHAT_MESSAGES_MAX_LIMIT = 100;
export const CHAT_SEARCH_MAX_RESULTS = 100;
export const CHAT_SEARCH_MIN_LENGTH = 1;

/** Max chat message POSTs per user within the window below. */
export const CHAT_SEND_RATE_LIMIT_MAX = 30;
export const CHAT_SEND_RATE_LIMIT_WINDOW_MS = 60_000;

/** Team chat socket events (separate from video meeting join-room). */
export const CHAT_SOCKET_JOIN_EVENT = "chat-join-room";
export const CHAT_SOCKET_LEAVE_EVENT = "chat-leave-room";

export interface ChatMessagesPageMeta {
  hasMore: boolean;
  oldestMessageId: string | null;
  newestMessageId: string | null;
}

export type OrgChatRoomKind = "channel" | "dm";

export interface ParsedOrgChatRoom {
  organizationId: string;
  kind: OrgChatRoomKind;
  /** Channel slug/id or sorted DM key (`userId1-userId2`). */
  key: string;
}

/** Canonical socket room id — uppercase, trimmed. */
export function normalizeOrgChatRoomId(roomId: string): string {
  return roomId.trim().toUpperCase();
}

export function isOrgChatRoomId(roomId: string): boolean {
  return normalizeOrgChatRoomId(roomId).startsWith(ORG_CHAT_ROOM_PREFIX);
}

export function buildOrgChatChannelRoomId(
  organizationId: string,
  channelKey: string
): string {
  const org = organizationId.trim();
  const channel = channelKey.trim().toLowerCase();
  return normalizeOrgChatRoomId(`${ORG_CHAT_ROOM_PREFIX}${org}:CHANNEL:${channel}`);
}

export function buildOrgChatDmRoomId(
  organizationId: string,
  userId1: string,
  userId2: string
): string {
  const org = organizationId.trim();
  const dmKey = [userId1.trim(), userId2.trim()].sort().join("-");
  return normalizeOrgChatRoomId(`${ORG_CHAT_ROOM_PREFIX}${org}:DM:${dmKey}`);
}

export function parseOrgChatRoomId(roomId: string): ParsedOrgChatRoom | null {
  const normalized = normalizeOrgChatRoomId(roomId);
  if (!normalized.startsWith(ORG_CHAT_ROOM_PREFIX)) return null;

  const rest = normalized.slice(ORG_CHAT_ROOM_PREFIX.length);
  const channelSep = ":CHANNEL:";
  const dmSep = ":DM:";

  const channelIdx = rest.indexOf(channelSep);
  if (channelIdx !== -1) {
    const organizationId = rest.slice(0, channelIdx);
    const key = rest.slice(channelIdx + channelSep.length);
    if (!organizationId || !key) return null;
    return { organizationId, kind: "channel", key: key.toLowerCase() };
  }

  const dmIdx = rest.indexOf(dmSep);
  if (dmIdx !== -1) {
    const organizationId = rest.slice(0, dmIdx);
    const key = rest.slice(dmIdx + dmSep.length);
    if (!organizationId || !key) return null;
    return { organizationId, kind: "dm", key };
  }

  return null;
}

export function getChannelReadKey(channelMongoId: string): string {
  return `channel:${channelMongoId.trim()}`;
}

export function isChannelReadKey(conversationKey: string): boolean {
  return conversationKey.startsWith("channel:");
}

export function resolveOrgChatRoomId(
  organizationId: string,
  conversationType: "channel" | "dm",
  userId: string,
  channelKey: string,
  recipientId: string | null
): string | null {
  if (!organizationId.trim() || !userId.trim()) return null;
  if (conversationType === "dm") {
    if (!recipientId?.trim()) return null;
    return buildOrgChatDmRoomId(organizationId, userId, recipientId);
  }
  if (!channelKey.trim()) return null;
  return buildOrgChatChannelRoomId(organizationId, channelKey);
}
