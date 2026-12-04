import { useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useNotice, useMarkNoticeRead, useAcknowledgeNotice } from "@/hooks/useNotices";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { Loader2, Pin, AlertCircle, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import NoticeComments from "./NoticeComments";
import NoticeContent from "./NoticeContent";
import NoticeAttachments from "./NoticeAttachments";
import { useState } from "react";

interface NoticeDetailDialogProps {
  noticeId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function NoticeDetailDialog({
  noticeId,
  open,
  onOpenChange,
}: NoticeDetailDialogProps) {
  const { user } = useAuth();
  const { data: notice, isLoading } = useNotice(noticeId ?? undefined);
  const markReadMutation = useMarkNoticeRead();
  const ackMutation = useAcknowledgeNotice();
  const markedRef = useRef<string | null>(null);
  const [commentsExpanded, setCommentsExpanded] = useState(true);

  useEffect(() => {
    if (!open || !noticeId || !notice || !user?.id) return;
    if (markedRef.current === noticeId) return;
    markedRef.current = noticeId;
    if (!notice.seenBy?.includes(user.id)) {
      markReadMutation.mutate(noticeId);
    }
  }, [open, noticeId, notice, user?.id, markReadMutation.mutate]);

  const hasRead = notice?.seenBy?.includes(user?.id || "") ?? false;
  const hasAcknowledged = notice?.acknowledgedBy?.includes(user?.id || "") ?? false;
  const showAcknowledge = notice?.actionRequired && !hasAcknowledged;
  const showMarkRead = !hasRead && !notice?.actionRequired;

  const initials = (notice?.authorName ?? "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[680px] overflow-y-auto rounded-xl">
        {isLoading || !notice ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <div className="flex items-start gap-3 pr-6">
                <Avatar className="size-10 shrink-0 ring-2 ring-border/25">
                  {notice.authorAvatarUrl ? (
                    <AvatarImage src={notice.authorAvatarUrl} alt={notice.authorName} />
                  ) : (
                    <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">
                      {initials}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div className="min-w-0 flex-1">
                  <DialogTitle className="text-left text-lg leading-snug">{notice.title}</DialogTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {notice.authorName}
                    <span className="mx-1.5">·</span>
                    {format(new Date(notice.publishedAt), "MMM d, yyyy HH:mm")}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {notice.isPinned && (
                      <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-xs font-bold text-amber-600">
                        <Pin className="size-3" />
                        Pinned
                      </span>
                    )}
                    {notice.priority === "urgent" && (
                      <span className="rounded-full border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-xs font-bold text-rose-600">
                        Urgent
                      </span>
                    )}
                    {notice.actionRequired && (
                      <span className="inline-flex items-center gap-0.5 rounded-full border border-violet-500/20 bg-violet-500/10 px-2 py-0.5 text-xs font-bold text-violet-600">
                        <AlertCircle className="size-3" />
                        Action required
                      </span>
                    )}
                    {notice.noticeType && notice.noticeType !== "general" && (
                      <span className="rounded-full border border-border/40 bg-muted/40 px-2 py-0.5 text-xs font-bold capitalize text-muted-foreground">
                        {notice.noticeType}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </DialogHeader>

            <NoticeContent
              content={notice.content}
              contentFormat={notice.contentFormat}
              className="text-foreground"
            />

            {notice.attachments && notice.attachments.length > 0 && (
              <NoticeAttachments attachments={notice.attachments} className="pt-1" />
            )}

            {notice.expiresAt && (
              <p className="text-xs font-medium text-amber-600">
                Expires {format(new Date(notice.expiresAt), "MMM d, yyyy")}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {showAcknowledge && (
                <Button
                  size="sm"
                  onClick={() => ackMutation.mutate(notice.id)}
                  disabled={ackMutation.isPending}
                  className="rounded-lg bg-violet-600 hover:bg-violet-700"
                >
                  Acknowledge
                </Button>
              )}
              {showMarkRead && (
                <Button
                  size="sm"
                  onClick={() => markReadMutation.mutate(notice.id)}
                  disabled={markReadMutation.isPending}
                  className="rounded-lg"
                >
                  Mark as read
                </Button>
              )}
              {notice.actionUrl && (
                <Button asChild variant="outline" size="sm" className="rounded-lg">
                  <a href={notice.actionUrl} target="_blank" rel="noopener noreferrer">
                    {notice.actionLabel || "Open link"}
                    <ExternalLink className="ml-1 size-3" />
                  </a>
                </Button>
              )}
            </div>

            {notice.status === "published" && (
              <div className={cn("border-t border-border/30 pt-4")}>
                <NoticeComments
                  noticeId={notice.id}
                  commentCount={notice.commentCount}
                  expanded={commentsExpanded}
                  onToggle={() => setCommentsExpanded((p) => !p)}
                />
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

