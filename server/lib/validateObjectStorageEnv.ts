const HETZNER_KEYS = [
  "HETZNER_ACCESS_KEY",
  "HETZNER_SECRET_KEY",
  "HETZNER_ENDPOINT",
  "HETZNER_BUCKET_NAME",
  "HETZNER_PUBLIC_URL",
] as const;

const AWS_KEYS = [
  "AWS_S3_ACCESS_KEY",
  "AWS_S3_SECRET_KEY",
  "AWS_S3_REGION",
  "AWS_S3_BUCKET_NAME",
] as const;

export function getObjectStorageProviderType(): string {
  return (process.env.STORAGE_PROVIDER || "hetzner").toLowerCase();
}

/** Collect missing env keys for the configured object storage provider. */
export function collectObjectStorageEnvGaps(): string[] {
  const missing: string[] = [];
  const provider = getObjectStorageProviderType();

  if (provider === "aws" || provider === "s3") {
    for (const key of AWS_KEYS) {
      if (!process.env[key]?.trim()) missing.push(key);
    }
    return missing;
  }

  for (const key of HETZNER_KEYS) {
    if (!process.env[key]?.trim()) missing.push(key);
  }
  return missing;
}

export function validateObjectStorageEnv(): void {
  if (process.env.NODE_ENV !== "production") return;

  const missing = collectObjectStorageEnvGaps();
  if (missing.length === 0) return;

  throw new Error(
    `[production] Object storage not configured (${getObjectStorageProviderType()}). ` +
      `Missing: ${missing.join(", ")}. See .env.example and docs/HETZNER_OBJECT_STORAGE.md. ` +
      "Use Hetzner Object Storage for org files and meeting recordings — not Storage Box."
  );
}
