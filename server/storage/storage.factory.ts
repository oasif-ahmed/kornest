import { IStorageProvider } from "./storage.interface";
import { AWSStorageProvider } from "./providers/aws.provider";
import { HetznerStorageProvider } from "./providers/hetzner.provider";

/**
 * Storage Factory
 * 
 * Factory pattern for creating storage provider instances.
 * This allows easy switching between storage providers via environment variable.
 * 
 * Usage:
 *   const provider = StorageFactory.getProvider();
 *   const result = await provider.upload(fileName, base64Data, mimeType);
 */
export class StorageFactory {
  private static provider: IStorageProvider | null = null;

  /**
   * Get the configured storage provider instance
   * @returns IStorageProvider instance based on STORAGE_PROVIDER env variable
   */
  static getProvider(): IStorageProvider {
    // Return cached instance if available
    if (this.provider) {
      return this.provider;
    }

    // Get provider type from environment (default: 'hetzner')
    const providerType = (process.env.STORAGE_PROVIDER || "hetzner").toLowerCase();

    try {
      switch (providerType) {
        case "hetzner":
          this.provider = new HetznerStorageProvider();
          console.log("✅ Using Hetzner Object Storage");
          break;

        case "aws":
        case "s3":
          this.provider = new AWSStorageProvider();
          console.log("✅ Using AWS S3 Storage");
          break;

        default:
          console.warn(
            `⚠️ Unknown storage provider: ${providerType}. Falling back to Hetzner.`
          );
          this.provider = new HetznerStorageProvider();
      }
    } catch (error) {
      console.error("❌ Failed to initialize storage provider:", error);
      throw new Error(
        `Storage provider initialization failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }

    return this.provider;
  }

  /**
   * Set a custom provider instance (useful for testing)
   * @param provider - The storage provider instance to use
   */
  static setProvider(provider: IStorageProvider): void {
    this.provider = provider;
  }

  /**
   * Reset the provider instance (useful for testing or re-initialization)
   */
  static resetProvider(): void {
    this.provider = null;
  }

  /**
   * Get the current provider type
   * @returns The current storage provider type
   */
  static getProviderType(): string {
    return process.env.STORAGE_PROVIDER || "hetzner";
  }
}


