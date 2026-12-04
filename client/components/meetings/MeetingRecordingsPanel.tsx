import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SavedMeetingRecording } from "@/hooks/useRecording";
import { MeetingRecordingsList } from "@/components/meetings/MeetingRecordingsList";
import { cn } from "@/lib/utils";
import { Cloud, CloudUpload, Download, Film, Loader2, X, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MeetingRecordingsPanelProps {
  recordings: SavedMeetingRecording[];
  onClose: () => void;
  onSaveLocal: (recordingId: string) => void;
  onSaveServer: (recordingId: string) => void;
  savingId: string | null;
  uploadProgress?: { recordingId: string; percent: number } | null;
  uploadError?: { recordingId: string; message: string } | null;
  canSaveToServer?: boolean;
  meetingId?: string;
  showSavedLibrary?: boolean;
  libraryRefreshKey?: number;
}

export function MeetingRecordingsPanel({
  recordings,
  onClose,
  onSaveLocal,
  onSaveServer,
  savingId,
  uploadProgress = null,
  uploadError = null,
  canSaveToServer = true,
  meetingId,
  showSavedLibrary = false,
  libraryRefreshKey = 0,
}: MeetingRecordingsPanelProps) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between border-b border-border p-3 md:p-4">
        <div className="flex min-w-0 items-center gap-2">
          <Film size={18} className="shrink-0 text-primary" />
          <h2 className="truncate text-sm font-semibold text-foreground md:text-base">
            Recordings ({recordings.length})
          </h2>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground h-8 w-8 p-0"
        >
          <X size={16} />
        </Button>
      </div>

      <ScrollArea className="flex-1 p-3 md:p-4">
        {recordings.length === 0 ? (
          <div className="text-center py-10 px-2 space-y-2">
            <Film className="mx-auto h-10 w-10 text-muted-foreground/60" />
            <p className="text-sm text-muted-foreground">
              Recordings are saved to your org storage (Hetzner) when you stop. Download a copy here
              anytime.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {recordings.map((recording) => {
              const isSaving = savingId === recording.id;
              const isUploading = isSaving && uploadProgress?.recordingId === recording.id;
              const uploadPercent = isUploading ? uploadProgress.percent : 0;
              const failedUpload =
                !isUploading &&
                uploadError?.recordingId === recording.id &&
                !recording.serverFile;
              return (
                <div
                  key={recording.id}
                  className={cn(
                    "rounded-lg border bg-muted/40 p-3 space-y-3",
                    isUploading ? "border-primary/60 ring-1 ring-primary/30" : "border-border/60",
                    failedUpload && "border-destructive/50 ring-1 ring-destructive/20"
                  )}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground truncate flex-1">
                        {recording.fileName}
                      </p>
                      {isUploading && (
                        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-primary font-medium">
                          <Loader2 size={12} className="animate-spin" />
                          Uploading
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDuration(recording.durationSeconds)} · {formatBytes(recording.blob.size)}
                    </p>
                    {isUploading && (
                      <div className="space-y-1 pt-1">
                        <Progress value={uploadPercent} className="h-2" />
                        <p className="text-[11px] text-muted-foreground">
                          {uploadPercent}% · Saving to org storage (Hetzner)…
                        </p>
                      </div>
                    )}
                    {failedUpload && (
                      <div className="flex gap-2 rounded-md bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive">
                        <AlertCircle size={14} className="shrink-0 mt-0.5" />
                        <span>{uploadError.message}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {recording.savedLocallyAt && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                          <Download size={12} />
                          Saved on device
                        </span>
                      )}
                      {recording.serverFile && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-sky-400">
                          <Cloud size={12} />
                          In org storage
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => onSaveLocal(recording.id)}
                      disabled={isSaving}
                    >
                      <Download size={14} className="mr-2" />
                      Save to this device
                    </Button>
                    {canSaveToServer ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className={cn(
                          "w-full justify-start border-border text-foreground hover:bg-muted",
                          recording.serverFile && "opacity-80"
                        )}
                        onClick={() => onSaveServer(recording.id)}
                        disabled={isSaving || !!recording.serverFile}
                      >
                        {isSaving ? (
                          <Loader2 size={14} className="mr-2 animate-spin" />
                        ) : (
                          <CloudUpload size={14} className="mr-2" />
                        )}
                        {recording.serverFile
                          ? "Saved to org storage"
                          : isUploading
                            ? `Uploading… ${uploadPercent}%`
                            : failedUpload
                              ? "Retry org storage upload"
                              : "Save to org storage (Hetzner)"}
                      </Button>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Sign in with your workspace account to save to org storage.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {showSavedLibrary && meetingId && (
        <div className="border-t border-border flex flex-col min-h-0 max-h-[45%]">
          <div className="px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Saved for this meeting
            </p>
          </div>
          <div className="flex-1 overflow-hidden px-2 pb-3">
            <MeetingRecordingsList
              meetingId={meetingId}
              tone="light"
              className="max-h-56"
              refreshKey={libraryRefreshKey}
              emptyTitle="No saved recordings"
              emptyDescription="Stop a recording to upload it here."
            />
          </div>
        </div>
      )}
    </div>
  );
}
