import AWS from "aws-sdk";
import { IStorageProvider } from "../storage.interface";

/**
 * AWS S3 Storage Provider
 * 
 * Implements storage using AWS S3.
 * This is the default provider for backward compatibility.
 */
export class AWSStorageProvider implements IStorageProvider {
  private s3: AWS.S3;
  private bucket: string;
  private region: string;

  constructor() {
    const accessKeyId = process.env.AWS_S3_ACCESS_KEY;
    const secretAccessKey = process.env.AWS_S3_SECRET_KEY;
    const region = process.env.AWS_S3_REGION;
    const bucketName = process.env.AWS_S3_BUCKET_NAME;

    if (!accessKeyId || !secretAccessKey || !region || !bucketName) {
      throw new Error(
        "AWS S3 storage configuration missing. Required: AWS_S3_ACCESS_KEY, AWS_S3_SECRET_KEY, AWS_S3_REGION, AWS_S3_BUCKET_NAME"
      );
    }

    this.s3 = new AWS.S3({
      accessKeyId,
      secretAccessKey,
      region,
      signatureVersion: "v4",
    });

    this.bucket = bucketName;
    this.region = region;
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
      console.error("❌ AWS S3 Upload Error:", error);
      throw new Error(`Failed to upload file to AWS S3: ${error instanceof Error ? error.message : "Unknown error"}`);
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
      console.error("❌ AWS S3 Delete Error:", error);
      throw new Error(`Failed to delete file from AWS S3: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  getUrl(key: string): string {
    // Remove leading slash if present
    const cleanKey = key.startsWith("/") ? key.slice(1) : key;
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${cleanKey}`;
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
      console.error("❌ AWS S3 Copy Error:", error);
      throw new Error(`Failed to copy file in AWS S3: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
}


