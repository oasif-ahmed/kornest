import { RequestHandler } from "express";
import { StorageFactory } from "../storage";
import { MEETING_STORAGE_FOLDER } from "../services/StorageService";
import { collectObjectStorageEnvGaps, getObjectStorageProviderType } from "../lib/validateObjectStorageEnv";
export const handleStorageHealth: RequestHandler = (_req, res) => {
  const provider = getObjectStorageProviderType();
  const missing = collectObjectStorageEnvGaps();

  if (missing.length > 0) {
    return res.status(503).json({
      status: "degraded",
      provider,
      missing,
      pathPrefix: "orgs/{organizationId}/uploads/",
      meetingPathPrefix: `${MEETING_STORAGE_FOLDER}/orgs/{organizationId}/`,
      note: "Org files and meeting recordings use object storage, not VPS disk.",
    });
  }

  try {
    StorageFactory.getProvider();
    const bucket =
      provider === "aws" || provider === "s3"
        ? process.env.AWS_S3_BUCKET_NAME ?? null
        : process.env.HETZNER_BUCKET_NAME ?? null;

    return res.json({
      status: "ok",
      provider,
      bucket,
      pathPrefix: "orgs/{organizationId}/uploads/",
      meetingPathPrefix: `${MEETING_STORAGE_FOLDER}/orgs/{organizationId}/`,
      sources: ["task", "chat", "doc", "profile", "meeting", "other"],
    });
  } catch (error) {
    return res.status(503).json({
      status: "degraded",
      provider,
      message: error instanceof Error ? error.message : "Storage provider failed to initialize",
    });
  }
};
