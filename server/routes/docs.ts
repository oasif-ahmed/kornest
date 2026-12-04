import { RequestHandler, Request, Response } from "express";
import { z } from "zod";
import { Document } from "../models/Document";
import { DocumentFavorite } from "../models/DocumentFavorite";
import {
  canDeleteDoc,
  canEditDoc,
  canManageAccess,
  canTransferOwnership,
  canViewDoc,
  isDocCreator,
} from "../lib/docPermissions";
import { extractContentText } from "../lib/docContentText";
import {
  assertModule,
  assertWriteAccess,
  requireOrgContext,
  type OrgContext,
} from "../lib/featureGate";
import { User } from "../models/User";
import mongoose from "mongoose";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function formatDocResponse(doc: any, viewer?: { userId: string; user: any }) {
  if (!doc) return null;
  const getUserName = (user: any) => {
    if (!user) return null;
    if (user.name) return user.name;
    if (user.firstName || user.lastName) {
      return `${user.firstName || ""} ${user.lastName || ""}`.trim();
    }
    return "Unknown User";
  };

  const base = {
    ...doc,
    id: doc._id?.toString() || doc.id,
    parentId: doc.parentId?.toString() || null,
    category: doc.category || "general",
    deletedAt: doc.deletedAt ? new Date(doc.deletedAt).toISOString() : null,
    createdBy: doc.createdBy
      ? {
          id: doc.createdBy._id?.toString() || doc.createdBy.id,
          name: getUserName(doc.createdBy),
        }
      : null,
    lastEditedBy: doc.lastEditedBy
      ? {
          id: doc.lastEditedBy._id?.toString() || doc.lastEditedBy.id,
          name: getUserName(doc.lastEditedBy),
        }
      : null,
    collaborators: (doc.collaborators || []).map((c: any) => ({
      id: c._id?.toString() || c.id || c.toString(),
      name: getUserName(c) || "Unknown",
    })),
    linkedItems: (doc.linkedItems || []).map((item: any) => ({
      itemId: item.itemId?.toString?.() || String(item.itemId),
      itemType: item.itemType,
      title: item.title,
    })),
  };

  if (viewer) {
    return {
      ...base,
      permissions: {
        canEdit: canEditDoc(doc, viewer.userId, viewer.user),
        canDelete: canDeleteDoc(doc, viewer.userId, viewer.user),
        canManageAccess: canManageAccess(doc, viewer.userId, viewer.user),
        canTransferOwnership: canTransferOwnership(doc, viewer.userId, viewer.user),
      },
    };
  }

  return base;
}

function viewerOf(ctx: OrgContext) {
  return { userId: userIdOf(ctx), user: ctx.user };
}

const linkedItemBodySchema = z.object({
  itemId: z.string().min(1),
  itemType: z.enum(["task", "sprint", "doc", "project"]),
  title: z.string().optional(),
});

const docCreateSchema = z.object({
  title: z.string().optional().default("Untitled"),
  icon: z.string().optional().default("📄"),
  content: z.any().optional(),
  status: z.enum(["draft", "in-progress", "published", "archived"]).optional().default("draft"),
  category: z.enum(["general", "planning", "specs"]).optional().default("general"),
  isCollection: z.boolean().optional().default(false),
  parentId: z.string().nullable().optional().default(null),
  isPrivate: z.boolean().optional().default(false),
  template: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const docUpdateSchema = z.object({
  title: z.string().optional(),
  icon: z.string().optional(),
  coverImage: z.string().nullable().optional(),
  content: z.any().optional(),
  status: z.enum(["draft", "in-progress", "published", "archived"]).optional(),
  category: z.enum(["general", "planning", "specs"]).optional(),
  isCollection: z.boolean().optional(),
  parentId: z.string().nullable().optional(),
  template: z.string().optional(),
  tags: z.array(z.string()).optional(),
  linkedItems: z
    .array(
      z.object({
        itemId: z.string(),
        itemType: z.enum(["task", "sprint", "doc", "project"]),
        title: z.string().optional(),
      })
    )
    .optional(),
  position: z.number().optional(),
  isPrivate: z.boolean().optional(),
  collaborators: z.array(z.string()).optional(),
});

async function loadDocForOrg(docId: string, organizationId: string) {
  return (Document as any).findOne({ _id: docId, organizationId });
}

function userIdOf(ctx: OrgContext): string {
  return ctx.user._id?.toString() || ctx.user.id;
}

async function requireDocsRead(
  req: Request,
  res: Response
): Promise<OrgContext | null> {
  const ctx = await requireOrgContext(req, res);
  if (!ctx) return null;
  if (!assertModule(ctx, res, "docs")) return null;
  return ctx;
}

async function requireDocsWrite(
  req: Request,
  res: Response
): Promise<OrgContext | null> {
  const ctx = await requireOrgContext(req, res);
  if (!ctx) return null;
  if (!assertWriteAccess(ctx, res, req)) return null;
  if (!assertModule(ctx, res, "docs")) return null;
  return ctx;
}

// GET /api/docs - List all docs for org
// Query: linkedTo + linkedType (task|sprint|project|doc), includeDeleted=1, trash=1
export const getDocs: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsRead(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id;
    const userId = userIdOf(ctx);
    const linkedTo = typeof req.query.linkedTo === "string" ? req.query.linkedTo : undefined;
    const linkedType =
      typeof req.query.linkedType === "string" ? req.query.linkedType : undefined;
    const includeDeleted = req.query.includeDeleted === "1" || req.query.includeDeleted === "true";
    const trashOnly = req.query.trash === "1" || req.query.trash === "true";

    const filter: Record<string, unknown> = {
      organizationId,
      $or: [
        { isPrivate: { $ne: true } },
        { createdBy: userId },
        { collaborators: userId },
      ],
    };

    // trash=1 → only soft-deleted; otherwise return active + soft-deleted
    // (client hides trash except under Archived / trash views)
    if (trashOnly) {
      filter.deletedAt = { $ne: null };
    } else if (!includeDeleted) {
      // Default: active docs only (non-deleted).
      // Pass includeDeleted=1 to also return trash for Archived restore UI.
      filter.$and = [
        {
          $or: [{ deletedAt: null }, { deletedAt: { $exists: false } }],
        },
      ];
    }

    if (linkedTo && linkedType) {
      filter.linkedItems = {
        $elemMatch: {
          itemId: linkedTo,
          itemType: linkedType,
        },
      };
    }

    const docs = await (Document as any)
      .find(filter)
      .select("-content -blocks -contentText")
      .sort({ position: 1, createdAt: -1 })
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .populate("collaborators", "firstName lastName email")
      .lean();

    res.json({ docs: docs.map((d: any) => formatDocResponse(d, viewerOf(ctx))) });
  } catch (error) {
    console.error("Failed to fetch docs:", error);
    res.status(500).json({ error: "Failed to fetch docs" });
  }
};

// GET /api/docs/:id - Get single doc with content
export const getDocById: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsRead(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);

    const doc = await (Document as any)
      .findOne({ _id: req.params.id, organizationId })
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .populate("collaborators", "firstName lastName email")
      .lean();

    if (!doc) return res.status(404).json({ error: "Document not found" });

    // Soft-deleted docs remain readable so restore UI can open them
    if (!canViewDoc(doc, userId, ctx.user)) {
      return res.status(404).json({ error: "Document not found" });
    }

    // Lazy backfill searchable text for docs saved before DOCS-P0-002
    if (
      (!doc.contentText || String(doc.contentText).length === 0) &&
      (doc.content || (doc.blocks && doc.blocks.length))
    ) {
      const contentText = extractContentText(doc.content, doc.blocks);
      if (contentText) {
        await (Document as any).updateOne({ _id: doc._id }, { $set: { contentText } });
        doc.contentText = contentText;
      }
    }

    res.json({
      ...formatDocResponse(doc, viewerOf(ctx)),
      isLocked: false,
    });
  } catch (error) {
    console.error("Failed to fetch doc:", error);
    res.status(500).json({ error: "Failed to fetch document" });
  }
};

/**
 * POST /api/docs/:id/verify
 * Deprecated (DOCS-P0-006). Kept for older clients — returns the doc if the
 * caller already has access. Password body is ignored.
 */
export const verifyDocPassword: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsRead(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);

    const doc = await (Document as any)
      .findOne({ _id: req.params.id, organizationId })
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .populate("collaborators", "firstName lastName email")
      .lean();

    if (!doc) return res.status(404).json({ error: "Document not found" });

    if (!canViewDoc(doc, userId, ctx.user)) {
      return res.status(403).json({ error: "Access denied" });
    }

    res.json({
      ...formatDocResponse(doc, viewerOf(ctx)),
      isLocked: false,
    });
  } catch (error) {
    console.error("Verification failed:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// POST /api/docs - Create doc
export const createDoc: RequestHandler = async (req, res) => {
  const ctx = await requireDocsWrite(req, res);
  if (!ctx) return;

  try {
    const data = docCreateSchema.parse(req.body);
    const organizationId = ctx.org._id;
    const userId = userIdOf(ctx);

    const maxPos = await (Document as any)
      .findOne({ organizationId, parentId: data.parentId || null })
      .sort({ position: -1 })
      .select("position")
      .lean();

    const contentText = extractContentText(data.content);

    const doc = await (Document as any).create({
      ...data,
      contentText,
      organizationId,
      createdBy: userId,
      lastEditedBy: userId,
      position: (maxPos?.position ?? -1) + 1,
    });

    const populated = await (Document as any)
      .findById(doc._id)
      .populate("createdBy", "firstName lastName email")
      .lean();

    res.status(201).json(formatDocResponse(populated, viewerOf(ctx)));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Failed to create doc:", error);
    res.status(500).json({ error: "Failed to create document" });
  }
};

// PATCH /api/docs/:id - Update doc
export const updateDoc: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const data = docUpdateSchema.parse(req.body);
    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);

    const doc = await loadDocForOrg(req.params.id as string, organizationId);
    if (!doc) return res.status(404).json({ error: "Document not found" });

    if (!canViewDoc(doc, userId, ctx.user)) {
      return res.status(404).json({ error: "Document not found" });
    }

    if (!canEditDoc(doc, userId, ctx.user)) {
      return res.status(403).json({ error: "You do not have permission to edit this document" });
    }

    if (
      (data.isPrivate !== undefined || data.collaborators !== undefined) &&
      !canManageAccess(doc, userId, ctx.user)
    ) {
      return res.status(403).json({ error: "Only the owner or admin can manage privacy and access" });
    }

    const setPayload: Record<string, unknown> = { ...data, lastEditedBy: userId };
    if (data.linkedItems) {
      setPayload.linkedItems = data.linkedItems.map((item) => ({
        itemId: item.itemId,
        itemType: item.itemType,
        title: item.title,
      }));
    }
    if (data.content !== undefined) {
      setPayload.contentText = extractContentText(data.content, doc.blocks);
    }

    const updated = await (Document as any)
      .findOneAndUpdate(
        { _id: req.params.id, organizationId },
        { $set: setPayload },
        { new: true, runValidators: true }
      )
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .populate("collaborators", "firstName lastName email")
      .lean();

    res.json(formatDocResponse(updated, viewerOf(ctx)));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Failed to update doc:", error);
    res.status(500).json({ error: "Failed to update document" });
  }
};

// POST /api/docs/:id/linked-items
export const addDocLinkedItem: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const body = linkedItemBodySchema.parse(req.body);
    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);

    const doc = await loadDocForOrg(req.params.id as string, organizationId);
    if (!doc) return res.status(404).json({ error: "Document not found" });
    if (!canViewDoc(doc, userId, ctx.user)) {
      return res.status(404).json({ error: "Document not found" });
    }
    if (!canEditDoc(doc, userId, ctx.user)) {
      return res.status(403).json({ error: "You do not have permission to edit this document" });
    }

    const alreadyLinked = (doc.linkedItems || []).some(
      (item: any) =>
        item.itemType === body.itemType && item.itemId?.toString() === body.itemId
    );
    if (!alreadyLinked) {
      doc.linkedItems = doc.linkedItems || [];
      doc.linkedItems.push({
        itemId: body.itemId,
        itemType: body.itemType,
        title: body.title,
      });
      doc.lastEditedBy = userId;
      await doc.save();
    }

    const populated = await (Document as any)
      .findById(doc._id)
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .lean();

    res.json(formatDocResponse(populated, viewerOf(ctx)));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Failed to link item:", error);
    res.status(500).json({ error: "Failed to link item" });
  }
};

// DELETE /api/docs/:id/linked-items
export const removeDocLinkedItem: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const body = linkedItemBodySchema.pick({ itemId: true, itemType: true }).parse(req.body);
    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);

    const doc = await loadDocForOrg(req.params.id as string, organizationId);
    if (!doc) return res.status(404).json({ error: "Document not found" });
    if (!canViewDoc(doc, userId, ctx.user)) {
      return res.status(404).json({ error: "Document not found" });
    }
    if (!canEditDoc(doc, userId, ctx.user)) {
      return res.status(403).json({ error: "You do not have permission to edit this document" });
    }

    doc.linkedItems = (doc.linkedItems || []).filter(
      (item: any) =>
        !(item.itemType === body.itemType && item.itemId?.toString() === body.itemId)
    );
    doc.lastEditedBy = userId;
    await doc.save();

    const populated = await (Document as any)
      .findById(doc._id)
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .lean();

    res.json(formatDocResponse(populated, viewerOf(ctx)));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Failed to unlink item:", error);
    res.status(500).json({ error: "Failed to unlink item" });
  }
};

// DELETE /api/docs/:id - Soft-delete doc (cascade children). ?purge=1 hard-deletes if already soft-deleted or admin purge.
export const deleteDoc: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);
    const purge =
      req.query.purge === "1" ||
      req.query.purge === "true" ||
      req.body?.purge === true;

    const doc = await loadDocForOrg(req.params.id as string, organizationId);
    if (!doc) return res.status(404).json({ error: "Document not found" });

    if (!canDeleteDoc(doc, userId, ctx.user)) {
      return res.status(403).json({ error: "You do not have permission to delete this document" });
    }

    const now = new Date();

    async function softDeleteTree(parentId: string) {
      const children = await (Document as any)
        .find({ parentId, organizationId })
        .select("_id")
        .lean();
      for (const child of children) {
        await softDeleteTree(child._id.toString());
        await (Document as any).updateOne(
          { _id: child._id },
          { $set: { deletedAt: now, status: "archived" } }
        );
      }
    }

    async function hardDeleteTree(parentId: string) {
      const children = await (Document as any)
        .find({ parentId, organizationId })
        .select("_id")
        .lean();
      for (const child of children) {
        await hardDeleteTree(child._id.toString());
        await (DocumentFavorite as any).deleteMany({ documentId: child._id });
        await (Document as any).findByIdAndDelete(child._id);
      }
    }

    // Hard purge: already in trash, or admin explicitly purging
    const alreadyDeleted = !!doc.deletedAt;
    const oldEnough =
      alreadyDeleted &&
      now.getTime() - new Date(doc.deletedAt).getTime() >= THIRTY_DAYS_MS;
    const isAdmin = ctx.user.role === "owner" || ctx.user.role === "admin";

    if (purge && (alreadyDeleted || (isAdmin && oldEnough))) {
      await hardDeleteTree(req.params.id as string);
      await (DocumentFavorite as any).deleteMany({ documentId: doc._id });
      await (Document as any).findByIdAndDelete(req.params.id);
      return res.json({ message: "Document permanently deleted", purged: true });
    }

    if (alreadyDeleted) {
      return res.status(400).json({
        error: "Document is already in trash. Use purge=1 to permanently delete.",
      });
    }

    await softDeleteTree(req.params.id as string);
    doc.deletedAt = now;
    doc.status = "archived";
    doc.lastEditedBy = userId;
    await doc.save();

    res.json({ message: "Document moved to trash", deletedAt: now.toISOString() });
  } catch (error) {
    console.error("Failed to delete doc:", error);
    res.status(500).json({ error: "Failed to delete document" });
  }
};

// POST /api/docs/:id/restore - Restore soft-deleted doc (+ children)
export const restoreDoc: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);

    const doc = await loadDocForOrg(req.params.id as string, organizationId);
    if (!doc) return res.status(404).json({ error: "Document not found" });

    if (!canDeleteDoc(doc, userId, ctx.user) && !canEditDoc(doc, userId, ctx.user)) {
      return res.status(403).json({ error: "You do not have permission to restore this document" });
    }

    async function restoreTree(parentId: string) {
      const children = await (Document as any)
        .find({ parentId, organizationId })
        .select("_id")
        .lean();
      for (const child of children) {
        await restoreTree(child._id.toString());
        await (Document as any).updateOne(
          { _id: child._id },
          { $set: { deletedAt: null, status: "draft" } }
        );
      }
    }

    await restoreTree(req.params.id as string);
    doc.deletedAt = null;
    if (doc.status === "archived") doc.status = "draft";
    doc.lastEditedBy = userId;
    await doc.save();

    const populated = await (Document as any)
      .findById(doc._id)
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .populate("collaborators", "firstName lastName email")
      .lean();

    res.json(formatDocResponse(populated, viewerOf(ctx)));
  } catch (error) {
    console.error("Failed to restore doc:", error);
    res.status(500).json({ error: "Failed to restore document" });
  }
};

// GET /api/docs/favorites - Current user's favorited doc IDs
export const getDocFavorites: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsRead(req, res);
    if (!ctx) return;

    const userId = userIdOf(ctx);
    const organizationId = ctx.org._id;

    const favs = await (DocumentFavorite as any)
      .find({ userId, organizationId })
      .select("documentId")
      .lean();

    res.json({
      documentIds: favs.map((f: any) => f.documentId?.toString()),
    });
  } catch (error) {
    console.error("Failed to fetch favorites:", error);
    res.status(500).json({ error: "Failed to fetch favorites" });
  }
};

// POST /api/docs/:id/favorite
export const addDocFavorite: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id;
    const userId = userIdOf(ctx);
    const doc = await loadDocForOrg(req.params.id as string, organizationId.toString());
    if (!doc || doc.deletedAt) return res.status(404).json({ error: "Document not found" });
    if (!canViewDoc(doc, userId, ctx.user)) {
      return res.status(404).json({ error: "Document not found" });
    }

    await (DocumentFavorite as any).findOneAndUpdate(
      { userId, documentId: doc._id },
      { userId, organizationId, documentId: doc._id },
      { upsert: true, new: true }
    );

    res.json({ favorited: true, documentId: doc._id.toString() });
  } catch (error) {
    console.error("Failed to favorite doc:", error);
    res.status(500).json({ error: "Failed to favorite document" });
  }
};

// DELETE /api/docs/:id/favorite
export const removeDocFavorite: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id;
    const userId = userIdOf(ctx);

    await (DocumentFavorite as any).deleteOne({
      userId,
      organizationId,
      documentId: req.params.id,
    });

    res.json({ favorited: false, documentId: req.params.id });
  } catch (error) {
    console.error("Failed to unfavorite doc:", error);
    res.status(500).json({ error: "Failed to unfavorite document" });
  }
};

const transferOwnershipSchema = z.object({
  newOwnerId: z.string().min(1),
});

// POST /api/docs/:id/transfer-ownership — move createdBy to another org member
export const transferDocOwnership: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const organizationId = ctx.org._id;
    const userId = userIdOf(ctx);
    const body = transferOwnershipSchema.parse(req.body);

    if (!mongoose.Types.ObjectId.isValid(body.newOwnerId)) {
      return res.status(400).json({ error: "Invalid new owner ID" });
    }

    const doc = await loadDocForOrg(req.params.id as string, organizationId.toString());
    if (!doc || doc.deletedAt) {
      return res.status(404).json({ error: "Document not found" });
    }

    if (!canTransferOwnership(doc, userId, ctx.user)) {
      return res.status(403).json({
        error: "Only the document owner or an admin can transfer ownership",
      });
    }

    if (body.newOwnerId === userId && isDocCreator(doc, userId)) {
      return res.status(400).json({ error: "You already own this document" });
    }

    const previousOwnerId =
      doc.createdBy?._id?.toString?.() ||
      doc.createdBy?.toString?.() ||
      null;

    if (previousOwnerId && body.newOwnerId === previousOwnerId) {
      return res.status(400).json({ error: "This user already owns the document" });
    }

    const newOwner = await User.findOne({
      _id: body.newOwnerId,
      organizationId,
    }).select("_id firstName lastName email");

    if (!newOwner) {
      return res.status(404).json({
        error: "New owner must be a member of your organization",
      });
    }

    // previous owner stays as editor
    const collabIds = new Set(
      (doc.collaborators || []).map((c: any) =>
        c?._id?.toString?.() || c?.toString?.()
      )
    );
    if (previousOwnerId && previousOwnerId !== body.newOwnerId) {
      collabIds.add(previousOwnerId);
    }
    // new owner shouldn't remain listed as collaborator (they are owner)
    collabIds.delete(body.newOwnerId);

    doc.createdBy = newOwner._id;
    doc.collaborators = Array.from(collabIds);
    doc.lastEditedBy = userId;
    await doc.save();

    const populated = await (Document as any)
      .findById(doc._id)
      .populate("createdBy", "firstName lastName email")
      .populate("lastEditedBy", "firstName lastName email")
      .populate("collaborators", "firstName lastName email")
      .lean();

    res.json(formatDocResponse(populated, viewerOf(ctx)));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("Failed to transfer ownership:", error);
    res.status(500).json({ error: "Failed to transfer ownership" });
  }
};

// PATCH /api/docs/:id/reorder
export const reorderDoc: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireDocsWrite(req, res);
    if (!ctx) return;

    const { position, parentId } = req.body;
    const organizationId = ctx.org._id.toString();
    const userId = userIdOf(ctx);

    const doc = await loadDocForOrg(req.params.id as string, organizationId);
    if (!doc) return res.status(404).json({ error: "Document not found" });
    if (!canEditDoc(doc, userId, ctx.user)) {
      return res.status(403).json({ error: "You do not have permission to move this document" });
    }

    const updateData: Record<string, unknown> = {};
    if (position !== undefined) updateData.position = position;
    if (parentId !== undefined) updateData.parentId = parentId;

    await (Document as any).findOneAndUpdate(
      { _id: req.params.id, organizationId },
      { $set: updateData }
    );
    res.json({ message: "Document reordered" });
  } catch (error) {
    console.error("Failed to reorder doc:", error);
    res.status(500).json({ error: "Failed to reorder document" });
  }
};

// Re-export helper used only for clarity in tests
export { isDocCreator };
