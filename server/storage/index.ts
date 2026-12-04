/**
 * Storage Module - Public API
 * 
 * This is the main entry point for storage operations.
 * Use these functions instead of directly accessing storage providers.
 * 
 * Example:
 *   import { uploadFile, getFileUrl } from './storage';
 *   const result = await uploadFile('image.png', base64Data, 'image/png');
 *   const url = getFileUrl('image.png');
 */

import { StorageFactory } from "./storage.factory";
import { IStorageProvider } from "./storage.interface";

/**
 * Upload a file to storage
 * 
 * @param fileName - The file name/key to store the file as
 * @param base64Data - Base64 encoded file data (can be data URL or raw base64)
 * @param mimeType - MIME type of the file (e.g., 'image/png', 'application/pdf')
 * @returns Promise with the storage key and public URL
 * 
 * @example
 * const result = await uploadFile('agencies/123.png', base64Data, 'image/png');
 * console.log(result.url); // Public URL
 */
export const uploadFile = async (
  fileName: string,
  base64Data: string,
  mimeType: string
): Promise<{ key: string; url: string }> => {
  const provider = StorageFactory.getProvider();
  return provider.upload(fileName, base64Data, mimeType);
};

/**
 * Delete a file from storage
 * 
 * @param key - The storage key of the file to delete
 * @returns Promise that resolves when file is deleted
 * 
 * @example
 * await deleteFile('agencies/123.png');
 */
export const deleteFile = async (key: string): Promise<void> => {
  const provider = StorageFactory.getProvider();
  return provider.delete(key);
};

/**
 * Get the public URL for a file
 * 
 * @param key - The storage key of the file
 * @returns The public URL to access the file
 * 
 * @example
 * const url = getFileUrl('agencies/123.png');
 */
export const getFileUrl = (key: string): string => {
  const provider = StorageFactory.getProvider();
  return provider.getUrl(key);
};

/**
 * Check if a file exists in storage
 * 
 * @param key - The storage key to check
 * @returns Promise that resolves to true if file exists, false otherwise
 * 
 * @example
 * const exists = await fileExists('agencies/123.png');
 */
export const fileExists = async (key: string): Promise<boolean> => {
  const provider = StorageFactory.getProvider();
  return provider.exists(key);
};

/**
 * Copy a file from one key to another (useful for migrations)
 * 
 * @param fromKey - Source key
 * @param toKey - Destination key
 * @returns Promise with the new file URL
 * 
 * @example
 * const newUrl = await copyFile('old/path.png', 'new/path.png');
 */
export const copyFile = async (fromKey: string, toKey: string): Promise<string> => {
  const provider = StorageFactory.getProvider();
  return provider.copy(fromKey, toKey);
};

/**
 * Get the storage provider instance directly (advanced usage)
 * 
 * @returns The current storage provider instance
 */
export const getStorageProvider = (): IStorageProvider => {
  return StorageFactory.getProvider();
};

// Re-export types for convenience
export type { IStorageProvider } from "./storage.interface";
export { StorageFactory } from "./storage.factory";


