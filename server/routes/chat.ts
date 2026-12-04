import { RequestHandler } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Channel, Message, User, ChatReadState } from "../models";
import { presenceService } from "../services/presence";
import {
  broadcastChatMessage,
  broadcastChannelDeleted,
  broadcastMessageEdit,
  broadcastMessageReaction,
  dmBroadcastOpts,
} from "../services/chatBroadcast";
import { emitToUser } from "../services/socketEmitter";
import {
  assertOrgAttachmentUrls,
  InvalidAttachmentUrlError,
} from "../services/StorageService";
import { consumeChatSendRateLimit } from "../lib/chatRateLimit";
import type { OrgContext } from "../lib/featureGate";
import {
  CHAT_MESSAGES_DEFAULT_LIMIT,
  CHAT_MESSAGES_MAX_LIMIT,
  CHAT_SEARCH_MAX_RESULTS,
  CHAT_SEARCH_MIN_LENGTH,
  getChannelReadKey,
} from "../../shared/chat";
const messageSchema = z
  .object({
    content: z.string(),
    channelId: z.string().nullish(),
    recipientId: z.string().nullish(),
    attachments: z
      .array(
        z.object({
          type: z.enum(["image", "video", "audio", "file"]),
          url: z.string().trim().url("Attachment URL must be a valid URL"),
          name: z.string(),
        })
      )
      .optional(),
  })
  .refine(
    (data) => data.content.trim().length > 0 || (data.attachments && data.attachments.length > 0),
    { message: "Message must have content or attachments" }
  );

const DEFAULT_CHANNELS = [
  { name: "General", slug: "general", description: "General discussion", isPinned: true, unread: 0 },
];

async function ensureDefaultChannels(organizationId?: any) {
  if (!organizationId) return;
  
  try {
    const orgId = typeof organizationId === 'string' ? new mongoose.Types.ObjectId(organizationId) : organizationId;
    
    // Check if organization has ANY channels
    const count = await (Channel as any).countDocuments({ organizationId: orgId });
    
    if (count === 0) {
      // brand new organization, give them all defaults
      await Channel.insertMany(DEFAULT_CHANNELS.map(c => ({ 
        ...c, 
        organizationId: orgId,
        unread: 0 
      })) as any);
      console.log(`[Chat] Initialized default channels for org: ${orgId}`);
    } else {
      // Some channels exist, but we MUST ensure "general" always exists
      const hasGeneral = await (Channel as any).findOne({ slug: "general", organizationId: orgId });
      if (!hasGeneral) {
        await Channel.create({ 
          ...DEFAULT_CHANNELS[0], 
          organizationId: orgId,
          unread: 0 
        });
        console.log(`[Chat] Re-created missing general channel for org: ${orgId}`);
      }
    }
  } catch (err) {
    console.error("[Chat] Error in ensureDefaultChannels:", err);
  }
}

function getDmKey(userId1: string, userId2: string): string {
  return [userId1, userId2].sort().join("-");
}

function serializeMessageDoc(m: any) {
  return {
    ...m,
    id: m._id.toString(),
    userId: m.senderId,
    timestamp: m.createdAt,
    reactions: m.reactions
      ? m.reactions instanceof Map
        ? Object.fromEntries(m.reactions)
        : m.reactions
      : {},
  };
}

function parseMessagePageQuery(query: Record<string, unknown>) {
  const rawLimit = parseInt(String(query.limit ?? CHAT_MESSAGES_DEFAULT_LIMIT), 10);
  const limit = Math.min(
    Math.max(1, Number.isFinite(rawLimit) ? rawLimit : CHAT_MESSAGES_DEFAULT_LIMIT),
    CHAT_MESSAGES_MAX_LIMIT
  );
  const before =
    typeof query.before === "string" && query.before.trim() ? query.before.trim() : undefined;
  const after =
    typeof query.after === "string" && query.after.trim() ? query.after.trim() : undefined;
  return { limit, before, after };
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function searchMessagesInConversation(
  baseFilter: Record<string, unknown>,
  query: string,
  limit: number
) {
  const trimmed = query.trim();
  const pattern = escapeRegex(trimmed);
  const filter: Record<string, unknown> = {
    ...baseFilter,
    $or: [
      { content: { $regex: pattern, $options: "i" } },
      { userName: { $regex: pattern, $options: "i" } },
    ],
  };

  const raw = await (Message as any)
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = raw.length > limit;
  const slice = hasMore ? raw.slice(0, limit) : raw;
  const messages = [...slice].reverse().map(serializeMessageDoc);

  return {
    messages,
    hasMore,
    oldestMessageId: messages[0]?.id ?? null,
    newestMessageId: messages[messages.length - 1]?.id ?? null,
    searchQuery: trimmed,
  };
}

async function fetchPaginatedMessages(
  baseFilter: Record<string, unknown>,
  page: { limit: number; before?: string; after?: string }
) {
  const filter: Record<string, unknown> = { ...baseFilter };

  if (page.before && mongoose.Types.ObjectId.isValid(page.before)) {
    const cursor = await (Message as any).findById(page.before).select("createdAt").lean();
    if (cursor?.createdAt) {
      filter.createdAt = { $lt: cursor.createdAt };
    }
  } else if (page.after && mongoose.Types.ObjectId.isValid(page.after)) {
    const cursor = await (Message as any).findById(page.after).select("createdAt").lean();
    if (cursor?.createdAt) {
      filter.createdAt = { $gt: cursor.createdAt };
    }
  }

  const raw = await (Message as any)
    .find(filter)
    .sort({ createdAt: page.after ? 1 : -1 })
    .limit(page.limit + 1)
    .lean();

  const hasMore = raw.length > page.limit;
  const slice = hasMore ? raw.slice(0, page.limit) : raw;
  const chronological = page.after ? slice : [...slice].reverse();
  const messages = chronological.map(serializeMessageDoc);

  return {
    messages,
    hasMore,
    oldestMessageId: messages[0]?.id ?? null,
    newestMessageId: messages[messages.length - 1]?.id ?? null,
  };
}

async function findChannelForOrg(slugOrId: string, organizationId: unknown) {
  if (!organizationId) return null;
  const orgId =
    typeof organizationId === "string"
      ? new mongoose.Types.ObjectId(organizationId)
      : organizationId;

  let channel = await (Channel as any).findOne(
    mongoose.Types.ObjectId.isValid(slugOrId)
      ? { _id: slugOrId, organizationId: orgId }
      : { slug: slugOrId, organizationId: orgId }
  ).lean();

  if (!channel) {
    await ensureDefaultChannels(orgId);
    channel = await (Channel as any)
      .findOne({ slug: slugOrId, organizationId: orgId })
      .lean();
  }

  return channel;
}

async function getLastReadAt(userId: string, conversationKey: string): Promise<Date> {
  const state = await (ChatReadState as any).findOne({ userId, conversationKey }).lean();
  return state?.lastReadAt ? new Date(state.lastReadAt) : new Date(0);
}

async function countDmUnread(userId: string, conversationKey: string): Promise<number> {
  const lastReadAt = await getLastReadAt(userId, conversationKey);
  return (Message as any).countDocuments({
    type: "dm",
    conversationKey,
    senderId: { $ne: userId },
    createdAt: { $gt: lastReadAt },
  });
}

async function countChannelUnread(userId: string, channelMongoId: string): Promise<number> {
  const lastReadAt = await getLastReadAt(userId, getChannelReadKey(channelMongoId));
  return (Message as any).countDocuments({
    type: "channel",
    channelId: new mongoose.Types.ObjectId(channelMongoId),
    senderId: { $ne: userId },
    createdAt: { $gt: lastReadAt },
  });
}

async function getAccessibleChannels(userId: string, organizationId: unknown) {
  await ensureDefaultChannels(organizationId);
  return (Channel as any)
    .find({
      organizationId,
      $or: [{ type: "public" }, { type: { $exists: false } }, { members: userId }],
    })
    .sort({ isPinned: -1, name: 1 })
    .lean();
}

async function getChannelUnreadCounts(userId: string, channels: any[]): Promise<Map<string, number>> {
  if (!channels.length) return new Map();

  const channelIds = channels.map((c) => c._id.toString());
  const readKeys = channelIds.map((id) => getChannelReadKey(id));
  const readStates = await (ChatReadState as any)
    .find({ userId, conversationKey: { $in: readKeys } })
    .lean();
  const readMap = new Map<string, Date>(
    readStates.map((s: any) => [s.conversationKey, new Date(s.lastReadAt)])
  );

  const counts = await Promise.all(
    channelIds.map(async (channelId) => {
      const lastReadAt = readMap.get(getChannelReadKey(channelId)) || new Date(0);
      const unread = await (Message as any).countDocuments({
        type: "channel",
        channelId: new mongoose.Types.ObjectId(channelId),
        senderId: { $ne: userId },
        createdAt: { $gt: lastReadAt },
      });
      return [channelId, unread] as const;
    })
  );

  return new Map(counts);
}

async function getTotalChannelUnreadCount(userId: string, organizationId: unknown): Promise<number> {
  const channels = await getAccessibleChannels(userId, organizationId);
  const unreadMap = await getChannelUnreadCounts(userId, channels);
  return Array.from(unreadMap.values()).reduce((sum, n) => sum + n, 0);
}

export async function getTotalChatUnreadCount(
  userId: string,
  organizationId?: unknown
): Promise<number> {
  const dmUnread = await getTotalDmUnreadCount(userId);
  if (!organizationId) return dmUnread;
  const channelUnread = await getTotalChannelUnreadCount(userId, organizationId);
  return dmUnread + channelUnread;
}

async function getChannelMemberUserIds(organizationId: string, channel: any): Promise<string[]> {
  if (channel.type === "private") {
    return (channel.members || []).map((memberId: unknown) => memberId.toString());
  }
  const users = await (User as any).find({ organizationId }).select("_id").lean();
  return users.map((user: any) => user._id.toString());
}

async function emitChannelUnreadUpdate(
  userId: string,
  channelSlug: string,
  channelMongoId: string,
  organizationId: unknown
) {
  const unread = await countChannelUnread(userId, channelMongoId);
  emitToUser(userId, "chat:channel-unread", { channelId: channelSlug, unread });
  const unreadCount = await getTotalChatUnreadCount(userId, organizationId);
  emitToUser(userId, "chat:unread-count", { unreadCount });
  return unread;
}

async function notifyChannelUnreadAfterMessage(
  organizationId: string,
  channel: any,
  senderId: string
) {
  const channelSlug = channel.slug || channel._id.toString();
  const channelMongoId = channel._id.toString();
  const memberIds = await getChannelMemberUserIds(organizationId, channel);

  await Promise.all(
    memberIds
      .filter((memberId) => memberId !== senderId)
      .map((memberId) =>
        emitChannelUnreadUpdate(memberId, channelSlug, channelMongoId, organizationId)
      )
  );
}

export async function getTotalDmUnreadCount(userId: string): Promise<number> {
  const keys: string[] = await (Message as any).distinct("conversationKey", {
    type: "dm",
    $or: [
      { conversationKey: new RegExp(`^${userId}-`) },
      { conversationKey: new RegExp(`-${userId}$`) },
    ],
  });
  if (!keys.length) return 0;

  const readStates = await (ChatReadState as any)
    .find({ userId, conversationKey: { $in: keys } })
    .lean();
  const readMap = new Map<string, Date>(
    readStates.map((s: any) => [s.conversationKey, new Date(s.lastReadAt)])
  );

  const counts = await Promise.all(
    keys.map(async (key) => {
      const lastReadAt = readMap.get(key) || new Date(0);
      return (Message as any).countDocuments({
        type: "dm",
        conversationKey: key,
        senderId: { $ne: userId },
        createdAt: { $gt: lastReadAt },
      });
    })
  );
  return counts.reduce((sum: number, n: number) => sum + n, 0);
}

async function markConversationRead(userId: string, conversationKey: string) {
  await (ChatReadState as any).findOneAndUpdate(
    { userId, conversationKey },
    { $set: { lastReadAt: new Date() } },
    { upsert: true, new: true }
  );
}

async function emitUnreadCount(userId: string, organizationId?: unknown) {
  const unreadCount = await getTotalChatUnreadCount(userId, organizationId);
  emitToUser(userId, "chat:unread-count", { unreadCount });
  return unreadCount;
}

async function requireChatRead(req: Parameters<RequestHandler>[0], res: Parameters<RequestHandler>[1]) {
  const { requireOrgContext, assertModule } = await import("../lib/featureGate");
  const ctx = await requireOrgContext(req, res);
  if (!ctx) return null;
  if (!assertModule(ctx, res, "chat")) return null;
  return ctx;
}

async function requireChatWrite(req: Parameters<RequestHandler>[0], res: Parameters<RequestHandler>[1]) {
  const { requireOrgContext, assertWriteAccess, assertModule } = await import("../lib/featureGate");
  const ctx = await requireOrgContext(req, res);
  if (!ctx) return null;
  if (!assertWriteAccess(ctx, res, req)) return null;
  if (!assertModule(ctx, res, "chat")) return null;
  return ctx;
}

function ctxUserId(ctx: OrgContext): string {
  return ctx.user._id.toString();
}

async function userCanAccessChannel(ctx: OrgContext, channel: any): Promise<boolean> {
  if (!channel) return false;
  const orgId = ctx.user.organizationId?.toString();
  if (channel.organizationId?.toString() !== orgId) return false;
  if (channel.type === "private") {
    const userId = ctxUserId(ctx);
    const memberIds = channel.members?.map((m: any) => m.toString()) || [];
    return memberIds.includes(userId);
  }
  return true;
}

async function userCanAccessMessage(ctx: OrgContext, msg: any): Promise<boolean> {
  const userId = ctxUserId(ctx);
  const orgId = ctx.user.organizationId?.toString();

  if (msg.type === "dm") {
    const key = msg.conversationKey as string;
    if (!key || !key.split("-").includes(userId)) return false;
    const parts = key.split("-");
    const otherId = parts[0] === userId ? parts[1] : parts[0];
    if (!otherId) return false;
    const other = await (User as any).findById(otherId).select("organizationId").lean();
    return other?.organizationId?.toString() === orgId;
  }

  if (msg.type === "channel") {
    const channel = await (Channel as any).findById(msg.channelId).lean();
    return userCanAccessChannel(ctx, channel);
  }

  return false;
}

export const getChannels: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatRead(req, res);
    if (!ctx) return;

    const userId = ctxUserId(ctx);
    const channels = await getAccessibleChannels(userId, ctx.user.organizationId);
    const unreadMap = await getChannelUnreadCounts(userId, channels);

    res.json({
      channels: channels.map((c: any) => {
        const mongoId = c._id.toString();
        const slug = c.slug || mongoId;
        return {
          ...c,
          id: slug,
          mongoId,
          unread: unreadMap.get(mongoId) || 0,
        };
      }),
    });
  } catch (error) {
    console.error("Error in getChannels:", error);
    res.status(500).json({ error: "Failed to fetch channels" });
  }
};

export const getTeamMembers: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatRead(req, res);
    if (!ctx) return;

    const members = await (User as any)
      .find({ organizationId: ctx.user.organizationId })
      .lean();

    res.json({
      members: members.map((m: any) => {
        const mid = m._id.toString();
        const isOnline = presenceService.isUserOnline(mid);
        const memoryLastSeen = presenceService.getLastSeenAt(mid);
        const persistedLastSeen = m.lastSeenAt ? new Date(m.lastSeenAt) : undefined;
        const lastSeen = memoryLastSeen ?? persistedLastSeen;

        return {
          id: mid,
          name: `${m.firstName} ${m.lastName}`,
          email: m.email,
          avatar: `${m.firstName[0]}${m.lastName[0]}`.toUpperCase(),
          status: isOnline ? "online" : "offline",
          position: m.role,
          lastSeen: lastSeen ? lastSeen.toISOString() : null,
        };
      }),
    });
  } catch (error) {
    console.error("Error in getTeamMembers:", error);
    res.status(500).json({ error: "Failed to fetch team members" });
  }
};

export const getRecentConversations: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatRead(req, res);
    if (!ctx) return;

    const uid = ctxUserId(ctx);

    const dmMessages = await (Message as any)
      .find({ type: "dm", conversationKey: new RegExp(uid) })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const seen = new Set<string>();
    const conversations: any[] = [];
    for (const m of dmMessages) {
      const key = (m as any).conversationKey;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const parts = key.split("-");
      const otherId = parts[0] === uid ? parts[1] : parts[0];
      if (!otherId) continue;
      const other = await (User as any).findById(otherId).lean();
      if (
        !other ||
        (other as any).organizationId?.toString() !== ctx.user.organizationId?.toString()
      )
        continue;

      conversations.push({
        recipientId: otherId,
        recipientName: `${(other as any).firstName} ${(other as any).lastName}`,
        lastMessage: (m as any).content?.slice(0, 50) || "",
        timestamp: (m as any).createdAt,
        unread: await countDmUnread(uid, key),
      });
    }

    if (conversations.length === 0) {
      const members = await (User as any)
        .find({
          organizationId: ctx.user.organizationId,
          _id: { $ne: uid },
        })
        .limit(5)
        .lean();

      conversations.push(
        ...members.map((m: any) => ({
          recipientId: m._id.toString(),
          recipientName: `${(m as any).firstName} ${(m as any).lastName}`,
          lastMessage: "No messages yet",
          timestamp: new Date().toISOString(),
          unread: 0,
        }))
      );
    }
    const withAvatar = await Promise.all(
      conversations.map(async (c) => {
        const u = await (User as any).findById(c.recipientId).lean();
        const isOnline = presenceService.isUserOnline(c.recipientId);
        return {
          ...c,
          recipientAvatar: u
            ? `${(u as any).firstName[0]}${(u as any).lastName[0]}`.toUpperCase()
            : "??",
          recipientStatus: isOnline ? "online" : "offline",
        };
      })
    );
    res.json({ conversations: withAvatar });
  } catch (error) {
    console.error("Error in getRecentConversations:", error);
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
};

export const getMessages: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatRead(req, res);
    if (!ctx) return;

    const { channelId, recipientId } = req.query;
    const uid = ctxUserId(ctx);
    const page = parseMessagePageQuery(req.query as Record<string, unknown>);
    const isInitialPage = !page.before && !page.after;
    const searchQuery =
      typeof req.query.q === "string" ? req.query.q.trim() : "";
    const isSearch = searchQuery.length >= CHAT_SEARCH_MIN_LENGTH;

    if (recipientId && recipientId !== "null" && recipientId !== "undefined") {
      const recipient = await (User as any).findById(recipientId).lean();
      if (
        !recipient ||
        (recipient as any).organizationId?.toString() !== ctx.user.organizationId?.toString()
      ) {
        return res.status(403).json({ error: "Forbidden: Recipient outside your organization" });
      }

      const dmKey = getDmKey(uid, recipientId as string);
      const pageResult = isSearch
        ? await searchMessagesInConversation(
            { type: "dm", conversationKey: dmKey },
            searchQuery,
            CHAT_SEARCH_MAX_RESULTS
          )
        : await fetchPaginatedMessages({ type: "dm", conversationKey: dmKey }, page);

      let unreadCount: number | undefined;
      if (isInitialPage && !isSearch) {
        await markConversationRead(uid, dmKey);
        unreadCount = await emitUnreadCount(uid, ctx.user.organizationId);
      }

      res.json({
        type: "dm",
        recipientId,
        recipientName: recipient
          ? `${(recipient as any).firstName} ${(recipient as any).lastName}`
          : "Unknown",
        recipientAvatar: recipient
          ? `${(recipient as any).firstName[0]}${(recipient as any).lastName[0]}`.toUpperCase()
          : "??",
        recipientStatus: presenceService.isUserOnline(recipientId as string)
          ? "online"
          : "offline",
        unreadCount,
        mode: isSearch ? "search" : "history",
        ...pageResult,
      });
      return;
    }

    const slugOrId = (channelId as string) || "general";
    const channel = await findChannelForOrg(slugOrId, ctx.user.organizationId);
    if (!channel) {
      return res.status(404).json({ error: "Channel not found" });
    }

    if (!(await userCanAccessChannel(ctx, channel))) {
      return res.status(403).json({ error: "Forbidden: You are not a member of this private channel" });
    }

    const cid = (channel as any)._id;
    const channelSlug = (channel as any)?.slug || slugOrId;

    if (isInitialPage && !isSearch) {
      await markConversationRead(uid, getChannelReadKey(cid.toString()));
      await emitChannelUnreadUpdate(uid, channelSlug, cid.toString(), ctx.user.organizationId);
    }

    const pageResult = isSearch
      ? await searchMessagesInConversation(
          { type: "channel", channelId: cid },
          searchQuery,
          CHAT_SEARCH_MAX_RESULTS
        )
      : await fetchPaginatedMessages({ type: "channel", channelId: cid }, page);

    res.json({
      type: "channel",
      channelId: (channel as any)?.slug || slugOrId,
      channelName: (channel as any)?.name || slugOrId,
      channelMongoId: cid.toString(),
      mode: isSearch ? "search" : "history",
      ...pageResult,
    });
  } catch (error) {
    console.error("Error in getMessages:", error);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
};

export const sendMessage: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatWrite(req, res);
    if (!ctx) return;

    const userId = ctxUserId(ctx);
    const rateLimit = consumeChatSendRateLimit(userId);
    if (!rateLimit.allowed) {
      res.setHeader("Retry-After", String(rateLimit.retryAfterSec));
      return res.status(429).json({
        error: "Too many messages sent. Please wait before sending again.",
        retryAfterSec: rateLimit.retryAfterSec,
      });
    }

    const data = messageSchema.parse(req.body);
    const currentUser = ctx.user;
    const orgId = currentUser.organizationId?.toString();

    if (!orgId) {
      return res.status(403).json({ error: "Organization required" });
    }

    try {
      await assertOrgAttachmentUrls(orgId, data.attachments);
    } catch (error) {
      if (error instanceof InvalidAttachmentUrlError) {
        return res.status(400).json({ error: error.message });
      }
      throw error;
    }

    const newMessage: any = {
      content: data.content,
      senderId: userId,
      userName: `${currentUser.firstName} ${currentUser.lastName}`,
      userAvatar: `${currentUser.firstName[0]}${currentUser.lastName[0]}`.toUpperCase(),
      attachments: data.attachments || [],
      reactions: {},
    };

    let channelSlug: string | undefined;

    if (data.recipientId) {
      const recipient = await (User as any).findById(data.recipientId).lean();
      if (
        !recipient ||
        recipient.organizationId?.toString() !== currentUser.organizationId?.toString()
      ) {
        return res.status(403).json({ error: "Forbidden: Target user outside organization" });
      }
      newMessage.type = "dm";
      newMessage.conversationKey = getDmKey(userId, data.recipientId);
    } else {
      newMessage.type = "channel";
      const slugOrId = data.channelId || "general";
      const channel = await findChannelForOrg(slugOrId as string, currentUser.organizationId);
      if (!channel) {
        return res.status(404).json({ error: "Channel not found" });
      }
      if (!(await userCanAccessChannel(ctx, channel))) {
        return res.status(403).json({ error: "Forbidden: You are not a member of this private channel" });
      }
      newMessage.channelId = channel._id;
      channelSlug = (channel as any).slug;
    }

    const msg = await (Message as any).create(newMessage);
    const json = (msg as any).toJSON();

    if (orgId) {
      try {
        await broadcastChatMessage(
          orgId,
          json,
          data.recipientId
            ? { senderId: userId, recipientId: data.recipientId }
            : { channelSlug }
        );
      } catch (err) {
        console.error("[Chat] broadcastChatMessage failed:", err);
      }
    }

    res.status(201).json(json);

    if (data.recipientId && orgId) {
      const { notifyInBackground, notifyDmReceived } = await import(
        "../services/notificationService"
      );
      notifyInBackground(
        notifyDmReceived({
          organizationId: orgId,
          messageId: msg._id.toString(),
          recipientId: data.recipientId,
          senderId: userId,
          senderName: newMessage.userName,
          content: data.content,
        })
      );

      const recipientUnread = await getTotalChatUnreadCount(
        data.recipientId,
        currentUser.organizationId
      );
      emitToUser(data.recipientId, "chat:unread-count", { unreadCount: recipientUnread });
      const dmUnread = await countDmUnread(
        data.recipientId,
        newMessage.conversationKey as string
      );
      emitToUser(data.recipientId, "chat:dm-preview", {
        recipientId: userId,
        lastMessage: (data.content || "").slice(0, 50) || "📎",
        timestamp: json.timestamp || new Date().toISOString(),
        unread: dmUnread,
      });
    } else if (newMessage.type === "channel" && orgId && newMessage.channelId) {
      const channel = await (Channel as any).findById(newMessage.channelId).lean();
      if (channel) {
        await notifyChannelUnreadAfterMessage(orgId, channel, userId);
      }
    }
  } catch (error: any) {
    console.error("Error in sendMessage:", error);
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Failed to send message", details: error.message });
  }
};

export const editMessage: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatWrite(req, res);
    if (!ctx) return;

    const { messageId } = req.params;
    const { content } = req.body;
    const userId = ctxUserId(ctx);

    if (!content?.trim()) return res.status(400).json({ error: "Content is required" });

    const msg = await (Message as any).findById(messageId);
    if (!msg) return res.status(404).json({ error: "Message not found" });
    if ((msg as any).senderId !== userId) {
      return res.status(403).json({ error: "Cannot edit others' messages" });
    }
    if (!(await userCanAccessMessage(ctx, msg))) {
      return res.status(403).json({ error: "Forbidden: No access to this message" });
    }

    (msg as any).content = content.trim();
    (msg as any).edited = true;
    await msg.save();
    const json = (msg as any).toJSON();
    const orgId = ctx.user.organizationId?.toString();

    if (orgId) {
      try {
        await broadcastMessageEdit(orgId, json, dmBroadcastOpts(json));
      } catch (err) {
        console.error("[Chat] broadcastMessageEdit failed:", err);
      }
    }

    res.json(json);
  } catch (error) {
    console.error("Error in editMessage:", error);
    res.status(500).json({ error: "Failed to edit message" });
  }
};

export const addReaction: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatWrite(req, res);
    if (!ctx) return;

    const { messageId } = req.params;
    const { emoji } = req.body;
    const userId = ctxUserId(ctx);

    if (!emoji || !mongoose.Types.ObjectId.isValid(messageId as string)) {
      return res.status(400).json({ error: "Missing emoji or invalid message ID" });
    }

    const msg = await (Message as any).findById(messageId).lean();
    if (!msg) return res.status(404).json({ error: "Message not found" });
    if (!(await userCanAccessMessage(ctx, msg))) {
      return res.status(403).json({ error: "Forbidden: No access to this message" });
    }

    const currentUsers = (msg.reactions?.[emoji] || []) as string[];
    const alreadyReacted = currentUsers.includes(userId);
    const updatedUsers = alreadyReacted
      ? currentUsers.filter((id) => id !== userId)
      : [...currentUsers, userId];

    const update =
      updatedUsers.length === 0
        ? { $unset: { [`reactions.${emoji}`]: 1 } }
        : { $set: { [`reactions.${emoji}`]: updatedUsers } };

    await (Message as any).updateOne({ _id: messageId }, update);
    const updatedMsg = await (Message as any).findById(messageId);
    const json = updatedMsg.toJSON();
    const orgId = ctx.user.organizationId?.toString();

    if (orgId) {
      try {
        await broadcastMessageReaction(orgId, json, dmBroadcastOpts(json));
      } catch (err) {
        console.error("[Chat] broadcastMessageReaction failed:", err);
      }
    }

    res.json(json);
  } catch (error: any) {
    console.error("Error in addReaction:", error);
    res.status(500).json({ error: "Failed to add reaction", details: error.message });
  }
};

export const createChannel: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatWrite(req, res);
    if (!ctx) return;

    const { name, description, isPinned, type } = req.body;
    const userId = ctxUserId(ctx);

    if (!name?.trim()) return res.status(400).json({ error: "Name is required" });

    const slug = name.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const existing = await (Channel as any).findOne({
      slug,
      organizationId: ctx.user.organizationId,
    });
    if (existing) return res.status(400).json({ error: "Channel already exists" });

    const channel = await (Channel as any).create({
      name: name.trim(),
      slug,
      description: description || "",
      isPinned: !!isPinned,
      type: type || "public",
      members: type === "private" ? [userId] : [],
      organizationId: ctx.user.organizationId,
    });
    res.status(201).json(channel.toJSON());
  } catch (error) {
    console.error("Error in createChannel:", error);
    res.status(500).json({ error: "Failed to create channel" });
  }
};

export const deleteChannel: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatWrite(req, res);
    if (!ctx) return;

    const { channelId } = req.params;

    const query: any = mongoose.Types.ObjectId.isValid(channelId as string)
      ? { _id: channelId, organizationId: ctx.user.organizationId }
      : { slug: channelId, organizationId: ctx.user.organizationId };
    const channel = await (Channel as any).findOne(query);

    if (!channel) return res.status(404).json({ error: "Channel not found" });
    if (channel.slug === "general") return res.status(400).json({ error: "Cannot delete General" });

    await (Channel as any).deleteOne({ _id: channel._id });
    await (Message as any).deleteMany({ channelId: channel._id });

    const deletedId = channel.slug || channel._id.toString();
    const orgId = ctx.user.organizationId?.toString();
    if (orgId) {
      broadcastChannelDeleted(orgId, deletedId);
    }

    res.json({ message: "Deleted", channelId: deletedId });
  } catch (error: any) {
    console.error("Error in deleteChannel:", error);
    res.status(500).json({ error: "Failed", details: error.message });
  }
};

export const updateChannelMembers: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatWrite(req, res);
    if (!ctx) return;

    const { channelId } = req.params;
    const { memberIds } = req.body;

    if (!memberIds || !Array.isArray(memberIds)) {
      return res.status(400).json({ error: "memberIds must be an array" });
    }

    const query: any = mongoose.Types.ObjectId.isValid(channelId as string)
      ? { _id: channelId, organizationId: ctx.user.organizationId }
      : { slug: channelId, organizationId: ctx.user.organizationId };
    const channel = await (Channel as any).findOne(query);

    if (!channel) return res.status(404).json({ error: "Channel not found" });
    if (channel.type !== "private") {
      return res.status(400).json({ error: "Only private channels have explicit member lists" });
    }

    channel.members = memberIds.map((id: string) => new mongoose.Types.ObjectId(id));
    await channel.save();

    res.json({ message: "Members updated", channel });
  } catch (error: any) {
    console.error("Error in updateChannelMembers:", error);
    res.status(500).json({ error: "Failed", details: error.message });
  }
};

/** GET /api/chat/unread-count — total unread DMs + channels for sidebar badge */
export const getChatUnreadCount: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatRead(req, res);
    if (!ctx) return;

    const unreadCount = await getTotalChatUnreadCount(
      ctxUserId(ctx),
      ctx.user.organizationId
    );
    res.json({ unreadCount });
  } catch (error) {
    console.error("Error in getChatUnreadCount:", error);
    res.status(500).json({ error: "Failed to fetch unread count" });
  }
};

/** POST /api/channels/:channelId/read — mark a channel as read */
export const markChannelAsRead: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatRead(req, res);
    if (!ctx) return;

    const userId = ctxUserId(ctx);
    const slugOrId = (req.params.channelId as string) || "general";
    const channel = await findChannelForOrg(slugOrId, ctx.user.organizationId);
    if (!channel) {
      return res.status(404).json({ error: "Channel not found" });
    }
    if (!(await userCanAccessChannel(ctx, channel))) {
      return res.status(403).json({ error: "Forbidden: You are not a member of this private channel" });
    }

    const channelMongoId = (channel as any)._id.toString();
    const channelSlug = (channel as any).slug || slugOrId;
    await markConversationRead(userId, getChannelReadKey(channelMongoId));
    const unread = await emitChannelUnreadUpdate(
      userId,
      channelSlug,
      channelMongoId,
      ctx.user.organizationId
    );

    res.json({ ok: true, channelId: channelSlug, unread });
  } catch (error) {
    console.error("Error in markChannelAsRead:", error);
    res.status(500).json({ error: "Failed to mark channel as read" });
  }
};

/** POST /api/conversations/read — mark a DM conversation as read */
export const markConversationAsRead: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireChatRead(req, res);
    if (!ctx) return;

    const userId = ctxUserId(ctx);
    const { recipientId } = req.body as { recipientId?: string };
    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ error: "recipientId required" });
    }

    const recipient = await (User as any).findById(recipientId).select("organizationId").lean();
    if (
      !recipient ||
      recipient.organizationId?.toString() !== ctx.user.organizationId?.toString()
    ) {
      return res.status(403).json({ error: "Forbidden: Recipient outside your organization" });
    }

    const dmKey = getDmKey(userId, recipientId);
    await markConversationRead(userId, dmKey);
    const unreadCount = await emitUnreadCount(userId, ctx.user.organizationId);
    res.json({ ok: true, unreadCount });
  } catch (error) {
    console.error("Error in markConversationAsRead:", error);
    res.status(500).json({ error: "Failed to mark conversation as read" });
  }
};