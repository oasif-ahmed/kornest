import { RequestHandler } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Label } from "../models/Label";
import { Task } from "../models/Task";
import { requireOrgContext, assertWriteAccess } from "../lib/featureGate";
import { DEFAULT_LABEL_COLORS, normalizeLabelName } from "../../shared/taskLabels";

const labelIdString = z
  .string()
  .refine((id) => /^[a-fA-F0-9]{24}$/.test(id), "Invalid label id");

const createSchema = z.object({
  name: z.string().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

function formatLabel(doc: any) {
  return {
    id: doc._id?.toString?.() || doc.id,
    name: doc.name,
    color: doc.color || DEFAULT_LABEL_COLORS[0],
    organizationId: doc.organizationId?.toString?.() || doc.organizationId,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const getLabels: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    const labels = await (Label as any)
      .find({ organizationId: ctx.org._id })
      .sort({ name: 1 })
      .lean();

    res.json({ labels: labels.map(formatLabel) });
  } catch (error) {
    console.error("[labels] getLabels:", error);
    res.status(500).json({ error: "Failed to fetch labels" });
  }
};

export const createLabel: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const data = createSchema.parse(req.body);
    const name = data.name.trim().replace(/\s+/g, " ");
    const nameKey = normalizeLabelName(name);
    if (!nameKey) {
      return res.status(400).json({ error: "Label name is required" });
    }

    const color =
      data.color ||
      DEFAULT_LABEL_COLORS[
        Math.abs(nameKey.split("").reduce((a, c) => a + c.charCodeAt(0), 0)) %
          DEFAULT_LABEL_COLORS.length
      ];

    try {
      const label = await (Label as any).create({
        organizationId: ctx.org._id,
        name,
        nameKey,
        color,
      });
      res.status(201).json(formatLabel(label.toJSON ? label.toJSON() : label));
    } catch (err: any) {
      if (err?.code === 11000) {
        return res.status(409).json({ error: "A label with that name already exists" });
      }
      throw err;
    }
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[labels] createLabel:", error);
    res.status(500).json({ error: "Failed to create label" });
  }
};

export const updateLabel: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const id = labelIdString.parse(req.params.id);
    const data = updateSchema.parse(req.body);
    if (data.name === undefined && data.color === undefined) {
      return res.status(400).json({ error: "Nothing to update" });
    }

    const patch: Record<string, string> = {};
    if (data.name !== undefined) {
      const name = data.name.trim().replace(/\s+/g, " ");
      const nameKey = normalizeLabelName(name);
      if (!nameKey) return res.status(400).json({ error: "Label name is required" });
      patch.name = name;
      patch.nameKey = nameKey;
    }
    if (data.color !== undefined) patch.color = data.color;

    try {
      const updated = await (Label as any)
        .findOneAndUpdate(
          { _id: id, organizationId: ctx.org._id },
          { $set: patch },
          { new: true }
        )
        .lean();
      if (!updated) return res.status(404).json({ error: "Label not found" });
      res.json(formatLabel(updated));
    } catch (err: any) {
      if (err?.code === 11000) {
        return res.status(409).json({ error: "A label with that name already exists" });
      }
      throw err;
    }
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[labels] updateLabel:", error);
    res.status(500).json({ error: "Failed to update label" });
  }
};

export const deleteLabel: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const id = labelIdString.parse(req.params.id);
    const deleted = await (Label as any)
      .findOneAndDelete({ _id: id, organizationId: ctx.org._id })
      .lean();
    if (!deleted) return res.status(404).json({ error: "Label not found" });

    await (Task as any).updateMany(
      { organizationId: ctx.org._id, labels: new mongoose.Types.ObjectId(id) },
      { $pull: { labels: new mongoose.Types.ObjectId(id) } }
    );

    res.json({ ok: true, id });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[labels] deleteLabel:", error);
    res.status(500).json({ error: "Failed to delete label" });
  }
};
