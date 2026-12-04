import { authFetch } from "@/lib/api";

export async function downloadFile(url: string, name: string): Promise<void> {
  const params = new URLSearchParams({ url, name });
  const response = await authFetch(`/api/files/download?${params.toString()}`);

  if (!response.ok) {
    throw new Error("Download failed");
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function viewFile(url: string, name: string): Promise<void> {
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("blob:")) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  const params = new URLSearchParams({ url, name });
  const response = await authFetch(`/api/files/download?${params.toString()}`);
  if (!response.ok) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
}
