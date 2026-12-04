import AWS from "aws-sdk";
import { IStorageProvider } from "../storage.interface";

/**
 * Hetzner Object Storage Provider
 * 
 * Implements S3-compatible storage using Hetzner Object Storage.
 * Uses AWS SDK with custom endpoint configuration.
 */
export class HetznerStorageProvider implements IStorageProvider {
  private s3: AWS.S3;
  private bucket: string;
  private baseUrl: string;

  constructor() {
    const accessKeyId = process.env.HETZNER_ACCESS_KEY;
    const secretAccessKey = process.env.HETZNER_SECRET_KEY;
    const endpoint = process.env.HETZNER_ENDPOINT;
    const bucketName = process.env.HETZNER_BUCKET_NAME;
    const publicUrl = process.env.HETZNER_PUBLIC_URL;

    if (!accessKeyId || !secretAccessKey || !endpoint || !bucketName || !publicUrl) {
      throw new Error(
        "Hetzner storage configuration missing. Required: HETZNER_ACCESS_KEY, HETZNER_SECRET_KEY, HETZNER_ENDPOINT, HETZNER_BUCKET_NAME, HETZNER_PUBLIC_URL"
      );
    }

    this.s3 = new AWS.S3({
      accessKeyId,
      secretAccessKey,
      endpoint,
      s3ForcePathStyle: true, // Required for Hetzner S3-compatible storage
      signatureVersion: "v4",
    });

    this.bucket = bucketName;
    this.baseUrl = publicUrl.endsWith("/") ? publicUrl.slice(0, -1) : publicUrl;
  }

  /**
   * Strip data URL prefix from base64 string
   */
  private stripDataUrl(base64: string): string {
    const match = base64.match(/^data:[^;]+;base64,(.*)$/);
    return match ? match[1] : base64;
  }

  async upload(
    fileName: string,
    base64Data: string,
    mimeType: string
  ): Promise<{ key: string; url: string }> {
    try {
      const buffer = Buffer.from(this.stripDataUrl(base64Data), "base64");
      const key = fileName;

      await this.s3
        .putObject({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: mimeType,
        })
        .promise();

      const url = this.getUrl(key);

      return { key, url };
    } catch (error) {
      console.error("❌ Hetzner Storage Upload Error:", error);
      throw new Error(`Failed to upload file to Hetzner storage: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.s3
        .deleteObject({
          Bucket: this.bucket,
          Key: key,
        })
        .promise();
    } catch (error) {
      console.error("❌ Hetzner Storage Delete Error:", error);
      throw new Error(`Failed to delete file from Hetzner storage: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  getUrl(key: string): string {
    // Remove leading slash if present
    const cleanKey = key.startsWith("/") ? key.slice(1) : key;
    return `${this.baseUrl}/${cleanKey}`;
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.s3
        .headObject({
          Bucket: this.bucket,
          Key: key,
        })
        .promise();
      return true;
    } catch (error: any) {
      if (error.code === "NotFound" || error.statusCode === 404) {
        return false;
      }
      throw error;
    }
  }

  async copy(fromKey: string, toKey: string): Promise<string> {
    try {
      await this.s3
        .copyObject({
          Bucket: this.bucket,
          CopySource: `${this.bucket}/${fromKey}`,
          Key: toKey,
        })
        .promise();

      return this.getUrl(toKey);
    } catch (error) {
      console.error("❌ Hetzner Storage Copy Error:", error);
      throw new Error(`Failed to copy file in Hetzner storage: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
}


