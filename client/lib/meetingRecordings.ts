import { QueryClient } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

export interface MeetingRecordingItem {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
  mimeType: string;
  meetingId: string | null;
  meetingTitle: string | null;
  uploadedByName: string | null;
  createdAt: string;
}

export async function fetchMeetingRecordings(meetingId?: string): Promise<MeetingRecordingItem[]> {
  const params = meetingId ? `?meetingId=${encodeURIComponent(meetingId)}` : "";
  const res = await authFetch(`/api/meetings/recordings${params}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Failed to load recordings");
  }
  const data = await res.json();
  return data.recordings ?? [];
}

export async function deleteMeetingRecording(
  fileId: string,
  options?: { queryClient?: QueryClient; userId?: string }
): Promise<void> {
  const res = await authFetch(`/api/meetings/recordings/${fileId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || "Failed to delete recording");
  }

  if (options?.queryClient && options?.userId) {
    await options.queryClient.invalidateQueries({
      queryKey: queryKeys.billing.plan(options.userId),
    });
  }
}

export async function fetchRecordingBlob(url: string, name: string): Promise<Blob> {
  const params = new URLSearchParams({ url, name });
  const res = await authFetch(`/api/files/download?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to load recording");
  return res.blob();
}
