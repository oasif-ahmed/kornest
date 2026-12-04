import { Request, Response, RequestHandler } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { meetLogger } from "../lib/meetLogger";
import {
  recordMeetRecordingUpload,
  recordMeetRecordingUploadError,
} from "../lib/meetMetrics";
import {
  uploadForOrganization,
  StorageQuotaError,
  classifyFileType,
} from "../services/StorageService";

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB per file (meeting recordings)
  },
});

function bufferFromBase64Body(body: Record<string, unknown>): {
  buffer: Buffer;
  mimeType: string;
  originalName: string;
} {
  const raw = body.base64Data;
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("MISSING_BASE64");
  }

  let mimeType =
    typeof body.mimeType === "string" && body.mimeType.trim()
      ? body.mimeType.trim()
      : "application/octet-stream";
  let payload = raw.trim();
  const originalName =
    typeof body.fileName === "string" && body.fileName.trim()
      ? body.fileName.trim()
      : "upload";

  const dataUrl = /^data:([^;,]*);base64,(.*)$/is.exec(payload);
  if (dataUrl) {
    const declared = dataUrl[1]?.trim();
    if (declared) mimeType = declared;
    payload = dataUrl[2] ?? "";
  }

  const buffer = Buffer.from(payload, "base64");
  if (!buffer.length) {
    throw new Error("INVALID_BASE64");
  }

  return { buffer, mimeType, originalName };
}

const uploadHandler: RequestHandler = async (req: Request, res: Response) => {
  try {
    const { requireOrgContext, assertWriteAccess, assertModule } = await import(
      "../lib/featureGate"
    );
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;
    if (!assertWriteAccess(ctx, res, req)) return;

    const user = ctx.user;
    const organizationId = user.organizationId.toString();
    const uploadedBy = user._id.toString();
    const source =
      typeof req.body?.source === "string" ? req.body.source : "other";

    if (source === "meeting" && !assertModule(ctx, res, "recording")) {
      return;
    }

    const rawSourceId =
      typeof req.body?.sourceId === "string" ? req.body.sourceId.trim() : "";
    const sourceId =
      rawSourceId && mongoose.Types.ObjectId.isValid(rawSourceId)
        ? rawSourceId
        : undefined;

    let buffer: Buffer;
    let mimeType: string;
    let originalName: string;

    if (req.file) {
      buffer = req.file.buffer;
      mimeType = req.file.mimetype;
      originalName = req.file.originalname;
    } else {
      const body = req.body as Record<string, unknown>;
      if (body && typeof body.base64Data === "string") {
        try {
          ({ buffer, mimeType, originalName } = bufferFromBase64Body(body));
        } catch (e) {
          const msg = e instanceof Error ? e.message : "";
          if (msg === "MISSING_BASE64") {
            return res.status(400).json({ error: "No file provided" });
          }
          if (msg === "INVALID_BASE64") {
            return res.status(400).json({ error: "Invalid base64 data" });
          }
          throw e;
        }
      } else {
        return res.status(400).json({ error: "No file provided" });
      }
    }

    const result = await uploadForOrganization({
      organizationId,
      uploadedBy,
      buffer,
      mimeType,
      originalName,
      source: source as any,
      sourceId,
    });

    if (source === "meeting") {
      recordMeetRecordingUpload();
      meetLogger.info("meet.recording.upload", {
        organizationId,
        uploadedBy,
        meetingId: sourceId ?? null,
        fileId: result.fileId,
        sizeBytes: result.sizeBytes,
        storageUsedBytes: result.storageUsedBytes,
        storageLimitBytes: result.storageLimitBytes,
      });
    }

    return res.json({
      url: result.url,
      name: result.name,
      type: result.type,
      mimeType,
      sizeBytes: result.sizeBytes,
      fileId: result.fileId,
      storageUsedBytes: result.storageUsedBytes,
      storageLimitBytes: result.storageLimitBytes,
    });
  } catch (error) {
    if (error instanceof StorageQuotaError) {
      const source =
        typeof req.body?.source === "string" ? req.body.source : "other";
      if (source === "meeting") {
        recordMeetRecordingUploadError("storage_quota");
        meetLogger.warn("meet.recording.upload_denied", {
          reason: "storage_quota",
          usedBytes: error.used,
          limitBytes: error.limit,
        });
      }
      return res.status(413).json({
        error: "Storage quota exceeded",
        usedBytes: error.used,
        limitBytes: error.limit,
      });
    }
    console.error("Error uploading file:", error);
    if (typeof req.body?.source === "string" && req.body.source === "meeting") {
      recordMeetRecordingUploadError("server_error");
    }
    const message =
      error instanceof Error && error.name === "ValidationError"
        ? error.message
        : "Failed to upload file to storage";
    res.status(500).json({ error: message });
  }
};

/** Multipart field `file` **or** JSON `{ fileName?, base64Data, mimeType? }` (data URLs supported). */
export const handleUpload: RequestHandler[] = [upload.single("file"), uploadHandler];

// Re-export for tests
export { classifyFileType };
