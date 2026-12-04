import { RequestHandler } from "express";
import mongoose from "mongoose";
import { Notice, NoticeChannel, NoticeComment, NoticeAuditLog, NoticeReceipt, OrganizationFile, User, Team } from "../models";
import { emailSender } from "../../shared/sendMail";
import { getAppBaseUrl } from "../../shared/appUrl";
import { notifyInBackground } from "../services/notificationService";
import {
  requireNoticeAccess,
  canPublishToChannel,
} from "../lib/noticeAccess";
import {
  applyAudienceQueryParams,
  buildAudienceVisibilityFilter,
  getUserTeamIds,
  isNoticeAdmin,
} from "../lib/noticeAudience";
import { logNoticeAudit } from "../lib/noticeAudit";
import {
  markNoticeRead,
  markNoticeAcknowledged,
  getReceiptCountsForNotices,
  getUserReceiptFlags,
  buildReceiptRowsFromCollection,
} from "../lib/noticeReceiptStore";
import {
  getReceiptAt,
  hasReceipt,
  receiptCount,
  toAcknowledgedByIds,
  toSeenByIds,
} from "../lib/noticeReceipts";
import {
  assertOrgAttachmentUrls,
  InvalidAttachmentUrlError,
} from "../services/StorageService";
import { formatNoticeContentForEmail, formatNoticeAttachmentsForEmail } from "../lib/noticeEmailFormatter";

function noticeboardUrl(noticeId?: string) {
  const base = getAppBaseUrl();
  return noticeId ? `${base}/noticeboard/${noticeId}` : `${base}/noticeboard`;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Normalize + validate notice attachment payloads before persist. */
async function normalizeNoticeAttachments(
  organizationId: string,
  raw: unknown
): Promise<Array<{ url: string; filename: string; mimeType?: string; size?: number; fileId?: string }>> {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new InvalidAttachmentUrlError("Attachments must be an array");
  }

  const orgId = organizationId.toString();
  const out: Array<{ url: string; filename: string; mimeType?: string; size?: number; fileId?: string }> = [];

  for (const item of raw as any[]) {
    const fileId =
      typeof item?.fileId === "string" && mongoose.Types.ObjectId.isValid(item.fileId)
        ? item.fileId.trim()
        : undefined;
    let url = typeof item?.url === "string" ? item.url.trim() : "";
    let filename =
      (typeof item?.filename === "string" && item.filename.trim()) ||
      (typeof item?.name === "string" && item.name.trim()) ||
      "";
    let mimeType =
      typeof item?.mimeType === "string" && item.mimeType.includes("/")
        ? item.mimeType
        : typeof item?.type === "string" && item.type.includes("/")
          ? item.type
          : undefined;
    let size = typeof item?.size === "number" && Number.isFinite(item.size) ? item.size : undefined;

    // Prefer OrganizationFile registry (by fileId, then by url) so slight URL drift can't wipe attachments.
    let registered: any = null;
    if (fileId) {
      registered = await (OrganizationFile as any)
        .findOne({
          _id: fileId,
          organizationId: orgId,
          deletedAt: null,
        })
        .lean();
    }
    if (!registered && url) {
      registered = await (OrganizationFile as any)
        .findOne({
          organizationId: orgId,
          url,
          deletedAt: null,
        })
        .lean();
    }

    if (registered) {
      url = registered.url;
      filename = filename || registered.originalName || "attachment";
      mimeType = mimeType || registered.mimeType || undefined;
      size = size ?? registered.sizeBytes;
      out.push({
        url,
        filename,
        mimeType,
        size,
        fileId: registered._id.toString(),
      });
      continue;
    }

    if (!url || !filename) {
      throw new InvalidAttachmentUrlError("Each attachment needs a url and filename");
    }

    // Fall back to URL allow-list check for legacy rows not in OrganizationFile.
    await assertOrgAttachmentUrls(orgId, [{ url }]);
    out.push({ url, filename, mimeType, size, fileId });
  }

  return out;
}

async function sendNoticeEmails(options: {
  organizationId: string;
  audience: string;
  audienceTeamIds: string[];
  title: string;
  content: string;
  contentFormat?: string;
  noticeId: string;
  attachments?: Array<{ url: string; filename: string }>;
  actionUrl?: string;
  actionLabel?: string;
}) {
  let targetUsers: any[] = [];
  if (options.audience === "team" && options.audienceTeamIds.length > 0) {
    const teams = await Team.find({ _id: { $in: options.audienceTeamIds } }).lean();
    const memberIds = Array.from(
      new Set(teams.flatMap((t: any) => (t.members || []).map((m: any) => m.toString())))
    );
    targetUsers = await User.find({ _id: { $in: memberIds } })
      .select("email firstName lastName")
      .lean();
  } else {
    targetUsers = await User.find({ organizationId: options.organizationId })
      .select("email firstName lastName")
      .lean();
  }

  const link = noticeboardUrl(options.noticeId);
  const formattedContentHtml = formatNoticeContentForEmail(options.content, options.contentFormat);
  const attachmentsHtml = formatNoticeAttachmentsForEmail(options.attachments);

  const actionButtonHtml = options.actionUrl
    ? `<a href="${options.actionUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #0284c7; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px; margin-right: 8px;">
        ${escapeHtml(options.actionLabel || "Action Link")}
      </a>`
    : "";

  await Promise.all(
    targetUsers.map(async (u: any) => {
      if (!u.email) return;
      const subject = `[Noticeboard] ${options.title}`;
      const html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
          <div style="margin-bottom: 20px;">
            <span style="font-size: 20px; font-weight: 800; color: #06b6d4;">Kornest Noticeboard</span>
          </div>
          <div style="border-top: 1px solid #e2e8f0; padding-top: 20px;">
            <p style="font-size: 14px; font-weight: 600; color: #1e293b; margin: 0 0 12px 0;">Hello ${escapeHtml(u.firstName || "")},</p>
            <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 20px 0;">
              A new announcement has been published to the notice board:
            </p>
            <div style="background-color: #f8fafc; border-left: 4px solid #06b6d4; border-radius: 8px; padding: 18px; margin: 0 0 24px 0;">
              <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 8px 0;">${escapeHtml(options.title)}</h3>
              ${formattedContentHtml}
              ${attachmentsHtml}
            </div>
            <div style="margin-top: 16px;">
              ${actionButtonHtml}
              <a href="${link}" style="display: inline-block; background-color: #06b6d4; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px;">
                Open Noticeboard
              </a>
            </div>
          </div>
        </div>
      `;
      await emailSender(u.email, subject, html);
    })
  );
}

async function resolveAudienceUserIds(
  organizationId: string,
  audience: string,
  audienceTeamIds: string[]
): Promise<string[]> {
  if (audience === "team" && audienceTeamIds.length > 0) {
    const teams = await Team.find({ _id: { $in: audienceTeamIds } }).lean();
    return Array.from(
      new Set(teams.flatMap((t: any) => (t.members || []).map((m: any) => m.toString())))
    );
  }
  const users = await User.find({ organizationId }).select("_id").lean();
  return users.map((u: any) => u._id.toString());
}

async function seedDefaultData(organizationId: string, _authorId: string) {
  const channelCount = await NoticeChannel.countDocuments({ organizationId });
  if (channelCount > 0) return;

  console.log(`[Seeding Noticeboard] Creating empty default channels for organization: ${organizationId}`);

  await NoticeChannel.insertMany([
    {
      name: "Policies & compliance",
      slug: "policies-compliance",
      type: "organization",
      description: "Company policies, employee handbook updates, code of conduct, and legal compliance guides.",
      organizationId,
      isDefault: true,
      quickResources: [],
    },
    {
      name: "HR & people updates",
      slug: "hr-people-updates",
      type: "organization",
      description: "Benefits, holidays, policy changes, and team announcements from People Ops.",
      organizationId,
      isDefault: true,
      quickResources: [],
    },
    {
      name: "Engineering notices",
      slug: "engineering-notices",
      type: "department",
      description: "System architecture, deployments, infrastructure, and engineering-wide announcements.",
      organizationId,
      isDefault: true,
      quickResources: [],
    },
    {
      name: "Operations bulletin",
      slug: "operations-bulletin",
      type: "organization",
      description: "Management announcements, leave updates, office closures, and payroll details.",
      organizationId,
      isDefault: true,
      quickResources: [],
    },
  ]);
}

/** Drop seeded placeholder Quick Resources (url "#" / empty) from existing channels. */
async function clearPlaceholderQuickResources(organizationId: string) {
  try {
    const result = await NoticeChannel.updateMany(
      {
        organizationId,
        quickResources: {
          $elemMatch: {
            $or: [{ url: "#" }, { url: "" }, { url: null }, { url: { $exists: false } }],
          },
        },
      },
      { $set: { quickResources: [] } }
    );
    if (result.modifiedCount > 0) {
      console.log(
        `[Noticeboard] Cleared placeholder quick resources on ${result.modifiedCount} channel(s) for org ${organizationId}`
      );
    }
  } catch (error) {
    console.error("[Noticeboard] Failed to clear placeholder quick resources:", error);
  }
}

function enrichNotice(
  n: any,
  userId: string,
  commentCountMap: Map<string, number>,
  authorMap: Map<string, any>,
  receiptCounts?: Map<string, { seen: number; acked: number }>,
  userFlags?: Map<string, { hasRead: boolean; hasAcked: boolean }>
) {
  const noticeId = n._id.toString();
  const author = authorMap.get(n.authorId.toString());
  const seenByIds = toSeenByIds(n.seenBy);
  const ackByIds = toAcknowledgedByIds(n.acknowledgedBy);

  const hasReceiptData = receiptCounts?.has(noticeId);
  const hasUserReceiptData = userFlags?.has(noticeId);
  const counts = receiptCounts?.get(noticeId);
  const flags = userFlags?.get(noticeId);

  const seenCount = hasReceiptData ? counts!.seen : receiptCount(n.seenBy);
  const acknowledgedCount = hasReceiptData ? counts!.acked : receiptCount(n.acknowledgedBy);
  const hasRead = hasUserReceiptData ? flags!.hasRead : hasReceipt(n.seenBy, userId);
  const hasAcknowledged = hasUserReceiptData ? flags!.hasAcked : hasReceipt(n.acknowledgedBy, userId);

  return {
    ...n,
    id: noticeId,
    channelId: n.channelId?.toString?.() ?? n.channelId,
    organizationId: n.organizationId?.toString?.() ?? n.organizationId,
    authorId: n.authorId?.toString?.() ?? n.authorId,
    attachments: Array.isArray(n.attachments)
      ? n.attachments.map((a: any) => ({
          url: a.url,
          filename: a.filename || a.name || "attachment",
          mimeType: a.mimeType,
          size: a.size,
          fileId: a.fileId?.toString?.() ?? a.fileId,
        }))
      : [],
    authorName: author ? `${author.firstName} ${author.lastName}` : "Unknown",
    authorAvatarUrl: author?.avatarUrl,
    authorRole: author?.role || "member",
    seenBy: seenByIds,
    acknowledgedBy: ackByIds,
    seenCount,
    acknowledgedCount,
    commentCount: commentCountMap.get(noticeId) || 0,
    hasRead,
    hasAcknowledged,
    pendingAcknowledgment: n.actionRequired && !hasAcknowledged,
  };
}

async function enrichNoticesPage(page: any[], userId: string) {
  const authorIds = Array.from(new Set(page.map((n: any) => n.authorId.toString())));
  const authors = await User.find({ _id: { $in: authorIds } })
    .select("firstName lastName avatarUrl role")
    .lean();
  const authorMap = new Map(authors.map((a: any) => [a._id.toString(), a]));

  const noticeIds = page.map((n: any) => n._id);
  const [commentCounts, receiptCounts, userFlags] = await Promise.all([
    NoticeComment.aggregate([
      { $match: { noticeId: { $in: noticeIds } } },
      { $group: { _id: "$noticeId", count: { $sum: 1 } } },
    ]),
    getReceiptCountsForNotices(noticeIds),
    getUserReceiptFlags(userId, noticeIds),
  ]);
  const commentCountMap = new Map(commentCounts.map((c: any) => [c._id.toString(), c.count]));

  return page.map((n: any) =>
    enrichNotice(n, userId, commentCountMap, authorMap, receiptCounts, userFlags)
  );
}

async function buildLegacyReceiptRows(notice: any, audienceUserIds: string[]) {
  const users = await User.find({ _id: { $in: audienceUserIds } })
    .select("firstName lastName email")
    .lean();

  return users.map((u: any) => {
    const uid = u._id.toString();
    const readAt = getReceiptAt(notice.seenBy, uid, "readAt");
    const ackAt = getReceiptAt(notice.acknowledgedBy, uid, "ackAt");
    const hasRead = hasReceipt(notice.seenBy, uid);
    const hasAcked = hasReceipt(notice.acknowledgedBy, uid);
    return {
      userId: uid,
      name: `${u.firstName} ${u.lastName}`,
      email: u.email || "",
      hasRead,
      hasAcknowledged: hasAcked,
      readAt: readAt?.toISOString() || null,
      ackAt: ackAt?.toISOString() || null,
      status: hasAcked ? ("acknowledged" as const) : hasRead ? ("read" as const) : ("pending" as const),
    };
  });
}

async function logNoticeUpdateAudits(
  before: any,
  after: any,
  access: { organizationId: string; userId: string; userName?: string }
) {
  const noticeId = after._id.toString();
  const base = {
    organizationId: access.organizationId,
    noticeId,
    actorId: access.userId,
    actorName: access.userName,
  };

  if (before.status !== after.status) {
    if (after.status === "published") {
      await logNoticeAudit({
        ...base,
        action: before.status === "archived" ? "restored" : "published",
      });
    } else if (after.status === "scheduled") {
      await logNoticeAudit({ ...base, action: "scheduled" });
    } else if (after.status === "archived") {
      await logNoticeAudit({ ...base, action: "archived" });
    }
  }

  if (before.isPinned !== after.isPinned) {
    await logNoticeAudit({
      ...base,
      action: after.isPinned ? "pinned" : "unpinned",
    });
  }

  await logNoticeAudit({ ...base, action: "updated" });
}

function buildCursorClause(cursor: string) {
  const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
    createdAt: string;
    id: string;
  };
  const cursorDate = new Date(decoded.createdAt);
  const cursorId = new mongoose.Types.ObjectId(decoded.id);
  return {
    $or: [
      { createdAt: { $lt: cursorDate } },
      { createdAt: cursorDate, _id: { $lt: cursorId } },
    ],
  };
}

function encodeNextCursor(last: any): string {
  return Buffer.from(
    JSON.stringify({ createdAt: last.createdAt, id: last._id.toString() }),
    "utf8"
  ).toString("base64url");
}

async function applyVisibilityToQuery(
  query: any,
  userId: string,
  userRole: string,
  organizationId: string,
  scope?: string
) {
  const teamIds = await getUserTeamIds(userId, organizationId);
  const visibility = buildAudienceVisibilityFilter({
    userId,
    teamIds,
    userRole,
    scope,
  });
  if (visibility) {
    if (query.$and) {
      query.$and.push(visibility);
    } else {
      Object.assign(query, visibility);
    }
  }
}

async function noticeVisibleToUser(
  notice: any,
  userId: string,
  userRole: string,
  organizationId: string
): Promise<boolean> {
  if (isNoticeAdmin(userRole)) return true;

  const status = notice.status;
  if (status === "draft" || status === "scheduled") {
    return notice.authorId.toString() === userId;
  }

  const teamIds = await getUserTeamIds(userId, organizationId);
  const visibility = buildAudienceVisibilityFilter({ userId, teamIds, userRole });
  if (!visibility) return true;

  const found = await Notice.findOne({
    _id: notice._id,
    organizationId,
    ...visibility,
  }).lean();
  return !!found;
}

async function searchNoticesQuery(
  baseQuery: any,
  q: string,
  limit: number
): Promise<any[]> {
  const trimmed = q.trim();
  if (!trimmed) {
    return Notice.find(baseQuery)
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(limit + 1)
      .lean();
  }

  try {
    const textQuery = { ...baseQuery, $text: { $search: trimmed } };
    const results = await Notice.find(textQuery, { score: { $meta: "textScore" } })
      .sort({ score: { $meta: "textScore" }, createdAt: -1 })
      .limit(limit + 1)
      .lean();
    if (results.length > 0) return results;
  } catch {
    // text index may not exist yet — fall through to regex
  }

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, "i");
  const regexQuery = {
    ...baseQuery,
    $and: [
      ...(baseQuery.$and || []),
      { $or: [{ title: regex }, { content: regex }, { tags: regex }] },
    ],
  };
  return Notice.find(regexQuery)
    .sort({ isPinned: -1, createdAt: -1 })
    .limit(limit + 1)
    .lean();
}

// GET /api/notices/channels
export const getChannels: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId } = access;
    await seedDefaultData(organizationId, userId);
    await clearPlaceholderQuickResources(organizationId);

    const channels = await NoticeChannel.find({ organizationId }).sort({ createdAt: 1 }).lean();
    res.json({
      channels: channels.map((c: any) => ({
        ...c,
        id: c._id.toString(),
        publishers: (c.publishers || []).map((p: any) => p.toString()),
        teamId: c.teamId ? c.teamId.toString() : undefined,
      })),
    });
  } catch (error) {
    console.error("Failed to get channels:", error);
    res.status(500).json({ error: "Failed to get channels" });
  }
};

// POST /api/notices/channels
export const createChannel: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    if (!isNoticeAdmin(access.userRole)) {
      return res.status(403).json({ error: "Only admins and owners can create channels" });
    }

    const { organizationId } = access;
    const { name, type, description, teamId, publishers, quickResources } = req.body;
    if (!name || !type) return res.status(400).json({ error: "Name and type are required" });
    if (!["organization", "department"].includes(type)) {
      return res.status(400).json({ error: "Type must be organization or department" });
    }

    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    if (!slug) return res.status(400).json({ error: "Name must include letters or numbers" });

    const existing = await NoticeChannel.findOne({ organizationId, slug }).lean();
    if (existing) {
      return res.status(409).json({ error: "A channel with this name already exists" });
    }

    const newChannel = new NoticeChannel({
      name: String(name).trim(),
      slug,
      type,
      description: description ? String(description).trim() : undefined,
      organizationId,
      teamId,
      publishers: publishers || [],
      quickResources: quickResources || [],
      isDefault: false,
    });

    await newChannel.save();
    res.status(201).json({ channel: { ...newChannel.toJSON(), id: newChannel._id.toString() } });
  } catch (error) {
    console.error("Failed to create channel:", error);
    res.status(500).json({ error: "Failed to create channel" });
  }
};

// PATCH /api/notices/channels/:id
export const updateChannel: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    if (!isNoticeAdmin(access.userRole)) {
      return res.status(403).json({ error: "Only admins and owners can update channels" });
    }

    const { id } = req.params;
    const channel = await NoticeChannel.findOne({ _id: id, organizationId: access.organizationId });
    if (!channel) return res.status(404).json({ error: "Channel not found" });

    const { name, description, publishers, quickResources, type } = req.body;
    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) return res.status(400).json({ error: "Name cannot be empty" });
      const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      if (!slug) return res.status(400).json({ error: "Name must include letters or numbers" });
      const existing = await NoticeChannel.findOne({
        organizationId: access.organizationId,
        slug,
        _id: { $ne: channel._id },
      }).lean();
      if (existing) {
        return res.status(409).json({ error: "A channel with this name already exists" });
      }
      channel.name = trimmed;
      channel.slug = slug;
    }
    if (description !== undefined) channel.description = description ? String(description).trim() : "";
    if (type !== undefined) {
      if (!["organization", "department"].includes(type)) {
        return res.status(400).json({ error: "Type must be organization or department" });
      }
      channel.type = type;
    }
    if (publishers !== undefined) channel.publishers = publishers;
    if (quickResources !== undefined) channel.quickResources = quickResources;

    await channel.save();
    res.json({ channel: { ...channel.toJSON(), id: channel._id.toString() } });
  } catch (error) {
    console.error("Failed to update channel:", error);
    res.status(500).json({ error: "Failed to update channel" });
  }
};

// DELETE /api/notices/channels/:id
export const deleteNoticeChannel: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    if (!isNoticeAdmin(access.userRole)) {
      return res.status(403).json({ error: "Only admins and owners can delete channels" });
    }

    const { id } = req.params;
    const channel = await NoticeChannel.findOne({ _id: id, organizationId: access.organizationId });
    if (!channel) return res.status(404).json({ error: "Channel not found" });

    if (channel.isDefault) {
      return res.status(400).json({
        error: "Default channels cannot be deleted. You can rename or edit their description instead.",
      });
    }

    const noticeCount = await Notice.countDocuments({
      organizationId: access.organizationId,
      channelId: channel._id,
    });
    if (noticeCount > 0) {
      return res.status(400).json({
        error: `Cannot delete channel with ${noticeCount} notice(s). Archive or move them first.`,
      });
    }

    await NoticeChannel.deleteOne({ _id: channel._id });
    res.json({ success: true, id: channel._id.toString() });
  } catch (error) {
    console.error("Failed to delete channel:", error);
    res.status(500).json({ error: "Failed to delete channel" });
  }
};

// GET /api/notices
export const getNotices: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    await seedDefaultData(organizationId, userId);

    const { channelId, view, priority, teamId, audience, scope, limit: limitRaw, cursor, noticeType } = req.query;

    const limit = Math.min(Math.max(parseInt(String(limitRaw || "20"), 10) || 20, 1), 100);

    const query: any = { organizationId };

    if (view === "archive") {
      query.status = "archived";
    } else if (view === "draft") {
      query.status = "draft";
      if (!isNoticeAdmin(userRole)) {
        query.authorId = new mongoose.Types.ObjectId(userId);
      }
    } else if (view === "scheduled") {
      if (!isNoticeAdmin(userRole)) {
        return res.status(403).json({ error: "Only admins can view scheduled notices" });
      }
      query.status = "scheduled";
    } else {
      query.status = "published";
      query.$and = [
        {
          $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        },
      ];
    }

    if (channelId && mongoose.Types.ObjectId.isValid(channelId as string)) {
      query.channelId = channelId;
    }

    if (priority) {
      query.priority = priority;
    }

    if (noticeType && typeof noticeType === "string") {
      query.noticeType = noticeType;
    }

    if (view === "pinned") {
      query.isPinned = true;
    } else if (view === "urgent") {
      query.priority = "urgent";
    }

    applyAudienceQueryParams(query, {
      audience: audience as string | undefined,
      teamId: teamId as string | undefined,
    });

    if (view !== "draft" && view !== "scheduled") {
      await applyVisibilityToQuery(query, userId, userRole, organizationId, scope as string | undefined);
    }

    if (cursor && typeof cursor === "string") {
      try {
        const cursorClause = buildCursorClause(cursor);
        if (query.$and) {
          query.$and.push(cursorClause);
        } else {
          query.$and = [cursorClause];
        }
      } catch {
        return res.status(400).json({ error: "Invalid cursor" });
      }
    }

    const notices = await Notice.find(query)
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = notices.length > limit;
    const page = hasMore ? notices.slice(0, limit) : notices;
    const responseNotices = await enrichNoticesPage(page, userId);

    let nextCursor: string | null = null;
    if (hasMore && page.length > 0) {
      nextCursor = encodeNextCursor(page[page.length - 1]);
    }

    res.json({ notices: responseNotices, nextCursor, hasMore });
  } catch (error) {
    console.error("Failed to fetch notices:", error);
    res.status(500).json({ error: "Failed to fetch notices" });
  }
};

// GET /api/notices/stats
export const getStats: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const orgOid = new mongoose.Types.ObjectId(organizationId);
    const now = new Date();
    const userOid = new mongoose.Types.ObjectId(userId);

    const teamIds = await getUserTeamIds(userId, organizationId);
    const visibility = buildAudienceVisibilityFilter({
      userId,
      teamIds,
      userRole,
      scope: req.query.scope as string | undefined,
    });

    const publishedBase: any = {
      organizationId: orgOid,
      status: "published",
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
    };

    const channelIdRaw = typeof req.query.channelId === "string" ? req.query.channelId.trim() : "";
    if (channelIdRaw) {
      if (!mongoose.Types.ObjectId.isValid(channelIdRaw)) {
        return res.status(400).json({ error: "Invalid channelId" });
      }
      publishedBase.channelId = new mongoose.Types.ObjectId(channelIdRaw);
    }

    if (visibility) {
      publishedBase.$and = [visibility];
    }

    const notSeenClause = {
      $nor: [{ seenBy: userOid }, { "seenBy.userId": userOid }],
    };
    const notAckedClause = {
      $nor: [{ acknowledgedBy: userOid }, { "acknowledgedBy.userId": userOid }],
    };

    const draftsQuery: any = { organizationId: orgOid, status: "draft" };
    if (!isNoticeAdmin(userRole)) {
      draftsQuery.authorId = userOid;
    }

    const [total, unread, actionRequired, urgent, pinned, archived, scheduled, drafts] = await Promise.all([
      Notice.countDocuments(publishedBase),
      Notice.countDocuments({ ...publishedBase, ...notSeenClause }),
      Notice.countDocuments({
        ...publishedBase,
        actionRequired: true,
        ...notAckedClause,
      }),
      Notice.countDocuments({ ...publishedBase, priority: "urgent" }),
      Notice.countDocuments({ ...publishedBase, isPinned: true }),
      Notice.countDocuments({ organizationId: orgOid, status: "archived" }),
      isNoticeAdmin(userRole)
        ? Notice.countDocuments({ organizationId: orgOid, status: "scheduled" })
        : Promise.resolve(0),
      Notice.countDocuments(draftsQuery),
    ]);

    const published = await Notice.find(publishedBase).select("seenBy").lean();
    const memberCount = await User.countDocuments({ organizationId: orgOid });
    let readRate = 0;
    if (published.length > 0 && memberCount > 0) {
      const ratioSum = published.reduce((sum: number, n: any) => {
        const seen = receiptCount(n.seenBy);
        return sum + Math.min(1, seen / memberCount);
      }, 0);
      readRate = Math.round((ratioSum / published.length) * 100);
    }

    res.json({
      stats: { total, unread, actionRequired, urgent, pinned, archived, scheduled, drafts, readRate },
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch stats" });
  }
};

// GET /api/notices/search
export const searchNotices: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { q = "", limit: limitRaw, cursor, scope } = req.query;

    const limit = Math.min(Math.max(parseInt(String(limitRaw || "20"), 10) || 20, 1), 100);

  const trimmed = String(q).trim();
    if (trimmed.length > 0 && trimmed.length < 2) {
      return res.status(400).json({ error: "Search query must be at least 2 characters" });
    }

    const query: any = {
      organizationId,
      status: "published",
      $and: [
        {
          $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }],
        },
      ],
    };

    await applyVisibilityToQuery(query, userId, userRole, organizationId, scope as string | undefined);

    if (cursor && typeof cursor === "string") {
      try {
        const cursorClause = buildCursorClause(cursor);
        query.$and.push(cursorClause);
      } catch {
        return res.status(400).json({ error: "Invalid cursor" });
      }
    }

    const notices = await searchNoticesQuery(query, trimmed, limit);
    const hasMore = notices.length > limit;
    const page = hasMore ? notices.slice(0, limit) : notices;
    const responseNotices = await enrichNoticesPage(page, userId);

    let nextCursor: string | null = null;
    if (hasMore && page.length > 0) {
      nextCursor = encodeNextCursor(page[page.length - 1]);
    }

    res.json({ notices: responseNotices, nextCursor, hasMore });
  } catch (error) {
    console.error("Failed to search notices:", error);
    res.status(500).json({ error: "Failed to search notices" });
  }
};

// GET /api/notices/:id
export const getNoticeById: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { id } = req.params;

    const notice = await Notice.findOne({ _id: id, organizationId }).lean();
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    const visible = await noticeVisibleToUser(notice, userId, userRole, organizationId);
    if (!visible) return res.status(404).json({ error: "Notice not found" });

    const [enriched] = await enrichNoticesPage([notice], userId);
    res.json({ notice: enriched });
  } catch (error) {
    console.error("Failed to get notice:", error);
    res.status(500).json({ error: "Failed to get notice" });
  }
};

// POST /api/notices
export const createNotice: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    const { organizationId, userId, userRole } = access;

    const {
      title,
      content,
      contentFormat,
      noticeType,
      channelId,
      priority,
      isPinned,
      actionRequired,
      actionLabel,
      actionUrl,
      tags,
      attachments,
      audience,
      audienceTeamIds,
      publishedAt,
      expiresAt,
      sendEmailNotification,
      sendAckReminders,
      status: requestedStatus,
    } = req.body;

    if (!title || !content || !channelId) {
      return res.status(400).json({ error: "Title, content, and channel are required" });
    }

    const publishAt = publishedAt ? new Date(publishedAt) : new Date();
    const isFuture = publishAt.getTime() > Date.now() + 30_000;
    let status: "draft" | "scheduled" | "published" = "published";
    if (requestedStatus === "draft") {
      status = "draft";
    } else if (isFuture) {
      status = "scheduled";
    }

    if (status !== "draft") {
      const allowed = await canPublishToChannel(userId, userRole, channelId, organizationId);
      if (!allowed) {
        return res.status(403).json({ error: "Not authorized to publish to this channel" });
      }
    }

    let normalizedAttachments: Awaited<ReturnType<typeof normalizeNoticeAttachments>> = [];
    try {
      normalizedAttachments = await normalizeNoticeAttachments(organizationId, attachments);
    } catch (err) {
      if (err instanceof InvalidAttachmentUrlError || (err as any)?.name === "InvalidAttachmentUrlError") {
        return res.status(400).json({ error: (err as Error).message });
      }
      throw err;
    }

    const newNotice = new Notice({
      title,
      content,
      contentFormat: contentFormat || "plain",
      noticeType: noticeType || "general",
      channelId,
      organizationId,
      authorId: userId,
      priority: priority || "normal",
      status,
      isPinned: isPinned || false,
      actionRequired: actionRequired || false,
      actionLabel: actionLabel || "Acknowledge",
      actionUrl,
      tags: tags || [],
      attachments: normalizedAttachments,
      audience: audience || "all_staff",
      audienceTeamIds: audienceTeamIds || [],
      seenBy: [{ userId: new mongoose.Types.ObjectId(userId), readAt: new Date() }],
      publishedAt: publishAt,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      sendEmailOnPublish: !!sendEmailNotification || audience === "team",
      sendAckReminders: sendAckReminders === true,
    });

    await newNotice.save();
    const noticeId = newNotice._id.toString();

    const auditBase = {
      organizationId,
      noticeId,
      actorId: userId,
      actorName: access.userName,
    };
    await logNoticeAudit({ ...auditBase, action: "created" });
    if (status === "scheduled") {
      await logNoticeAudit({ ...auditBase, action: "scheduled" });
    } else if (status === "published") {
      await logNoticeAudit({ ...auditBase, action: "published" });
    }

    if (status === "published") {
      const authorName = access.userName;

      notifyInBackground(
        (async () => {
          const { notifyNoticePublished } = await import("../services/notificationService");
          const audienceUserIds = await resolveAudienceUserIds(
            organizationId,
            audience || "all_staff",
            (audienceTeamIds || []).map(String)
          );
          await notifyNoticePublished({
            organizationId,
            noticeId,
            title,
            content,
            audienceUserIds,
            authorId: userId,
            authorName,
            actionRequired: actionRequired || false,
          });
        })()
      );

      if (sendEmailNotification || audience === "team") {
        void (async () => {
          try {
            await sendNoticeEmails({
              organizationId,
              audience: audience || "all_staff",
              audienceTeamIds: (audienceTeamIds || []).map(String),
              title,
              content,
              contentFormat,
              noticeId,
              attachments: normalizedAttachments,
              actionUrl,
              actionLabel,
            });
          } catch (mailErr) {
            console.error("Noticeboard background email sending error:", mailErr);
          }
        })();
      }
    }

    res.status(201).json({
      notice: {
        ...newNotice.toJSON(),
        id: noticeId,
        attachments: normalizedAttachments,
      },
    });
  } catch (error) {
    console.error("Failed to publish notice:", error);
    if (error instanceof InvalidAttachmentUrlError) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: "Failed to publish notice" });
  }
};

// PATCH /api/notices/:id
export const updateNotice: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId });
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    if (!isNoticeAdmin(userRole) && notice.authorId.toString() !== userId) {
      return res.status(403).json({ error: "Unauthorized to edit this notice" });
    }

    const wasUnpublished = notice.status === "scheduled" || notice.status === "draft";
    const beforeState = notice.toObject();
    const fields = [
      "title",
      "content",
      "contentFormat",
      "noticeType",
      "channelId",
      "priority",
      "status",
      "isPinned",
      "actionRequired",
      "actionLabel",
      "actionUrl",
      "tags",
      "attachments",
      "audience",
      "audienceTeamIds",
      "expiresAt",
      "publishedAt",
      "sendEmailOnPublish",
      "sendAckReminders",
    ];

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === "expiresAt" || field === "publishedAt") {
          (notice as any)[field] = req.body[field] ? new Date(req.body[field]) : null;
        } else if (field === "attachments") {
          // handled below after validation
        } else {
          (notice as any)[field] = req.body[field];
        }
      }
    });

    if (req.body.attachments !== undefined) {
      try {
        const normalizedAttachments = await normalizeNoticeAttachments(
          organizationId,
          req.body.attachments
        );
        notice.set("attachments", normalizedAttachments);
        notice.markModified("attachments");
      } catch (err) {
        if (err instanceof InvalidAttachmentUrlError || (err as any)?.name === "InvalidAttachmentUrlError") {
          return res.status(400).json({ error: (err as Error).message });
        }
        throw err;
      }
    }

    if (
      notice.status !== "archived" &&
      notice.status !== "draft" &&
      notice.publishedAt &&
      notice.publishedAt.getTime() > Date.now() + 30_000
    ) {
      notice.status = "scheduled";
    }

    if (notice.status === "published" && wasUnpublished) {
      const channelId = notice.channelId.toString();
      const allowed = await canPublishToChannel(userId, userRole, channelId, organizationId);
      if (!allowed) {
        return res.status(403).json({ error: "Not authorized to publish to this channel" });
      }
    }

    await notice.save();

    await logNoticeUpdateAudits(beforeState, notice.toObject(), {
      organizationId,
      userId,
      userName: access.userName,
    });

    const justPublished = wasUnpublished && notice.status === "published";

    if (justPublished) {
      const noticeId = notice._id.toString();
      const title = notice.title;
      const content = notice.content;
      notifyInBackground(
        (async () => {
          const { notifyNoticePublished } = await import("../services/notificationService");
          const audienceUserIds = await resolveAudienceUserIds(
            organizationId,
            notice.audience,
            (notice.audienceTeamIds || []).map((x: any) => x.toString())
          );
          await notifyNoticePublished({
            organizationId,
            noticeId,
            title,
            content,
            audienceUserIds,
            authorId: notice.authorId.toString(),
            authorName: access.userName,
            actionRequired: !!notice.actionRequired,
          });
        })()
      );
    }

    const fresh = await Notice.findOne({ _id: notice._id }).lean();
    const [enriched] = await enrichNoticesPage([fresh], userId);
    res.json({ notice: enriched });
  } catch (error) {
    console.error("Failed to update notice:", error);
    res.status(500).json({ error: "Failed to update notice" });
  }
};

// DELETE /api/notices/:id
export const deleteNotice: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId });
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    if (!isNoticeAdmin(userRole) && notice.authorId.toString() !== userId) {
      return res.status(403).json({ error: "Unauthorized to delete this notice" });
    }

    await logNoticeAudit({
      organizationId,
      noticeId: id,
      actorId: userId,
      actorName: access.userName,
      action: "deleted",
    });

    await NoticeComment.deleteMany({ noticeId: id, organizationId });
    await Notice.deleteOne({ _id: id });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete notice" });
  }
};

// POST /api/notices/:id/read
export const markAsRead: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    const { organizationId, userId } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId });
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    await markNoticeRead(notice, userId, organizationId);

    await logNoticeAudit({
      organizationId,
      noticeId: id,
      actorId: userId,
      actorName: access.userName,
      action: "read",
    });

    const { markNotificationsReadByEntity } = await import("../services/notificationService");
    await markNotificationsReadByEntity(userId, "notice", id);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to mark notice as read" });
  }
};

// POST /api/notices/:id/acknowledge
export const acknowledgeNotice: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    const { organizationId, userId } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId });
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    await markNoticeAcknowledged(notice, userId, organizationId);

    await logNoticeAudit({
      organizationId,
      noticeId: id,
      actorId: userId,
      actorName: access.userName,
      action: "acknowledged",
    });

    const { markNotificationsReadByEntity } = await import("../services/notificationService");
    await markNotificationsReadByEntity(userId, "notice", id);

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to acknowledge notice" });
  }
};

// GET /api/notices/:id/receipts
export const getNoticeReceipts: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId }).lean();
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    const isAuthor = (notice as any).authorId.toString() === userId;
    if (!isNoticeAdmin(userRole) && !isAuthor) {
      return res.status(403).json({ error: "Only admins or the author can view receipts" });
    }

    const audienceUserIds = await resolveAudienceUserIds(
      organizationId,
      (notice as any).audience,
      ((notice as any).audienceTeamIds || []).map((x: any) => x.toString())
    );

    const users = await User.find({ _id: { $in: audienceUserIds } })
      .select("firstName lastName email")
      .lean();

    const receiptDocCount = await NoticeReceipt.countDocuments({ noticeId: id });
    const receipts =
      receiptDocCount > 0
        ? await buildReceiptRowsFromCollection(id, audienceUserIds, users as any[])
        : await buildLegacyReceiptRows(notice, audienceUserIds);

    const seenCount =
      receiptDocCount > 0
        ? receipts.filter((r) => r.hasRead).length
        : receiptCount((notice as any).seenBy);
    const acknowledgedCount =
      receiptDocCount > 0
        ? receipts.filter((r) => r.hasAcknowledged).length
        : receiptCount((notice as any).acknowledgedBy);

    res.json({
      noticeId: id,
      actionRequired: !!(notice as any).actionRequired,
      audienceCount: audienceUserIds.length,
      seenCount,
      acknowledgedCount,
      receipts,
    });
  } catch (error) {
    console.error("Failed to get notice receipts:", error);
    res.status(500).json({ error: "Failed to get receipts" });
  }
};

// GET /api/notices/:id/receipts/export
export const exportNoticeReceipts: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId }).lean();
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    const isAuthor = (notice as any).authorId.toString() === userId;
    if (!isNoticeAdmin(userRole) && !isAuthor) {
      return res.status(403).json({ error: "Only admins or the author can export receipts" });
    }

    const audienceUserIds = await resolveAudienceUserIds(
      organizationId,
      (notice as any).audience,
      ((notice as any).audienceTeamIds || []).map((x: any) => x.toString())
    );

    const users = await User.find({ _id: { $in: audienceUserIds } })
      .select("firstName lastName email")
      .lean();

    const receiptDocCount = await NoticeReceipt.countDocuments({ noticeId: id });
    const receiptRows =
      receiptDocCount > 0
        ? await buildReceiptRowsFromCollection(id, audienceUserIds, users as any[])
        : await buildLegacyReceiptRows(notice, audienceUserIds);

    const rows = [
      ["Name", "Email", "Status", "Read At", "Acknowledged At"],
      ...receiptRows.map((r) => [
        r.name,
        r.email,
        r.status,
        r.readAt || "",
        r.ackAt || "",
      ]),
    ];

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const safeTitle = String((notice as any).title || "notice")
      .replace(/[^a-z0-9-_]+/gi, "-")
      .slice(0, 40);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="notice-acks-${safeTitle}.csv"`);
    res.send(csv);
  } catch (error) {
    console.error("Failed to export notice receipts:", error);
    res.status(500).json({ error: "Failed to export receipts" });
  }
};

// GET /api/notices/:id/audit
export const getNoticeAuditLogs: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId }).lean();
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    const isAuthor = (notice as any).authorId.toString() === userId;
    if (!isNoticeAdmin(userRole) && !isAuthor) {
      return res.status(403).json({ error: "Only admins or the author can view audit logs" });
    }

    const logs = await NoticeAuditLog.find({ noticeId: id, organizationId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      noticeId: id,
      logs: logs.map((log: any) => ({
        id: log._id.toString(),
        noticeId: log.noticeId.toString(),
        organizationId: log.organizationId.toString(),
        actorId: log.actorId.toString(),
        actorName: log.actorName,
        action: log.action,
        meta: log.meta,
        createdAt: log.createdAt,
      })),
    });
  } catch (error) {
    console.error("Failed to get notice audit logs:", error);
    res.status(500).json({ error: "Failed to get audit logs" });
  }
};

// GET /api/notices/:id/comments
export const getNoticeComments: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res);
    if (!access) return;

    const { organizationId } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId });
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    const comments = await NoticeComment.find({ noticeId: id, organizationId })
      .sort({ createdAt: 1 })
      .lean();

    const authorIds = Array.from(new Set(comments.map((c: any) => c.authorId.toString())));
    const authors = await User.find({ _id: { $in: authorIds } })
      .select("firstName lastName avatarUrl role")
      .lean();
    const authorMap = new Map(authors.map((a: any) => [a._id.toString(), a]));

    const responseComments = comments.map((c: any) => {
      const author = authorMap.get(c.authorId.toString());
      return {
        ...c,
        id: c._id.toString(),
        authorName: author ? `${author.firstName} ${author.lastName}` : "Unknown",
        authorAvatarUrl: author?.avatarUrl,
        authorRole: author?.role || "member",
      };
    });

    res.json({ comments: responseComments });
  } catch (error) {
    console.error("Failed to fetch notice comments:", error);
    res.status(500).json({ error: "Failed to fetch comments" });
  }
};

// POST /api/notices/:id/comments
export const createNoticeComment: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    const { organizationId, userId } = access;
    const { id } = req.params;
    const notice = await Notice.findOne({ _id: id, organizationId, status: "published" });
    if (!notice) return res.status(404).json({ error: "Notice not found" });

    const { content } = req.body;
    if (!content || typeof content !== "string" || !content.trim()) {
      return res.status(400).json({ error: "Comment content is required" });
    }

    const trimmed = content.trim();
    if (trimmed.length > 2000) {
      return res.status(400).json({ error: "Comment must be 2000 characters or less" });
    }

    const newComment = new NoticeComment({
      noticeId: id,
      organizationId,
      authorId: userId,
      content: trimmed,
    });

    await newComment.save();

    const author = await User.findById(userId).select("firstName lastName avatarUrl role").lean();

    res.status(201).json({
      comment: {
        ...newComment.toJSON(),
        id: newComment._id.toString(),
        authorName: author ? `${author.firstName} ${author.lastName}` : "Unknown",
        authorAvatarUrl: author?.avatarUrl,
        authorRole: author?.role || "member",
      },
    });
  } catch (error) {
    console.error("Failed to create notice comment:", error);
    res.status(500).json({ error: "Failed to post comment" });
  }
};

// DELETE /api/notices/:id/comments/:commentId
export const deleteNoticeComment: RequestHandler = async (req, res) => {
  try {
    const access = await requireNoticeAccess(req, res, { write: true });
    if (!access) return;

    const { organizationId, userId, userRole } = access;
    const { id, commentId } = req.params;
    const comment = await NoticeComment.findOne({
      _id: commentId,
      noticeId: id,
      organizationId,
    });
    if (!comment) return res.status(404).json({ error: "Comment not found" });

    const isAuthor = comment.authorId.toString() === userId;
    if (!isAuthor && !isNoticeAdmin(userRole)) {
      return res.status(403).json({ error: "You can only delete your own comments" });
    }

    await NoticeComment.deleteOne({ _id: commentId });
    res.json({ success: true });
  } catch (error) {
    console.error("Failed to delete notice comment:", error);
    res.status(500).json({ error: "Failed to delete comment" });
  }
};
