import { RequestHandler } from "express";
import mongoose from "mongoose";
import { OrganizationFile, Meeting, User, Organization } from "../models";
import { deleteOrganizationFile } from "../services/StorageService";

export const getMeetingRecordings: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertModule } = await import("../lib/featureGate");
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertModule(ctx, res, "recording")) return;

    const organizationId = ctx.user.organizationId;
    const meetingIdParam =
      typeof req.query.meetingId === "string" ? req.query.meetingId.trim() : "";

    const filter: Record<string, unknown> = {
      organizationId,
      source: "meeting",
      deletedAt: null,
    };

    if (meetingIdParam && mongoose.Types.ObjectId.isValid(meetingIdParam)) {
      filter.sourceId = new mongoose.Types.ObjectId(meetingIdParam);
    }

    const files = await OrganizationFile.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const meetingIds = [
      ...new Set(
        files
          .map((f) => f.sourceId?.toString())
          .filter((id): id is string => !!id)
      ),
    ];

    const meetings =
      meetingIds.length > 0
        ? await Meeting.find({
            _id: { $in: meetingIds },
            organizationId,
          })
            .select("title")
            .lean()
        : [];

    const meetingTitleById = new Map(
      meetings.map((m: any) => [m._id.toString(), m.title as string])
    );

    const uploaderIds = [
      ...new Set(
        files
          .map((f) => f.uploadedBy?.toString())
          .filter((id): id is string => !!id)
      ),
    ];

    const uploaders =
      uploaderIds.length > 0
        ? await User.find({ _id: { $in: uploaderIds } })
            .select("firstName lastName")
            .lean()
        : [];

    const uploaderNameById = new Map(
      uploaders.map((u: any) => [
        u._id.toString(),
        `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || "Unknown",
      ])
    );

    res.json({
      recordings: files.map((f: any) => ({
        id: f._id.toString(),
        name: f.originalName,
        url: f.url,
        sizeBytes: f.sizeBytes,
        mimeType: f.mimeType,
        meetingId: f.sourceId?.toString() ?? null,
        meetingTitle: f.sourceId
          ? meetingTitleById.get(f.sourceId.toString()) ?? null
          : null,
        uploadedByName: f.uploadedBy
          ? uploaderNameById.get(f.uploadedBy.toString()) ?? null
          : null,
        createdAt: f.createdAt,
      })),
    });
  } catch (error) {
    console.error("Error listing meeting recordings:", error);
    res.status(500).json({ error: "Failed to list meeting recordings" });
  }
};

export const deleteMeetingRecording: RequestHandler = async (req, res) => {
  try {
    const { requireOrgContext, assertWriteAccess, assertModule } = await import(
      "../lib/featureGate"
    );
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;
    if (!assertModule(ctx, res, "recording")) return;

    const fileId = req.params.fileId;
    if (!fileId || !mongoose.Types.ObjectId.isValid(fileId)) {
      return res.status(400).json({ error: "Invalid recording id" });
    }

    const organizationId = ctx.user.organizationId.toString();

    const file = await OrganizationFile.findOne({
      _id: fileId,
      organizationId: ctx.user.organizationId,
      source: "meeting",
      deletedAt: null,
    }).lean();

    if (!file) {
      return res.status(404).json({ error: "Recording not found" });
    }

    await deleteOrganizationFile(fileId, organizationId);

    const org = await Organization.findById(organizationId).lean();

    res.json({
      success: true,
      storageUsedBytes: org?.usage?.storageUsedBytes ?? 0,
      storageLimitBytes: org?.subscription?.limits?.storageBytes ?? 0,
    });
  } catch (error) {
    console.error("Error deleting meeting recording:", error);
    res.status(500).json({ error: "Failed to delete recording" });
  }
};
