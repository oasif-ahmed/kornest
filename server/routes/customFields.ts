import { RequestHandler } from "express";
import { z } from "zod";
import { CustomField } from "../models/CustomField";
import { requireOrgContext, assertWriteAccess } from "../lib/featureGate";
import { requireOrgAdmin } from "../lib/orgAdminAuth";
import { actorDisplayName, logOrgActivity } from "../lib/orgActivityLog";

const keySchema = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z][a-z0-9_]*$/, "Key must be snake_case starting with a letter");

const createSchema = z.object({
  key: keySchema,
  name: z.string().min(1).max(80),
  type: z.enum(["text", "number", "select", "date"]).default("text"),
  options: z.array(z.string().max(80)).max(50).optional(),
  appliesTo: z.array(z.string()).max(10).optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  options: z.array(z.string().max(80)).max(50).optional(),
  appliesTo: z.array(z.string()).max(10).optional(),
});

function formatField(doc: any) {
  return {
    id: doc._id?.toString?.() || doc.id,
    key: doc.key,
    name: doc.name,
    type: doc.type,
    options: doc.options || [],
    appliesTo: doc.appliesTo || [],
    organizationId: doc.organizationId?.toString?.() || doc.organizationId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const getCustomFields: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    const fields = await (CustomField as any)
      .find({ organizationId: ctx.org._id })
      .sort({ name: 1 })
      .lean();
    res.json({ fields: fields.map(formatField) });
  } catch (error) {
    console.error("[custom-fields] list:", error);
    res.status(500).json({ error: "Failed to fetch custom fields" });
  }
};

export const createCustomField: RequestHandler = async (req, res) => {
  try {
    const admin = await requireOrgAdmin(req, res);
    if (!admin) return;
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = createSchema.parse(req.body);
    try {
      const field = await (CustomField as any).create({
        organizationId: ctx.org._id,
        key: data.key,
        name: data.name.trim(),
        type: data.type,
        options: data.type === "select" ? data.options || [] : [],
        appliesTo: data.appliesTo || [],
      });
      void logOrgActivity({
        organizationId: ctx.org._id,
        action: "custom_field_created",
        actorUserId: admin.userId,
        actorEmail: admin.user.email,
        actorName: actorDisplayName(admin.user),
        details: { key: data.key, name: data.name, type: data.type },
      });
      res.status(201).json(formatField(field.toJSON ? field.toJSON() : field));
    } catch (err: any) {
      if (err?.code === 11000) {
        return res.status(409).json({ error: "A field with that key already exists" });
      }
      throw err;
    }
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[custom-fields] create:", error);
    res.status(500).json({ error: "Failed to create custom field" });
  }
};

export const updateCustomField: RequestHandler = async (req, res) => {
  try {
    const admin = await requireOrgAdmin(req, res);
    if (!admin) return;
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = updateSchema.parse(req.body);
    const $set: Record<string, unknown> = {};
    if (data.name !== undefined) $set.name = data.name.trim();
    if (data.options !== undefined) $set.options = data.options;
    if (data.appliesTo !== undefined) $set.appliesTo = data.appliesTo;

    const updated = await (CustomField as any)
      .findOneAndUpdate(
        { _id: req.params.id, organizationId: ctx.org._id },
        { $set },
        { new: true }
      )
      .lean();

    if (!updated) return res.status(404).json({ error: "Custom field not found" });
    res.json(formatField(updated));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[custom-fields] update:", error);
    res.status(500).json({ error: "Failed to update custom field" });
  }
};

export const deleteCustomField: RequestHandler = async (req, res) => {
  try {
    const admin = await requireOrgAdmin(req, res);
    if (!admin) return;
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const deleted = await (CustomField as any).findOneAndDelete({
      _id: req.params.id,
      organizationId: ctx.org._id,
    });
    if (!deleted) return res.status(404).json({ error: "Custom field not found" });

    void logOrgActivity({
      organizationId: ctx.org._id,
      action: "custom_field_deleted",
      actorUserId: admin.userId,
      actorEmail: admin.user.email,
      actorName: actorDisplayName(admin.user),
      details: { key: deleted.key, name: deleted.name },
    });

    res.json({ message: "Custom field deleted" });
  } catch (error) {
    console.error("[custom-fields] delete:", error);
    res.status(500).json({ error: "Failed to delete custom field" });
  }
};
