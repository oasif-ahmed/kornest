import { RequestHandler } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { z } from "zod";
import { requirePlatformAdmin } from "../lib/platformAuth";
import { Organization, OrganizationFile, User } from "../models";
import { SupportArticle as SupportArticleModel } from "../models/SupportArticle";
import { SupportTicket as SupportTicketModel } from "../models/SupportTicket";
import {
  StorageQuotaError,
  uploadForOrganization,
} from "../services/StorageService";
import { SUPPORT_CATEGORIES } from "../../shared/supportContent";
import type {
  SupportTicket,
  SupportTicketMessage,
  SupportTicketAttachment,
} from "../../shared/support";

const CATEGORY_IDS = [
  "account",
  "billing",
  "api",
  "security",
  "workspace",
  "other",
] as const;

const STATUSES = ["open", "in_progress", "waiting", "resolved", "closed"] as const;
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

const articleInputSchema = z.object({
  categoryId: z.enum(CATEGORY_IDS),
  title: z.string().trim().min(1, "Title is required").max(200),
  summary: z.string().trim().min(1, "Summary is required").max(2000),
  href: z.string().trim().max(2048).optional().or(z.literal("")),
  isPublished: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

const updateTicketSchema = z.object({
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
});

const attachmentInputSchema = z.object({
  name: z.string().trim().min(1).max(255),
  url: z.string().trim().min(1).max(2048),
  fileId: z.string().trim().optional(),
  mimeType: z.string().trim().max(255).optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
});

const replySchema = z.object({
  body: z.string().trim().max(10000).default(""),
  attachments: z.array(attachmentInputSchema).max(5).optional(),
});

const supportUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

class InvalidSupportAttachmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSupportAttachmentError";
  }
}

function inferMimeType(name?: string, url?: string): string | undefined {
  const target = `${name || ""} ${url || ""}`.toLowerCase();
  if (/\.jpe?g(?:\?|$)/i.test(target)) return "image/jpeg";
  if (/\.png(?:\?|$)/i.test(target)) return "image/png";
  if (/\.gif(?:\?|$)/i.test(target)) return "image/gif";
  if (/\.webp(?:\?|$)/i.test(target)) return "image/webp";
  if (/\.bmp(?:\?|$)/i.test(target)) return "image/bmp";
  if (/\.svg(?:\?|$)/i.test(target)) return "image/svg+xml";
  if (/\.heic(?:\?|$)/i.test(target)) return "image/heic";
  if (/\.heif(?:\?|$)/i.test(target)) return "image/heif";
  if (/\.avif(?:\?|$)/i.test(target)) return "image/avif";
  if (/\.pdf(?:\?|$)/i.test(target)) return "application/pdf";
  return undefined;
}

function serializeAttachment(a: any): SupportTicketAttachment {
  const mimeType =
    (typeof a.mimeType === "string" && a.mimeType.trim()) ||
    inferMimeType(a.name, a.url);
  return {
    name: a.name,
    url: a.url,
    ...(a.fileId ? { fileId: a.fileId.toString?.() ?? String(a.fileId) } : {}),
    ...(mimeType ? { mimeType } : {}),
    ...(typeof a.sizeBytes === "number" ? { sizeBytes: a.sizeBytes } : {}),
  };
}

function serializeMessage(msg: any): SupportTicketMessage {
  const attachments = Array.isArray(msg.attachments)
    ? msg.attachments.filter((a: any) => a?.url && a?.name).map(serializeAttachment)
    : [];
  return {
    id: msg._id?.toString?.() ?? msg.id?.toString?.() ?? String(msg._id ?? ""),
    author: msg.author,
    authorName: msg.authorName,
    body: msg.body,
    createdAt: new Date(msg.createdAt).toISOString(),
    ...(attachments.length > 0 ? { attachments } : {}),
  };
}

function serializeTicket(doc: any, includeMessages = true): SupportTicket {
  const raw = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const id = raw.id ?? raw._id?.toString();
  const ticketAttachments = Array.isArray(raw.attachments)
    ? raw.attachments.filter((a: any) => a?.url && a?.name).map(serializeAttachment)
    : [];

  let messages: SupportTicketMessage[] | undefined;
  if (includeMessages) {
    messages = Array.isArray(raw.messages) ? raw.messages.map(serializeMessage) : [];

    const userMessages = messages.filter((m) => m.author === "user");
    if (
      userMessages.length === 1 &&
      !(userMessages[0].attachments?.length) &&
      ticketAttachments.length > 0
    ) {
      const onlyId = userMessages[0].id;
      messages = messages.map((m) =>
        m.id === onlyId ? { ...m, attachments: ticketAttachments } : m
      );
    }
  }

  return {
    id,
    number: raw.number,
    subject: raw.subject,
    categoryId: raw.categoryId,
    priority: raw.priority,
    status: raw.status,
    description: raw.description,
    createdAt: new Date(raw.createdAt).toISOString(),
    updatedAt: new Date(raw.updatedAt).toISOString(),
    attachments: ticketAttachments,
    ...(messages ? { messages } : {}),
  };
}

async function resolveSupportAttachments(
  orgId: mongoose.Types.ObjectId | string,
  items: z.infer<typeof attachmentInputSchema>[]
): Promise<SupportTicketAttachment[]> {
  const out: SupportTicketAttachment[] = [];

  for (const item of items) {
    let registered: any = null;
    if (item.fileId && mongoose.Types.ObjectId.isValid(item.fileId)) {
      registered = await OrganizationFile.findOne({
        _id: item.fileId,
        organizationId: orgId,
        deletedAt: null,
      }).lean();
    }
    if (!registered && item.url) {
      registered = await OrganizationFile.findOne({
        organizationId: orgId,
        url: item.url,
        deletedAt: null,
      }).lean();
    }

    if (!registered) {
      throw new InvalidSupportAttachmentError(
        `Attachment "${item.name}" was not found in organization storage. Upload the file again.`
      );
    }

    out.push({
      name: item.name || registered.originalName || "attachment",
      url: registered.url,
      fileId: registered._id.toString(),
      mimeType: item.mimeType || registered.mimeType || undefined,
      sizeBytes:
        typeof item.sizeBytes === "number" ? item.sizeBytes : registered.sizeBytes,
    });
  }

  return out;
}

function safeFilename(name: string): string {
  const base = name.replace(/[/\\?%*:|"<>]/g, "_").trim() || "download";
  return base.slice(0, 200);
}

function contentDisposition(filename: string): string {
  const safe = safeFilename(filename);
  const encoded = encodeURIComponent(filename);
  return `attachment; filename="${safe}"; filename*=UTF-8''${encoded}`;
}


function serializeAdminArticle(doc: any) {
  const raw = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: raw.id ?? raw._id?.toString(),
    categoryId: raw.categoryId,
    title: raw.title,
    summary: raw.summary,
    href: raw.href ?? "",
    isPublished: raw.isPublished !== false,
    sortOrder: typeof raw.sortOrder === "number" ? raw.sortOrder : 0,
    createdAt: new Date(raw.createdAt).toISOString(),
    updatedAt: new Date(raw.updatedAt).toISOString(),
  };
}

const SUPPORT_ADMIN_DISPLAY_NAME = "Kornest Support Admin";

/** GET /api/platform/support/stats */
export const handleGetPlatformSupportStats: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const [statusGroups, total, urgentOpen, articleCount] = await Promise.all([
      SupportTicketModel.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      SupportTicketModel.countDocuments(),
      SupportTicketModel.countDocuments({
        status: { $in: ["open", "in_progress"] },
        priority: { $in: ["high", "urgent"] },
      }),
      SupportArticleModel.countDocuments(),
    ]);

    const byStatus: Record<string, number> = {};
    for (const row of statusGroups) {
      if (row._id) byStatus[row._id] = row.count;
    }

    const openCount =
      (byStatus.open ?? 0) +
      (byStatus.in_progress ?? 0) +
      (byStatus.waiting ?? 0);

    res.json({
      total,
      open: openCount,
      byStatus,
      urgentOpen,
      articleCount,
      publishedArticleCount: await SupportArticleModel.countDocuments({ isPublished: true }),
    });
  } catch (error) {
    console.error("[platform-support] stats error:", error);
    res.status(500).json({ error: "Failed to load support stats" });
  }
};

/** GET /api/platform/support/tickets */
export const handleListPlatformSupportTickets: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20));
    const skip = (page - 1) * limit;

    const status = typeof req.query.status === "string" ? req.query.status : "";
    const priority = typeof req.query.priority === "string" ? req.query.priority : "";
    const organizationId =
      typeof req.query.organizationId === "string" ? req.query.organizationId : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

    const filter: Record<string, unknown> = {};

    if (status && status !== "all" && STATUSES.includes(status as any)) {
      filter.status = status;
    }
    if (priority && priority !== "all" && PRIORITIES.includes(priority as any)) {
      filter.priority = priority;
    }
    if (organizationId && mongoose.Types.ObjectId.isValid(organizationId)) {
      filter.organizationId = new mongoose.Types.ObjectId(organizationId);
    }
    if (search) {
      const or: Record<string, unknown>[] = [
        { subject: { $regex: search, $options: "i" } },
      ];
      const asNumber = parseInt(search.replace(/^#/, ""), 10);
      if (!Number.isNaN(asNumber)) {
        or.push({ number: asNumber });
      }
      filter.$or = or;
    }

    const [tickets, total] = await Promise.all([
      SupportTicketModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      SupportTicketModel.countDocuments(filter),
    ]);

    const orgIds = [...new Set(tickets.map((t) => t.organizationId?.toString()).filter(Boolean))];
    const userIds = [...new Set(tickets.map((t) => t.userId?.toString()).filter(Boolean))];

    const [orgs, users] = await Promise.all([
      orgIds.length
        ? Organization.find({ _id: { $in: orgIds } })
            .select("name")
            .lean()
        : [],
      userIds.length
        ? User.find({ _id: { $in: userIds } })
            .select("firstName lastName email")
            .lean()
        : [],
    ]);

    const orgMap = new Map(orgs.map((o) => [o._id.toString(), o.name]));
    const userMap = new Map(
      users.map((u) => [
        u._id.toString(),
        {
          email: u.email,
          name: [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.email,
        },
      ])
    );

    res.json({
      tickets: tickets.map((t) => {
        const orgId = t.organizationId?.toString() ?? "";
        const userId = t.userId?.toString() ?? "";
        const userInfo = userMap.get(userId);
        return {
          ...serializeTicket(t, false),
          organizationId: orgId,
          organizationName: orgMap.get(orgId) ?? "Unknown org",
          userId,
          userEmail: userInfo?.email ?? "",
          userName: userInfo?.name ?? "Unknown user",
        };
      }),
      total,
      page,
      limit,
    });
  } catch (error) {
    console.error("[platform-support] list tickets error:", error);
    res.status(500).json({ error: "Failed to load support tickets" });
  }
};

/** GET /api/platform/support/tickets/:id */
export const handleGetPlatformSupportTicket: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }

    const ticket = await SupportTicketModel.findById(id).lean();
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const [org, user] = await Promise.all([
      Organization.findById(ticket.organizationId).select("name").lean(),
      User.findById(ticket.userId).select("firstName lastName email").lean(),
    ]);

    res.json({
      ticket: {
        ...serializeTicket(ticket, true),
        organizationId: ticket.organizationId?.toString() ?? "",
        organizationName: org?.name ?? "Unknown org",
        userId: ticket.userId?.toString() ?? "",
        userEmail: user?.email ?? "",
        userName: user
          ? [user.firstName, user.lastName].filter(Boolean).join(" ").trim() || user.email
          : "Unknown user",
      },
    });
  } catch (error) {
    console.error("[platform-support] get ticket error:", error);
    res.status(500).json({ error: "Failed to load support ticket" });
  }
};

/** PATCH /api/platform/support/tickets/:id */
export const handleUpdatePlatformSupportTicket: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }

    const parsed = updateTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid request",
      });
    }

    if (!parsed.data.status && !parsed.data.priority) {
      return res.status(400).json({ error: "No updates provided" });
    }

    const ticket = await SupportTicketModel.findById(id);
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const changes: string[] = [];
    if (parsed.data.status && parsed.data.status !== ticket.status) {
      changes.push(`status: ${ticket.status} → ${parsed.data.status}`);
      ticket.status = parsed.data.status;
    }
    if (parsed.data.priority && parsed.data.priority !== ticket.priority) {
      changes.push(`priority: ${ticket.priority} → ${parsed.data.priority}`);
      ticket.priority = parsed.data.priority;
    }

    if (changes.length > 0) {
      ticket.messages.push({
        author: "system",
        authorName: SUPPORT_ADMIN_DISPLAY_NAME,
        body: `Ticket updated (${changes.join(", ")})`,
        createdAt: new Date(),
      } as any);
      await ticket.save();
    }

    res.json({ ticket: serializeTicket(ticket, true) });
  } catch (error) {
    console.error("[platform-support] update ticket error:", error);
    res.status(500).json({ error: "Failed to update support ticket" });
  }
};

/** POST /api/platform/support/tickets/:id/replies */
export const handleReplyPlatformSupportTicket: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }

    const parsed = replySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid request",
      });
    }

    const body = parsed.data.body.trim();
    const rawAttachments = parsed.data.attachments ?? [];
    if (!body && rawAttachments.length === 0) {
      return res.status(400).json({ error: "Reply cannot be empty" });
    }

    const ticket = await SupportTicketModel.findById(id);
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    if (ticket.status === "closed") {
      return res.status(400).json({ error: "Cannot reply to a closed ticket" });
    }

    let attachments: SupportTicketAttachment[] = [];
    try {
      attachments = await resolveSupportAttachments(
        ticket.organizationId,
        rawAttachments
      );
    } catch (err) {
      if (err instanceof InvalidSupportAttachmentError) {
        return res.status(400).json({ error: err.message });
      }
      throw err;
    }

    const mappedAttachments = attachments.map((a) => ({
      name: a.name,
      url: a.url,
      ...(a.fileId && mongoose.Types.ObjectId.isValid(a.fileId)
        ? { fileId: new mongoose.Types.ObjectId(a.fileId) }
        : {}),
      ...(a.mimeType ? { mimeType: a.mimeType } : {}),
      ...(typeof a.sizeBytes === "number" ? { sizeBytes: a.sizeBytes } : {}),
    }));

    const nextStatus = ticket.status === "open" ? "waiting" : ticket.status;

    const newMessage = {
      _id: new mongoose.Types.ObjectId(),
      author: "agent" as const,
      authorName: SUPPORT_ADMIN_DISPLAY_NAME,
      body: body || (attachments.length === 1 ? "Sent an attachment" : "Sent attachments"),
      attachments: mappedAttachments,
      createdAt: new Date(),
    };

    const updated = await SupportTicketModel.findOneAndUpdate(
      { _id: ticket._id, status: { $ne: "closed" } },
      {
        $push: { messages: newMessage },
        $set: { status: nextStatus },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: "Ticket not found" });
    }

    if (mappedAttachments.length > 0) {
      const fileIds = attachments
        .map((a) => a.fileId)
        .filter((fid): fid is string => !!fid && mongoose.Types.ObjectId.isValid(fid));
      if (fileIds.length > 0) {
        await OrganizationFile.updateMany(
          {
            _id: { $in: fileIds },
            organizationId: ticket.organizationId,
            deletedAt: null,
          },
          { $set: { sourceId: ticket._id } }
        );
      }
    }

    res.json({ ticket: serializeTicket(updated, true) });
  } catch (error) {
    console.error("[platform-support] reply error:", error);
    res.status(500).json({ error: "Failed to send reply" });
  }
};

const uploadAttachmentHandler: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }

    const ticket = await SupportTicketModel.findById(id).lean();
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const file = req.file;
    if (!file) {
      return res.status(400).json({ error: "No file provided" });
    }

    const result = await uploadForOrganization({
      organizationId: ticket.organizationId.toString(),
      uploadedBy: ticket.userId.toString(),
      buffer: file.buffer,
      mimeType: file.mimetype || "application/octet-stream",
      originalName: file.originalname || "attachment",
      source: "other",
      sourceId: ticket._id.toString(),
    });

    return res.json({
      url: result.url,
      name: result.name,
      mimeType: file.mimetype || "application/octet-stream",
      sizeBytes: result.sizeBytes,
      fileId: result.fileId,
    });
  } catch (error) {
    if (error instanceof StorageQuotaError) {
      return res.status(413).json({
        error: "Organization storage quota exceeded",
        usedBytes: error.used,
        limitBytes: error.limit,
      });
    }
    console.error("[platform-support] upload error:", error);
    res.status(500).json({ error: "Failed to upload attachment" });
  }
};

/** POST /api/platform/support/tickets/:id/upload */
export const handleUploadPlatformSupportAttachment: RequestHandler[] = [
  supportUpload.single("file"),
  uploadAttachmentHandler,
];

/** GET /api/platform/support/tickets/:id/files/download */
export const handleDownloadPlatformSupportFile: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }

    const fileUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!fileUrl) {
      return res.status(400).json({ error: "Missing file url" });
    }

    const ticket = await SupportTicketModel.findById(id).lean();
    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    const requestedName =
      typeof req.query.name === "string" && req.query.name.trim()
        ? req.query.name.trim()
        : undefined;

    const file = await OrganizationFile.findOne({
      url: fileUrl,
      organizationId: ticket.organizationId,
      deletedAt: null,
    }).lean();

    if (!file) {
      return res.status(404).json({ error: "File not found" });
    }

    const upstream = await fetch(file.url);
    if (!upstream.ok) {
      return res.status(502).json({ error: "Failed to fetch file from storage" });
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    const filename = requestedName || file.originalName || "download";

    res.setHeader("Content-Type", file.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", contentDisposition(filename));
    res.setHeader("Content-Length", buffer.length);
    return res.send(buffer);
  } catch (error) {
    console.error("[platform-support] download error:", error);
    return res.status(500).json({ error: "Failed to download file" });
  }
};

/** DELETE /api/platform/support/tickets/:id */
export const handleDeletePlatformSupportTicket: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }

    const result = await SupportTicketModel.findByIdAndDelete(id);
    if (!result) return res.status(404).json({ error: "Ticket not found" });

    res.json({ ok: true });
  } catch (error) {
    console.error("[platform-support] delete ticket error:", error);
    res.status(500).json({ error: "Failed to delete support ticket" });
  }
};

/** GET /api/platform/support/articles */
export const handleListPlatformSupportArticles: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const articles = await SupportArticleModel.find()
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    res.json({
      articles: articles.map(serializeAdminArticle),
      categories: SUPPORT_CATEGORIES,
    });
  } catch (error) {
    console.error("[platform-support] list articles error:", error);
    res.status(500).json({ error: "Failed to load FAQ articles" });
  }
};

/** POST /api/platform/support/articles */
export const handleCreatePlatformSupportArticle: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const parsed = articleInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid request",
      });
    }

    const article = await SupportArticleModel.create({
      categoryId: parsed.data.categoryId,
      title: parsed.data.title,
      summary: parsed.data.summary,
      href: parsed.data.href || undefined,
      isPublished: parsed.data.isPublished ?? true,
      sortOrder: parsed.data.sortOrder ?? 0,
    });

    res.status(201).json({ article: serializeAdminArticle(article) });
  } catch (error) {
    console.error("[platform-support] create article error:", error);
    res.status(500).json({ error: "Failed to create FAQ article" });
  }
};

/** PATCH /api/platform/support/articles/:id */
export const handleUpdatePlatformSupportArticle: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid article id" });
    }

    const parsed = articleInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid request",
      });
    }

    const article = await SupportArticleModel.findById(id);
    if (!article) return res.status(404).json({ error: "Article not found" });

    if (parsed.data.categoryId !== undefined) article.categoryId = parsed.data.categoryId;
    if (parsed.data.title !== undefined) article.title = parsed.data.title;
    if (parsed.data.summary !== undefined) article.summary = parsed.data.summary;
    if (parsed.data.href !== undefined) article.href = parsed.data.href || undefined;
    if (parsed.data.isPublished !== undefined) article.isPublished = parsed.data.isPublished;
    if (parsed.data.sortOrder !== undefined) article.sortOrder = parsed.data.sortOrder;

    await article.save();

    res.json({ article: serializeAdminArticle(article) });
  } catch (error) {
    console.error("[platform-support] update article error:", error);
    res.status(500).json({ error: "Failed to update FAQ article" });
  }
};

/** DELETE /api/platform/support/articles/:id */
export const handleDeletePlatformSupportArticle: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid article id" });
    }

    const result = await SupportArticleModel.findByIdAndDelete(id);
    if (!result) return res.status(404).json({ error: "Article not found" });

    res.json({ ok: true });
  } catch (error) {
    console.error("[platform-support] delete article error:", error);
    res.status(500).json({ error: "Failed to delete FAQ article" });
  }
};
