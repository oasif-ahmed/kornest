import { useState } from "react";
import { Check, Copy, Info } from "lucide-react";
import { HeaderUserActions } from "@/components/layout/Header";
import { useToast } from "@/hooks/use-toast";

function formatDuration(seconds: number) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

interface MeetingLobbyHeaderProps {
  title?: string;
  participantCount: number;
  meetingDuration?: number;
  meetingId?: string;
  isGuest?: boolean;
}

export function MeetingLobbyHeader({
  title = "Meeting",
  participantCount,
  meetingDuration = 0,
  meetingId = "",
  isGuest = false,
}: MeetingLobbyHeaderProps) {
  const { toast } = useToast();
  const [meetingIdCopied, setMeetingIdCopied] = useState(false);

  const shortMeetingId =
    meetingId.length > 12 ? `${meetingId.slice(0, 12)}…` : meetingId;

  const handleCopyMeetingId = async () => {
    if (!meetingId) return;
    try {
      await navigator.clipboard.writeText(meetingId);
      setMeetingIdCopied(true);
      toast({ title: "Meeting ID copied" });
      window.setTimeout(() => setMeetingIdCopied(false), 2000);
    } catch {
      toast({
        variant: "destructive",
        title: "Could not copy",
        description: "Clipboard access was denied.",
      });
    }
  };

  return (
    <header className="flex w-full shrink-0 flex-col gap-2 border-b border-border/40 bg-card/80 px-4 py-3 backdrop-blur-md shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-3.5">
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 md:justify-start md:gap-4">
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-lg font-bold text-foreground sm:text-xl lg:text-2xl">Kornest</span>
          <span className="rounded-sm bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground dark:text-foreground sm:text-xs">
            LIVE
          </span>
        </div>
        {meetingId && (
          <button
            type="button"
            onClick={handleCopyMeetingId}
            className="inline-flex items-center gap-2 rounded-sm border border-border p-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 md:hidden"
            title="Copy meeting ID"
          >
            <span className="max-w-[10rem] truncate">{shortMeetingId}</span>
            {meetingIdCopied ? (
              <Check className="size-3.5 shrink-0 text-primary" />
            ) : (
              <Copy className="size-3.5 shrink-0 text-muted-foreground" />
            )}
          </button>
        )}
        <div className="hidden h-6 w-px shrink-0 bg-border md:block" />
        <div className="min-w-0 hidden flex-col md:flex">
          <h1 className="truncate text-base font-semibold text-foreground lg:text-lg">
            {title}
          </h1>
          <p className="truncate text-xs font-medium text-muted-foreground">
            {participantCount} participant{participantCount !== 1 ? "s" : ""}
            {meetingDuration > 0
              ? ` • ${formatDuration(meetingDuration)} elapsed`
              : " • Waiting to join"}
          </p>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-between gap-2 sm:shrink-0 sm:justify-end">
        {/* <div className="min-w-0 flex-1 hidden lg:block">
          <h1 className="truncate text-sm font-semibold text-foreground">{title}</h1>
          <p className="truncate text-[11px] font-medium text-muted-foreground">
            {participantCount} participant{participantCount !== 1 ? "s" : ""}
            {meetingDuration > 0 ? ` • ${formatDuration(meetingDuration)}` : ""}
          </p>
        </div> */}

        <div className="hidden shrink-0 items-center gap-2 md:flex">
        {meetingId && (
          <button
            type="button"
            onClick={handleCopyMeetingId}
            className="inline-flex items-center gap-2 rounded-sm border border-border px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 lg:px-3"
            title="Copy meeting ID"
          >
            <Info className="size-3.5 text-muted-foreground lg:size-4" />
            <span className="max-w-[10rem] truncate">Meeting ID: {shortMeetingId}</span>
            {meetingIdCopied ? (
              <Check className="size-3.5 text-primary" />
            ) : (
              <Copy className="size-3.5 text-muted-foreground" />
            )}
          </button>
        )}
        {!isGuest && <HeaderUserActions />}
        </div>
      </div>
    </header>
  );
}
