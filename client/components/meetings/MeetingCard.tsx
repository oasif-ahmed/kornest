import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Video, Clock, Users, Trash2, Edit2, Calendar, MoreHorizontal, ExternalLink, Link, Check, Globe, Shield, Mail, RefreshCw } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { UI_PANEL } from "@/lib/ui-layers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isMeetingJoinable } from "@/lib/meetingSession";
import {
  recurrenceLabel,
  getNextOccurrence,
  type MeetingRecurrence,
} from "@/lib/meetingRecurrence";

export interface Meeting {
  id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  participants: { id: string; name: string; avatar: string; status?: "pending" | "accepted" | "rejected" }[];
  status: "scheduled" | "ongoing" | "ended";
  organizer: string | { firstName: string; lastName: string };
  isPublic?: boolean;
  accessType?: "internal" | "public" | "invite-only";
  isRecurring?: boolean;
  recurrence?: MeetingRecurrence | null;
}

interface MeetingCardProps {
  meeting: Meeting;
  onEdit?: (meeting: Meeting) => void;
  onDelete?: (meetingId: string) => void;
  onJoin?: (meetingId: string) => void;
  onResendInvites?: (meetingId: string) => void;
  viewMode?: "grid" | "list";
}

const CARD_SHELL = cn(
  UI_PANEL,
  "group transition-all duration-300 hover:border-primary/25 hover:shadow-[0_8px_32px_rgba(15,23,42,0.08)]"
);

function AccessBadge({ meeting }: { meeting: Meeting }) {
  const accessType =
    (meeting as Meeting & { accessType?: string }).accessType ||
    (meeting.isPublic ? "public" : "internal");

  if (accessType === "public") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-500/20 bg-blue-500/10 px-2.5 py-0.5 text-sm font-semibold text-blue-600 dark:text-blue-400">
        <Globe size={12} />
        Public
      </span>
    );
  }

  if (accessType === "invite-only") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-sm font-semibold text-amber-600 dark:text-amber-400">
        <Shield size={12} />
        Invite Only
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border/40 bg-muted/40 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
      <Users size={12} />
      Team Room
    </span>
  );
}

export function MeetingCard({
  meeting,
  onEdit,
  onDelete,
  onJoin,
  onResendInvites,
  viewMode = "grid",
}: MeetingCardProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isCopied, setIsCopied] = useState(false);
  const canJoin = isMeetingJoinable(meeting);
  const displayStatus: Meeting["status"] = !canJoin
    ? "ended"
    : meeting.status === "ongoing"
      ? "ongoing"
      : "scheduled";
  const nextOcc = meeting.isRecurring ? getNextOccurrence(meeting) : null;
  const displayStart = nextOcc?.start.toISOString() ?? meeting.startTime;
  const displayEnd = nextOcc?.end.toISOString() ?? meeting.endTime;
  const recurLabel = meeting.isRecurring
    ? recurrenceLabel(meeting.recurrence?.frequency)
    : null;

  const statusConfig = {
    scheduled: {
      class: "border-primary/20 bg-primary/10 text-primary",
      dotColor: "bg-primary",
      label: "Scheduled",
    },
    ongoing: {
      class: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      dotColor: "bg-emerald-500 animate-pulse",
      label: "Live",
    },
    ended: {
      class: "border-border/40 bg-muted/50 text-muted-foreground",
      dotColor: "bg-muted-foreground/50",
      label: "Ended",
    },
  };

  const handleJoin = () => {
    if (onJoin) {
      onJoin(meeting.id);
    } else {
      navigate(`/meetings/${meeting.id}`);
    }
  };

  const handleCopyLink = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const meetingLink = `${window.location.origin}/meetings/${meeting.id}`;
    await navigator.clipboard.writeText(meetingLink);
    setIsCopied(true);
    toast({
      title: "Link Copied!",
      description: "Meeting link has been copied to clipboard.",
    });
    setTimeout(() => setIsCopied(false), 2000);
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  if (viewMode === "list") {
    return (
      <motion.div whileHover={{ x: 3 }} transition={{ duration: 0.2 }}>
        <div className={cn(CARD_SHELL, "p-4 md:p-5")}>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/30 via-violet-500/15 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

          <div className="relative flex flex-col gap-4 max-lg:gap-3 sm:flex-row sm:items-center lg:gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
              <div
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  statusConfig[displayStatus].dotColor
                )}
              />

              <div className="flex min-w-[4.5rem] shrink-0 flex-col rounded-lg border border-border/40 bg-muted/30 px-3 py-2 text-center">
                <span className="text-sm font-bold tabular-nums text-foreground">
                  {formatTime(displayStart)}
                </span>
                <span className="text-sm font-medium text-muted-foreground">
                  {meeting.isRecurring ? recurLabel : formatDate(displayStart)}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-sm font-bold text-foreground md:text-base">
                    {meeting.title}
                  </h3>
                  {recurLabel && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-violet-500/20 bg-violet-500/10 px-2.5 py-0.5 text-sm font-semibold text-violet-600 dark:text-violet-400">
                      <RefreshCw size={12} />
                      {recurLabel}
                    </span>
                  )}
                  <AccessBadge meeting={meeting} />
                </div>
                {meeting.description && (
                  <p className="truncate text-sm text-muted-foreground">{meeting.description}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 sm:justify-end lg:justify-end">
              <div className="flex -space-x-2">
                {meeting.participants.slice(0, 3).map((participant) => (
                  <div
                    key={participant.id}
                    className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground ring-2 ring-card"
                    title={participant.name}
                  >
                    {participant.avatar}
                  </div>
                ))}
                {meeting.participants.length > 3 && (
                  <div className="flex size-8 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground ring-2 ring-card">
                    +{meeting.participants.length - 3}
                  </div>
                )}
              </div>

              <Button
                onClick={handleJoin}
                size="sm"
                disabled={!canJoin}
                className={cn(
                  "h-9 shrink-0 rounded-lg px-4 text-sm font-semibold shadow-md",
                  displayStatus === "ongoing"
                    ? "bg-emerald-500 text-white shadow-emerald-500/20 hover:bg-emerald-600"
                    : "bg-primary text-primary-foreground shadow-primary/20 hover:bg-primary/95"
                )}
              >
                {!canJoin ? "Ended" : displayStatus === "ongoing" ? "Join" : "View"}
                <ExternalLink size={14} className="ml-1.5" />
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div whileHover={{ y: -3 }} transition={{ duration: 0.2 }}>
      <div className={cn(CARD_SHELL, "flex h-full flex-col p-4 max-md:p-4 md:p-5 lg:p-6")}>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/40 via-violet-500/20 to-transparent" />
        <div className="pointer-events-none absolute -right-8 -top-8 size-24 rounded-lg bg-primary/[0.04] blur-2xl transition-opacity group-hover:opacity-100" />

        <div className="relative flex flex-1 flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-base font-extrabold tracking-tight text-foreground transition-colors group-hover:text-primary md:text-lg">
                {meeting.title}
              </h3>
              {meeting.description && (
                <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
                  {meeting.description}
                </p>
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                >
                  <MoreHorizontal size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-lg border-border/60">
                {onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(meeting)}>
                    <Edit2 size={14} className="mr-2" />
                    Edit
                  </DropdownMenuItem>
                )}
                {onResendInvites && (
                  <DropdownMenuItem onClick={() => onResendInvites(meeting.id)}>
                    <Mail size={14} className="mr-2" />
                    Resend Invites
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <DropdownMenuItem
                    onClick={() => onDelete(meeting.id)}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 size={14} className="mr-2" />
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className={cn("gap-1.5 rounded-lg px-2.5 py-0.5 text-sm font-semibold capitalize", statusConfig[displayStatus].class)}
            >
              <span className={cn("size-1.5 rounded-full", statusConfig[displayStatus].dotColor)} />
              {statusConfig[displayStatus].label}
            </Badge>
            {recurLabel && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-violet-500/20 bg-violet-500/10 px-2.5 py-0.5 text-sm font-semibold text-violet-600 dark:text-violet-400">
                <RefreshCw size={12} />
                {recurLabel}
              </span>
            )}
            <AccessBadge meeting={meeting} />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border/30 bg-muted/20 p-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Calendar size={15} className="shrink-0 text-primary" />
              <span className="truncate font-medium">
                {meeting.isRecurring ? recurLabel : formatDate(displayStart)}
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock size={15} className="shrink-0 text-primary" />
              <span className="truncate font-medium tabular-nums">
                {formatTime(displayStart)} – {formatTime(displayEnd)}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Users size={15} className="text-violet-600" />
              <span>{meeting.participants.length} participants</span>
            </div>
            <div className="flex items-center">
              {meeting.participants.slice(0, 5).map((participant, i) => (
                <div
                  key={participant.id}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground ring-2 ring-card",
                    i > 0 && "-ml-2"
                  )}
                  title={participant.name}
                >
                  {participant.avatar}
                </div>
              ))}
              {meeting.participants.length > 5 && (
                <div className="-ml-2 flex size-8 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground ring-2 ring-card">
                  +{meeting.participants.length - 5}
                </div>
              )}
            </div>
          </div>

          <div className="mt-auto flex gap-2 pt-1">
            <Button
              onClick={handleJoin}
              className={cn(
                "h-10 flex-1 rounded-lg text-sm font-semibold shadow-lg",
                displayStatus === "ongoing"
                  ? "bg-emerald-500 text-white shadow-emerald-500/20 hover:bg-emerald-600"
                  : "bg-primary text-primary-foreground shadow-primary/20 hover:bg-primary/95"
              )}
              disabled={!canJoin}
            >
              <Video size={16} className="mr-2" />
              {!canJoin
                ? "Ended"
                : displayStatus === "ongoing"
                  ? "Join Meeting"
                  : "View Details"}
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={handleCopyLink}
              className="size-10 shrink-0 rounded-lg border-border/60 hover:bg-muted/40"
              title="Copy meeting link"
            >
              {isCopied ? (
                <Check size={16} className="text-emerald-500" />
              ) : (
                <Link size={16} />
              )}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
