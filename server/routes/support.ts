import { RequestHandler } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { getUserFromReq } from "../lib/requestAuth";
import { OrganizationFile } from "../models";
import { SupportTicket as SupportTicketModel } from "../models/SupportTicket";
import { SupportArticle as SupportArticleModel } from "../models/SupportArticle";
import { nextSupportTicketNumber } from "../models/SupportTicketCounter";
import { BRAND_EMAIL } from "../../shared/brand";
import {
  SUPPORT_ARTICLES,
  SUPPORT_CATEGORIES,
} from "../../shared/supportContent";
import type {
  SupportSystemStatus,
  SupportTicket,
  SupportTicketAttachment,
  SupportTicketMessage,
} from "../../shared/support";

const CATEGORY_IDS = [
  "account",
  "billing",
  "api",
  "security",
  "workspace",
  "other",
] as const;

const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

const attachmentInputSchema = z.object({
  name: z.string().trim().min(1).max(255),
  url: z.string().trim().min(1).max(2048),
  fileId: z.string().trim().optional(),
  mimeType: z.string().trim().max(255).optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
});

const createTicketSchema = z.object({
  subject: z.string().trim().min(1, "Subject is required").max(120),
  categoryId: z.enum(CATEGORY_IDS),
  priority: z.enum(PRIORITIES).default("normal"),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(10000),
  attachments: z.array(attachmentInputSchema).max(5).optional(),
});

const replySchema = z.object({
  body: z.string().trim().max(10000).default(""),
  attachments: z.array(attachmentInputSchema).max(5).optional(),
});

class InvalidSupportAttachmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSupportAttachmentError";
  }
}

function displayName(user: { firstName?: string; lastName?: string; email?: string }): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return name || user.email || "You";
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

    // Legacy: create-time files lived only on the ticket. Surface them on the
    // opening user message only when that is still the sole user message.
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
        `Attachment "${item.name}" was not found in your organization storage. Upload the file again.`
      );
    }

    out.push({
      name: item.name || registered.originalName || "attachment",
      url: registered.url,
      fileId: registered._id.toString(),
      mimeType: item.mimeType || registered.mimeType || undefined,
      sizeBytes:
        typeof item.sizeBytes === "number"
          ? item.sizeBytes
          : registered.sizeBytes,
    });
  }

  return out;
}

async function requireSupportUser(req: Parameters<RequestHandler>[0]) {
  const user = await getUserFromReq(req);
  if (!user) return { error: { status: 401 as const, message: "Unauthorized" } };
  if (!user.organizationId) {
    return { error: { status: 400 as const, message: "Organization required" } };
  }
  return { user };
}

function serializePublicArticle(doc: any): import("../../shared/support").SupportArticle {
  const raw = typeof doc.toObject === "function" ? doc.toObject() : doc;
  return {
    id: raw.id ?? raw._id?.toString(),
    categoryId: raw.categoryId,
    title: raw.title,
    summary: raw.summary,
    ...(raw.href ? { href: raw.href } : {}),
  };
}

/** GET /api/support/articles — DB FAQs with static fallback when empty. */
export const getSupportArticles: RequestHandler = async (req, res) => {
  try {
    const auth = await requireSupportUser(req);
    if ("error" in auth && auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }

    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";

    const dbArticles = await SupportArticleModel.find({ isPublished: true })
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();

    let articles =
      dbArticles.length > 0
        ? dbArticles.map(serializePublicArticle)
        : SUPPORT_ARTICLES;
    if (category && category !== "all" && CATEGORY_IDS.includes(category as any)) {
      articles = articles.filter((a) => a.categoryId === category);
    }
    if (q) {
      articles = articles.filter(
        (a) => a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q)
      );
    }

    res.json({
      articles,
      categories: SUPPORT_CATEGORIES,
      contactEmail: BRAND_EMAIL.support,
    });
  } catch (error) {
    console.error("[support] articles error:", error);
    res.status(500).json({ error: "Failed to load help articles" });
  }
};

/** GET /api/support/status */
export const getSupportStatus: RequestHandler = async (req, res) => {
  try {
    const auth = await requireSupportUser(req);
    if ("error" in auth && auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }

    const envStatus = (process.env.SUPPORT_SYSTEM_STATUS || "operational").toLowerCase();
    const status: SupportSystemStatus["status"] =
      envStatus === "degraded" || envStatus === "outage" ? envStatus : "operational";

    const labels: Record<SupportSystemStatus["status"], string> = {
      operational: "All systems operational",
      degraded: "Some systems degraded",
      outage: "Service disruption",
    };

    const payload: SupportSystemStatus = {
      status,
      label: labels[status],
      updatedAt: new Date().toISOString(),
    };
    res.json(payload);
  } catch (error) {
    console.error("[support] status error:", error);
    res.status(500).json({ error: "Failed to load system status" });
  }
};

/** GET /api/support/tickets — current user's tickets */
export const getSupportTickets: RequestHandler = async (req, res) => {
  try {
    const auth = await requireSupportUser(req);
    if ("error" in auth && auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }
    const { user } = auth;

    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const filter: Record<string, unknown> = {
      organizationId: user.organizationId,
      userId: user._id,
    };
    if (
      status &&
      ["open", "in_progress", "waiting", "resolved", "closed"].includes(status)
    ) {
      filter.status = status;
    }

    const tickets = await SupportTicketModel.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    res.json({
      // Include messages so clients can surface admin replies (e.g. floating chat).
      tickets: tickets.map((t) => serializeTicket(t, true)),
    });
  } catch (error) {
    console.error("[support] list tickets error:", error);
    res.status(500).json({ error: "Failed to fetch support tickets" });
  }
};

/** GET /api/support/tickets/:id */
export const getSupportTicketById: RequestHandler = async (req, res) => {
  try {
    const auth = await requireSupportUser(req);
    if ("error" in auth && auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }
    const { user } = auth;

    const id = String(req.params.id || "");
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid ticket id" });
    }

    const ticket = await SupportTicketModel.findOne({
      _id: id,
      organizationId: user.organizationId,
      userId: user._id,
    }).lean();

    if (!ticket) return res.status(404).json({ error: "Ticket not found" });

    res.json({ ticket: serializeTicket(ticket, true) });
  } catch (error) {
    console.error("[support] get ticket error:", error);
    res.status(500).json({ error: "Failed to fetch support ticket" });
  }
};

/** POST /api/support/tickets */
export const createSupportTicket: RequestHandler = async (req, res) => {
  try {
    const auth = await requireSupportUser(req);
    if ("error" in auth && auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }
    const { user } = auth;

    const parsed = createTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Invalid request",
      });
    }

    const { subject, categoryId, priority, description, attachments: rawAttachments } =
      parsed.data;

    let attachments: SupportTicketAttachment[] = [];
    try {
      attachments = await resolveSupportAttachments(
        user.organizationId,
        rawAttachments ?? []
      );
    } catch (err) {
      if (err instanceof InvalidSupportAttachmentError) {
        return res.status(400).json({ error: err.message });
      }
      throw err;
    }

    const number = await nextSupportTicketNumber(user.organizationId);
    const authorName = displayName(user);
    const now = new Date();

    const mappedAttachments = attachments.map((a) => ({
      name: a.name,
      url: a.url,
      ...(a.fileId && mongoose.Types.ObjectId.isValid(a.fileId)
        ? { fileId: new mongoose.Types.ObjectId(a.fileId) }
        : {}),
      ...(a.mimeType ? { mimeType: a.mimeType } : {}),
      ...(typeof a.sizeBytes === "number" ? { sizeBytes: a.sizeBytes } : {}),
    }));

    const ticket = await SupportTicketModel.create({
      organizationId: user.organizationId,
      userId: user._id,
      number,
      subject,
      categoryId,
      priority,
      status: "open",
      description,
      attachments: mappedAttachments.map((a) => ({ ...a })),
      messages: [
        {
          author: "user",
          authorName,
          body: description,
          attachments: mappedAttachments.map((a) => ({ ...a })),
          createdAt: now,
        },
        {
          author: "system",
          authorName: "System",
          body: "Ticket created. Our team will follow up shortly.",
          createdAt: now,
        },
      ],
    });

    const fileIds = attachments
      .map((a) => a.fileId)
      .filter((id): id is string => !!id && mongoose.Types.ObjectId.isValid(id));
    if (fileIds.length > 0) {
      await OrganizationFile.updateMany(
        {
          _id: { $in: fileIds },
          organizationId: user.organizationId,
          deletedAt: null,
        },
        { $set: { sourceId: ticket._id } }
      );
    }

    res.status(201).json({ ticket: serializeTicket(ticket, true) });
  } catch (error: any) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "Ticket number conflict — please retry" });
    }
    console.error("[support] create ticket error:", error);
    res.status(500).json({ error: "Failed to create support ticket" });
  }
};

/** POST /api/support/tickets/:id/replies */
export const replySupportTicket: RequestHandler = async (req, res) => {
  try {
    const auth = await requireSupportUser(req);
    if ("error" in auth && auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }
    const { user } = auth;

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

    const ticket = await SupportTicketModel.findOne({
      _id: id,
      organizationId: user.organizationId,
      userId: user._id,
    });

    if (!ticket) return res.status(404).json({ error: "Ticket not found" });
    if (ticket.status === "closed") {
      return res.status(400).json({ error: "Cannot reply to a closed ticket" });
    }

    let attachments: SupportTicketAttachment[] = [];
    try {
      attachments = await resolveSupportAttachments(user.organizationId, rawAttachments);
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

    const nextStatus =
      ticket.status === "waiting" || ticket.status === "resolved" ? "open" : ticket.status;

    const newMessage = {
      _id: new mongoose.Types.ObjectId(),
      author: "user" as const,
      authorName: displayName(user),
      body: body || (attachments.length === 1 ? "Sent an attachment" : "Sent attachments"),
      attachments: mappedAttachments,
      createdAt: new Date(),
    };

    // Atomic $push so message.attachments always persist (document.push can drop them).
    const updated = await SupportTicketModel.findOneAndUpdate(
      {
        _id: ticket._id,
        organizationId: user.organizationId,
        userId: user._id,
        status: { $ne: "closed" },
      },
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
            organizationId: user.organizationId,
            deletedAt: null,
          },
          { $set: { sourceId: ticket._id } }
        );
      }
    }

    res.json({ ticket: serializeTicket(updated, true) });
  } catch (error) {
    console.error("[support] reply error:", error);
    res.status(500).json({ error: "Failed to send reply" });
  }
};
