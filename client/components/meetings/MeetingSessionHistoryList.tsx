import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Clock, History, Users, Video, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatSessionDuration,
  formatSessionTimeRange,
  MeetingSessionRecord,
  parseSessionDateDay,
  parseSessionDateMonth,
} from "@/lib/meetingSession";
import { cn } from "@/lib/utils";
import { UI_PANEL, UI_PANEL_PADDING } from "@/lib/ui-layers";

interface MeetingSessionHistoryListProps {
  sessions: MeetingSessionRecord[];
  isLoading: boolean;
  emptyTitle: string;
  emptyDescription: string;
  engineLabel?: string;
  meetingLinkPrefix?: string;
}

export function MeetingSessionHistoryList({
  sessions,
  isLoading,
  emptyTitle,
  emptyDescription,
  engineLabel,
  meetingLinkPrefix,
}: MeetingSessionHistoryListProps) {
  if (isLoading) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center rounded-lg border border-dashed border-border/40 bg-muted/20">
        <div className="flex flex-col items-center gap-4">
          <div className="size-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
          <p className="text-sm font-medium text-muted-foreground">Loading session history...</p>
        </div>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="relative flex min-h-[16rem] flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-border/50 bg-muted/10 py-12 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,hsl(var(--primary)/0.06),transparent_60%)]" />
        <div className="relative mb-4 flex size-16 items-center justify-center rounded-lg border border-border/40 bg-card/80">
          <History size={28} className="text-muted-foreground" />
        </div>
        <p className="relative text-sm font-bold text-foreground">{emptyTitle}</p>
        <p className="relative mt-1.5 max-w-sm text-sm text-muted-foreground">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sessions.map((session, index) => {
        const badge =
          engineLabel ??
          (session.videoEngine === "sfu" ? "CUSTOM" : session.videoEngine.toUpperCase());

        return (
          <motion.div
            key={session.id}
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03 }}
            className={cn(
              UI_PANEL,
              UI_PANEL_PADDING,
              "group transition-all hover:border-primary/25 hover:shadow-[0_8px_32px_rgba(15,23,42,0.08)]"
            )}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-primary/30 via-violet-500/15 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

            <div className="relative flex flex-col gap-4 max-lg:gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-5">
              <div className="flex min-w-0 flex-1 items-start gap-3 md:items-center md:gap-4">
                <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm md:size-14">
                  <span className="text-xl font-extrabold leading-none tabular-nums">
                    {parseSessionDateDay(session.startedAt)}
                  </span>
                  <span className="mt-0.5 text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    {parseSessionDateMonth(session.startedAt)}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-extrabold tracking-tight text-foreground md:text-lg">
                      {session.meetingTitle}
                    </h3>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-sm font-bold uppercase tracking-wider",
                        session.videoEngine === "sfu"
                          ? "border-violet-500/20 bg-violet-500/10 text-violet-600 dark:text-violet-400"
                          : "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      )}
                    >
                      {badge}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Clock size={14} className="text-primary" />
                      <span className="font-medium">
                        {formatSessionTimeRange(session.startedAt, session.endedAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-semibold text-primary">
                      <Video size={14} />
                      <span>{formatSessionDuration(session.durationSeconds)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users size={14} className="text-violet-600" />
                      <span>
                        {session.participantCount} participant
                        {session.participantCount !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {meetingLinkPrefix && session.meetingId && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-10 w-full shrink-0 rounded-lg border-border/60 px-4 text-sm font-semibold hover:bg-muted/40 md:w-auto lg:w-auto"
                >
                  <Link to={`${meetingLinkPrefix}/${session.meetingId}`}>
                    View meeting
                    <ArrowRight size={14} className="ml-1.5" />
                  </Link>
                </Button>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
