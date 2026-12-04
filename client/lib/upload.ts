import { QueryClient } from "@tanstack/react-query";
import { authFetch, getAuthHeaders } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

export interface UploadResult {
  url: string;
  name: string;
  type: "image" | "video" | "audio" | "file";
  sizeBytes: number;
  fileId: string;
  storageUsedBytes?: number;
  storageLimitBytes?: number;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function uploadOrgFile(
  file: File,
  options?: {
    source?: "task" | "chat" | "doc" | "profile" | "comment" | "submission" | "meeting" | "other";
    sourceId?: string;
    queryClient?: QueryClient;
    userId?: string;
  }
): Promise<UploadResult> {
  const base64Data = await fileToBase64(file);
  const res = await authFetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: file.name,
      base64Data,
      mimeType: file.type || "application/octet-stream",
      source: options?.source ?? "other",
      sourceId: options?.sourceId,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const message = (err as { error?: string }).error || "Upload failed";
    if (res.status === 413) {
      throw new Error("Storage quota exceeded. Upgrade your plan or free up space.");
    }
    throw new Error(message);
  }

  const data = await res.json();

  if (options?.queryClient && options?.userId) {
    await options.queryClient.invalidateQueries({
      queryKey: queryKeys.billing.plan(options.userId),
    });
  }

  return data;
}

export async function uploadOrgBlob(
  blob: Blob,
  fileName: string,
  options?: {
    source?: "task" | "chat" | "doc" | "profile" | "comment" | "submission" | "meeting" | "other";
    sourceId?: string;
    queryClient?: QueryClient;
    userId?: string;
    onProgress?: (percent: number) => void;
  }
): Promise<UploadResult> {
  if (options?.onProgress) {
    return uploadOrgBlobWithProgress(blob, fileName, options);
  }

  const formData = new FormData();
  formData.append("file", blob, fileName);
  formData.append("source", options?.source ?? "meeting");
  if (options?.sourceId) {
    formData.append("sourceId", options.sourceId);
  }

  const res = await authFetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const message = (err as { error?: string }).error || "Upload failed";
    if (res.status === 413) {
      throw new Error("Storage quota exceeded. Upgrade your plan or free up space.");
    }
    throw new Error(message);
  }

  const data = await res.json();

  if (options?.queryClient && options?.userId) {
    await options.queryClient.invalidateQueries({
      queryKey: queryKeys.billing.plan(options.userId),
    });
  }

  return data;
}

function uploadHttpError(status: number, responseText: string): Error {
  if (status === 413) {
    try {
      const body = JSON.parse(responseText) as { error?: string };
      if (body.error?.toLowerCase().includes("quota")) {
        return new Error("Storage quota exceeded. Upgrade your plan or free up space.");
      }
    } catch {
      /* HTML 413 from nginx / Cloudflare */
    }
    return new Error(
      "Recording is too large for the server upload limit (~1 MB). Admin must raise nginx client_max_body_size."
    );
  }
  if (status === 0) {
    return new Error("Upload was interrupted. Check your connection and retry.");
  }
  try {
    const body = JSON.parse(responseText) as { error?: string };
    if (body.error) return new Error(body.error);
  } catch {
    /* non-JSON */
  }
  return new Error(`Upload failed (HTTP ${status})`);
}

async function uploadOrgBlobWithProgress(
  blob: Blob,
  fileName: string,
  options: {
    source?: "task" | "chat" | "doc" | "profile" | "comment" | "submission" | "meeting" | "other";
    sourceId?: string;
    queryClient?: QueryClient;
    userId?: string;
    onProgress?: (percent: number) => void;
  }
): Promise<UploadResult> {
  const formData = new FormData();
  formData.append("file", blob, fileName);
  formData.append("source", options.source ?? "meeting");
  if (options.sourceId) {
    formData.append("sourceId", options.sourceId);
  }

  const data = await new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");

    const headers = getAuthHeaders();
    if (headers instanceof Headers) {
      headers.forEach((value, key) => xhr.setRequestHeader(key, value));
    } else if (Array.isArray(headers)) {
      headers.forEach(([key, value]) => xhr.setRequestHeader(key, value));
    } else if (headers && typeof headers === "object") {
      Object.entries(headers).forEach(([key, value]) => {
        if (typeof value === "string") xhr.setRequestHeader(key, value);
      });
    }

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !options.onProgress) return;
      const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
      options.onProgress(percent);
    };

    xhr.timeout = 15 * 60 * 1000; // 15 min for large recordings

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        let payload: UploadResult;
        try {
          payload = JSON.parse(xhr.responseText);
        } catch {
          reject(new Error("Upload failed: invalid server response"));
          return;
        }
        resolve(payload);
        return;
      }
      reject(uploadHttpError(xhr.status, xhr.responseText));
    };

    xhr.onerror = () =>
      reject(new Error("Network error during upload. Save to device and retry later."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.ontimeout = () =>
      reject(new Error("Upload timed out. Try again or save to this device first."));
    xhr.send(formData);
  });

  options.onProgress?.(100);

  if (options.queryClient && options.userId) {
    await options.queryClient.invalidateQueries({
      queryKey: queryKeys.billing.plan(options.userId),
    });
  }

  return data;
}
