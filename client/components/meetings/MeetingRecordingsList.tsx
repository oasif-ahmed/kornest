import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import {
  deleteMeetingRecording,
  fetchMeetingRecordings,
  fetchRecordingBlob,
  MeetingRecordingItem,
} from "@/lib/meetingRecordings";
import { downloadFile } from "@/lib/download";
import { cn } from "@/lib/utils";
import {
  Calendar,
  Download,
  Film,
  Loader2,
  Play,
  Trash2,
  User,
} from "lucide-react";

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface MeetingRecordingsListProps {
  meetingId?: string;
  searchQuery?: string;
  isLoading?: boolean;
  onLoadingChange?: (loading: boolean) => void;
  className?: string;
  tone?: "light" | "dark";
  refreshKey?: number;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function MeetingRecordingsList({
  meetingId,
  searchQuery = "",
  isLoading: isLoadingProp,
  onLoadingChange,
  className,
  tone = "light",
  refreshKey = 0,
  emptyTitle = "No recordings yet",
  emptyDescription = "Record a meeting with Business plan — files appear here after you stop recording.",
}: MeetingRecordingsListProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [recordings, setRecordings] = useState<MeetingRecordingItem[]>([]);
  const [internalLoading, setInternalLoading] = useState(true);
  const [playing, setPlaying] = useState<MeetingRecordingItem | null>(null);
  const [playUrl, setPlayUrl] = useState<string | null>(null);
  const [playLoading, setPlayLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MeetingRecordingItem | null>(null);

  const isLoading = isLoadingProp ?? internalLoading;
  const isDark = tone === "dark";

  const loadRecordings = useCallback(async () => {
    try {
      onLoadingChange?.(true);
      setInternalLoading(true);
      const list = await fetchMeetingRecordings(meetingId);
      setRecordings(list);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not load recordings",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setInternalLoading(false);
      onLoadingChange?.(false);
    }
  }, [meetingId, onLoadingChange, toast, refreshKey]);

  useEffect(() => {
    void loadRecordings();
  }, [loadRecordings]);

  const filtered = recordings.filter((r) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      (r.meetingTitle?.toLowerCase().includes(q) ?? false) ||
      (r.uploadedByName?.toLowerCase().includes(q) ?? false)
    );
  });

  const closePlayer = useCallback(() => {
    if (playUrl) URL.revokeObjectURL(playUrl);
    setPlayUrl(null);
    setPlaying(null);
    setPlayLoading(false);
  }, [playUrl]);

  const handlePlay = async (recording: MeetingRecordingItem) => {
    setPlaying(recording);
    setPlayLoading(true);
    try {
      if (playUrl) URL.revokeObjectURL(playUrl);
      const blob = await fetchRecordingBlob(recording.url, recording.name);
      setPlayUrl(URL.createObjectURL(blob));
    } catch {
      closePlayer();
      toast({
        variant: "destructive",
        title: "Playback failed",
        description: "Could not load this recording.",
      });
    } finally {
      setPlayLoading(false);
    }
  };

  const handleDownload = async (recording: MeetingRecordingItem) => {
    setDownloadingId(recording.id);
    try {
      await downloadFile(recording.url, recording.name);
      toast({ title: "Download started" });
    } catch {
      toast({
        variant: "destructive",
        title: "Download failed",
        description: "Could not download this recording.",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!pendingDelete) return;
    setDeletingId(pendingDelete.id);
    try {
      await deleteMeetingRecording(pendingDelete.id, {
        queryClient,
        userId: user?.id,
      });
      setRecordings((prev) => prev.filter((r) => r.id !== pendingDelete.id));
      if (playing?.id === pendingDelete.id) closePlayer();
      toast({ title: "Recording deleted", description: "Storage quota has been updated." });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setDeletingId(null);
      setPendingDelete(null);
    }
  };

  if (isLoading) {
    return (
      <div className={cn("flex items-center justify-center py-16", className)}>
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className={cn("py-10 text-center", className)}>
        <Film
          className={cn(
            "mx-auto mb-4 size-10",
            isDark ? "text-muted-foreground/60" : "text-muted-foreground/50"
          )}
        />
        <h3
          className={cn(
            "text-sm font-semibold",
            isDark ? "text-white" : "text-foreground"
          )}
        >
          {emptyTitle}
        </h3>
        <p className="mt-2 text-xs text-muted-foreground">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <>
      <ScrollArea className={cn("max-h-[min(70vh,720px)]", className)}>
        <div className="space-y-3 pr-4">
          {filtered.map((recording) => {
            const busy =
              downloadingId === recording.id ||
              deletingId === recording.id ||
              (playing?.id === recording.id && playLoading);

            return (
              <div
                key={recording.id}
                className={cn(
                  "flex flex-col gap-3 rounded-lg border p-3 max-lg:gap-2.5",
                  isDark
                    ? "border-border/60 bg-muted/40"
                    : "border-border/50 bg-card/60 md:flex-row md:items-center md:justify-between lg:flex-row lg:items-center lg:justify-between md:p-4"
                )}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p
                    className={cn(
                      "truncate text-sm font-medium",
                      isDark ? "text-white" : "text-foreground"
                    )}
                  >
                    {recording.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(recording.sizeBytes)} · {formatDate(recording.createdAt)}
                  </p>
                  {!meetingId && recording.meetingTitle && (
                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} />
                        {recording.meetingTitle}
                      </span>
                      {recording.uploadedByName && (
                        <span className="inline-flex items-center gap-1">
                          <User size={12} />
                          {recording.uploadedByName}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap gap-1.5 max-lg:w-full max-lg:justify-between md:flex-nowrap md:justify-end lg:justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    className={cn("max-lg:flex-1 max-lg:min-w-0", isDark && "h-8 border-border/40 text-white hover:bg-muted")}
                    disabled={busy}
                    onClick={() => void handlePlay(recording)}
                  >
                    {playing?.id === recording.id && playLoading ? (
                      <Loader2 size={14} className="mr-1.5 animate-spin" />
                    ) : (
                      <Play size={14} className="mr-1.5" />
                    )}
                    Play
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className={cn("max-lg:flex-1 max-lg:min-w-0", isDark && "h-8 border-border/40 text-white hover:bg-muted")}
                    disabled={busy}
                    onClick={() => void handleDownload(recording)}
                  >
                    {downloadingId === recording.id ? (
                      <Loader2 size={14} className="mr-1.5 animate-spin" />
                    ) : (
                      <Download size={14} className="mr-1.5" />
                    )}
                    Download
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className={cn(
                      "max-lg:flex-1 max-lg:min-w-0 text-destructive hover:text-destructive",
                      isDark && "h-8 border-border/40 hover:bg-muted"
                    )}
                    disabled={busy}
                    onClick={() => setPendingDelete(recording)}
                  >
                    {deletingId === recording.id ? (
                      <Loader2 size={14} className="mr-1.5 animate-spin" />
                    ) : (
                      <Trash2 size={14} className="mr-1.5" />
                    )}
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </ScrollArea>

      <Dialog open={!!playing} onOpenChange={(open) => !open && closePlayer()}>
        <DialogContent className="max-md:max-h-[90dvh] max-w-4xl gap-0 overflow-hidden border-border bg-card p-0 max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)]">
          <DialogHeader className="shrink-0 px-4 pb-2 pt-4 md:px-6 md:pt-6">
            <DialogTitle className="truncate pr-8 text-base md:text-lg">{playing?.name}</DialogTitle>
          </DialogHeader>
          <div className="bg-black px-2 pb-4 md:pb-6">
            {playLoading ? (
              <div className="flex aspect-video items-center justify-center">
                <Loader2 className="size-10 animate-spin text-white/70" />
              </div>
            ) : playUrl ? (
              <video
                key={playUrl}
                src={playUrl}
                controls
                autoPlay
                playsInline
                preload="metadata"
                className="aspect-video w-full rounded-md bg-black"
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete recording?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.name} will be removed from org storage. This frees space on your plan
              quota and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void handleDeleteConfirm()}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
