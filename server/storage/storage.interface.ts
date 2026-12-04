/**
 * Storage Provider Interface
 * 
 * This interface defines the contract for all storage providers.
 * Implementing this interface allows easy switching between storage providers
 * (AWS S3, Hetzner, DigitalOcean, etc.) without changing application code.
 */
export interface IStorageProvider {
  /**
   * Upload a file to storage
   * @param fileName - The file name/key to store the file as
   * @param base64Data - Base64 encoded file data (can be data URL or raw base64)
   * @param mimeType - MIME type of the file (e.g., 'image/png', 'application/pdf')
   * @returns Promise with the storage key and public URL
   */
  upload(
    fileName: string,
    base64Data: string,
    mimeType: string
  ): Promise<{ key: string; url: string }>;

  /**
   * Delete a file from storage
   * @param key - The storage key of the file to delete
   * @returns Promise that resolves when file is deleted
   */
  delete(key: string): Promise<void>;

  /**
   * Get the public URL for a file
   * @param key - The storage key of the file
   * @returns The public URL to access the file
   */
  getUrl(key: string): string;

  /**
   * Check if a file exists in storage
   * @param key - The storage key to check
   * @returns Promise that resolves to true if file exists, false otherwise
   */
  exists(key: string): Promise<boolean>;

  /**
   * Copy a file from one key to another (useful for migrations)
   * @param fromKey - Source key
   * @param toKey - Destination key
   * @returns Promise with the new file URL
   */
  copy(fromKey: string, toKey: string): Promise<string>;
}


