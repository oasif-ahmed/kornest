import crypto from "crypto";
import path from "path";
import mongoose from "mongoose";
import { uploadFile, deleteFile } from "../storage";
import { Organization, OrganizationFile } from "../models";
import { ensureOrganizationBilling } from "../lib/orgSubscription";

const MIME_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "audio/webm": ".webm",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "application/pdf": ".pdf",
};

export type UploadSource =
  | "task"
  | "chat"
  | "doc"
  | "profile"
  | "comment"
  | "submission"
  | "meeting"
  | "leave"
  | "notice"
  | "other";

export type FileType = "image" | "video" | "audio" | "file";

/** Hetzner/S3 folder for meeting recordings (source=meeting). Override via MEETING_STORAGE_PREFIX. */
export const MEETING_STORAGE_FOLDER =
  process.env.MEETING_STORAGE_PREFIX?.trim() || "kornest-meeting";

function buildStorageKey(organizationId: string, ext: string, source?: UploadSource): string {
  const id = crypto.randomUUID();
  if (source === "meeting") {
    return `${MEETING_STORAGE_FOLDER}/orgs/${organizationId}/${id}${ext}`;
  }
  return `orgs/${organizationId}/uploads/${id}${ext}`;
}

function extensionForMime(mime: string): string {
  const key = mime.split(";")[0]?.trim().toLowerCase() || "";
  return MIME_EXT[key] || "";
}

export function classifyFileType(mimetype: string): FileType {
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  if (mimetype.startsWith("audio/")) return "audio";
  return "file";
}

export class StorageQuotaError extends Error {
  used: number;
  limit: number;

  constructor(used: number, limit: number) {
    super("Storage quota exceeded");
    this.name = "StorageQuotaError";
    this.used = used;
    this.limit = limit;
  }
}

export interface UploadForOrgInput {
  organizationId: string;
  uploadedBy: string;
  buffer: Buffer;
  mimeType: string;
  originalName: string;
  source?: UploadSource;
  sourceId?: string;
}

export interface UploadForOrgResult {
  url: string;
  name: string;
  type: FileType;
  sizeBytes: number;
  fileId: string;
  storageKey: string;
  storageUsedBytes: number;
  storageLimitBytes: number;
}

export async function uploadForOrganization(
  input: UploadForOrgInput
): Promise<UploadForOrgResult> {
  const { organizationId, uploadedBy, buffer, mimeType, originalName } = input;
  const sizeBytes = buffer.length;

  if (!sizeBytes) {
    throw new Error("Empty file");
  }

  const org = await Organization.findById(organizationId);
  if (!org) {
    throw new Error("Organization not found");
  }

  await ensureOrganizationBilling(org);

  const storageLimit = org.subscription?.limits?.storageBytes ?? 0;
  const storageUsed = org.usage?.storageUsedBytes ?? 0;

  if (storageUsed + sizeBytes > storageLimit) {
    throw new StorageQuotaError(storageUsed, storageLimit);
  }

  let ext = path.extname(originalName);
  if (!ext) ext = extensionForMime(mimeType) || ".bin";

  const storageKey = buildStorageKey(organizationId, ext, input.source);
  const base64Data = buffer.toString("base64");
  const { url } = await uploadFile(storageKey, base64Data, mimeType);

  const allowedSources: UploadSource[] = [
    "task",
    "chat",
    "doc",
    "profile",
    "comment",
    "submission",
    "meeting",
    "leave",
    "notice",
    "other",
  ];
  // Map leave → doc so uploads work even if a hot-reloaded Mongoose model
  // still has the older source enum without "leave".
  const requested = input.source && allowedSources.includes(input.source) ? input.source : "other";
  const source: UploadSource =
    requested === "leave" ? "doc" : requested === "notice" ? "notice" : requested;

  // Keep schema enum in sync if the model was already compiled without "leave".
  try {
    const sourcePath = (OrganizationFile as any).schema?.path?.("source");
    if (sourcePath?.enumValues && !sourcePath.enumValues.includes("leave")) {
      sourcePath.enumValues.push("leave");
      if (sourcePath.options) sourcePath.options.enum = [...allowedSources];
    }
  } catch {
    /* ignore */
  }

  const fileDoc = await OrganizationFile.create({
    organizationId: new mongoose.Types.ObjectId(organizationId),
    storageKey,
    url,
    sizeBytes,
    mimeType,
    originalName,
    uploadedBy: new mongoose.Types.ObjectId(uploadedBy),
    source,
    sourceId: input.sourceId ? new mongoose.Types.ObjectId(input.sourceId) : undefined,
  });

  org.usage.storageUsedBytes = storageUsed + sizeBytes;
  await org.save();

  const storageUsedBytes = storageUsed + sizeBytes;

  return {
    url,
    name: originalName,
    type: classifyFileType(mimeType),
    sizeBytes,
    fileId: fileDoc._id.toString(),
    storageKey,
    storageUsedBytes,
    storageLimitBytes: storageLimit,
  };
}

export async function deleteOrganizationFile(
  fileId: string,
  organizationId: string
): Promise<void> {
  const file = await OrganizationFile.findOne({
    _id: fileId,
    organizationId,
    deletedAt: null,
  });
  if (!file) return;

  try {
    await deleteFile(file.storageKey);
  } catch (err) {
    console.error("[StorageService] Failed to delete object:", file.storageKey, err);
  }

  file.deletedAt = new Date();
  await file.save();

  const org = await Organization.findById(organizationId);
  if (org) {
    await ensureOrganizationBilling(org);
    org.usage.storageUsedBytes = Math.max(
      0,
      (org.usage?.storageUsedBytes ?? 0) - file.sizeBytes
    );
    await org.save();
  }
}

export class InvalidAttachmentUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidAttachmentUrlError";
  }
}

function normalizeAttachmentUrl(url: string): string {
  return url.trim();
}

function getAllowedStorageOrigins(): string[] {
  const candidates = [
    process.env.HETZNER_PUBLIC_URL,
    process.env.AWS_PUBLIC_URL,
    process.env.STORAGE_PUBLIC_URL,
  ]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => {
      try {
        return new URL(value).origin;
      } catch {
        return null;
      }
    })
    .filter((value): value is string => !!value);

  return [...new Set(candidates)];
}

function attachmentUrlUsesAllowedStorage(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  const allowedOrigins = getAllowedStorageOrigins();
  if (allowedOrigins.length === 0) {
    return true;
  }

  return allowedOrigins.includes(parsed.origin);
}

function attachmentUrlPathMatchesOrg(url: string, organizationId: string): boolean {
  try {
    const path = decodeURIComponent(new URL(url).pathname).replace(/^\/+/, "");
    const orgSegment = `orgs/${organizationId}/`;
    const meetingSegment = `${MEETING_STORAGE_FOLDER}/orgs/${organizationId}/`;
    return path.includes(orgSegment) || path.includes(meetingSegment);
  } catch {
    return false;
  }
}

/** Reject chat (and similar) attachments that are not org-uploaded storage URLs. */
export async function assertOrgAttachmentUrls(
  organizationId: string,
  attachments: { url: string }[] | undefined
): Promise<void> {
  if (!attachments?.length) return;

  const orgId = organizationId.toString();
  const urls = attachments
    .map((attachment) => normalizeAttachmentUrl(attachment.url))
    .filter(Boolean);

  if (urls.length !== attachments.length) {
    throw new InvalidAttachmentUrlError("Attachment URL is required");
  }

  const uniqueUrls = [...new Set(urls)];

  for (const url of uniqueUrls) {
    if (!attachmentUrlUsesAllowedStorage(url)) {
      throw new InvalidAttachmentUrlError("Attachment must use organization storage");
    }
    if (!attachmentUrlPathMatchesOrg(url, orgId)) {
      throw new InvalidAttachmentUrlError("Attachment URL does not belong to your organization");
    }
  }

  const registered = await OrganizationFile.find({
    organizationId: new mongoose.Types.ObjectId(orgId),
    url: { $in: uniqueUrls },
    deletedAt: null,
  })
    .select("url")
    .lean();

  const registeredUrls = new Set(registered.map((file) => file.url));
  for (const url of uniqueUrls) {
    if (!registeredUrls.has(url)) {
      throw new InvalidAttachmentUrlError("Attachment URL is not registered for your organization");
    }
  }
}
