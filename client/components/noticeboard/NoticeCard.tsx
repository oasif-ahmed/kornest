import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { NoticeShared, NoticeChannelShared } from "@shared/api";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Pin,
  AlertCircle,
  Calendar,
  Users2,
  Eye,
  ExternalLink,
  Trash2,
  MoreHorizontal,
  Pencil,
  Archive,
  PinOff,
  ClipboardList,
  RotateCcw,
  Megaphone,
  BarChart3,
  History,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import NoticeComments from "./NoticeComments";
import NoticeEditDialog from "./NoticeEditDialog";
import NoticeAckReport from "./NoticeAckReport";
import NoticeAnalytics from "./NoticeAnalytics";
import NoticeAuditTrail from "./NoticeAuditTrail";
import NoticeContent from "./NoticeContent";
import NoticeAttachments from "./NoticeAttachments";
import {
  useMarkNoticeRead,
  useAcknowledgeNotice,
  useDeleteNotice,
  useUpdateNotice,
} from "@/hooks/useNotices";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { UI_PANEL } from "@/lib/ui-layers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

interface NoticeCardProps {
  notice: NoticeShared & {
    authorName: string;
    authorAvatarUrl?: string;
    authorRole: string;
    seenCount: number;
    hasRead: boolean;
    hasAcknowledged: boolean;
    pendingAcknowledgment: boolean;
    commentCount?: number;
  };
  channels?: NoticeChannelShared[];
}

export default function NoticeCard({ notice, channels = [] }: NoticeCardProps) {
  const navigate = useNavigate();
  const [isContentExpanded, setIsContentExpanded] = useState(false);
  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [ackOpen, setAckOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const { user } = useAuth();
  const markReadMutation = useMarkNoticeRead();
  const ackMutation = useAcknowledgeNotice();
  const deleteMutation = useDeleteNotice();
  const updateMutation = useUpdateNotice();
  const markedReadRef = useRef(false);

  const handleMarkRead = async () => {
    try {
      markedReadRef.current = true;
      await markReadMutation.mutateAsync(notice.id);
      toast.success("Notice marked as read!");
    } catch (err: any) {
      markedReadRef.current = false;
      toast.error(err.message || "Failed to mark as read");
    }
  };

  const handleAcknowledge = async () => {
    try {
      await ackMutation.mutateAsync(notice.id);
      toast.success("Notice acknowledged successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to acknowledge");
    }
  };

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(notice.id);
      toast.success("Notice deleted.");
      setDeleteDialogOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete notice");
    }
  };

  const handleArchive = async () => {
    try {
      await updateMutation.mutateAsync({ id: notice.id, status: "archived" });
      toast.success("Notice archived.");
    } catch (err: any) {
      toast.error(err.message || "Failed to archive");
    }
  };

  const handleRestore = async () => {
    try {
      await updateMutation.mutateAsync({ id: notice.id, status: "published" });
      toast.success("Notice restored.");
    } catch (err: any) {
      toast.error(err.message || "Failed to restore");
    }
  };

  const handleTogglePin = async () => {
    try {
      await updateMutation.mutateAsync({ id: notice.id, isPinned: !notice.isPinned });
      toast.success(notice.isPinned ? "Notice unpinned." : "Notice pinned.");
    } catch (err: any) {
      toast.error(err.message || "Failed to update pin");
    }
  };

  const initials = notice.authorName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();

  const isUrgent = notice.priority === "urgent";
  const hasExternalLink = !!notice.actionUrl;
  const showAcknowledgeBtn = notice.actionRequired && !notice.hasAcknowledged;
  const showMarkReadBtn = !notice.hasRead && !notice.actionRequired;
  const userCanManage = user?.role === "owner" || user?.role === "admin" || notice.authorId === user?.id;
  const hasActions = showAcknowledgeBtn || showMarkReadBtn || hasExternalLink;
  const isArchived = notice.status === "archived";
  const isScheduled = notice.status === "scheduled" || notice.status === "draft";

  /** Expanding full content counts as a read/view (also for action-required notices). */
  const ensureMarkedRead = (opts?: { silent?: boolean }) => {
    if (!user?.id || notice.hasRead || markedReadRef.current) return;
    if (notice.authorId === user.id) return;
    if (isScheduled || isArchived) return;
    markedReadRef.current = true;
    markReadMutation.mutate(notice.id, {
      onError: () => {
        markedReadRef.current = false;
        if (!opts?.silent) toast.error("Failed to mark as read");
      },
      onSuccess: () => {
        if (!opts?.silent) toast.success("Notice marked as read!");
      },
    });
  };

  useEffect(() => {
    if (isContentExpanded) {
      ensureMarkedRead({ silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isContentExpanded]);

  const formatDate = (value: string, pattern: string, fallback: string) => {
    try {
      return format(new Date(value), pattern);
    } catch {
      return fallback;
    }
  };

  return (
    <>
      <article
        className={cn(
          UI_PANEL,
          "group transition-all duration-200 hover:border-primary/25 hover:shadow-[0_6px_24px_rgba(15,23,42,0.07)]",
          isUrgent ? "border-rose-500/25" : "border-border/40"
        )}
      >
        <div
          className={cn(
            "absolute inset-y-0 left-0 w-1",
            isUrgent
              ? "bg-gradient-to-b from-rose-500 to-rose-400/40"
              : "bg-gradient-to-b from-primary/70 to-violet-500/30"
          )}
        />

        <div className="relative py-3.5 pl-4 pr-3.5 sm:py-4 sm:pl-5 sm:pr-4">
          <div className="flex gap-3">
            <Avatar className="size-9 shrink-0 ring-2 ring-border/25">
              {notice.authorAvatarUrl ? (
                <AvatarImage src={notice.authorAvatarUrl} alt={notice.authorName} />
              ) : (
                <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">
                  {initials}
                </AvatarFallback>
              )}
            </Avatar>

            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {/* Header row: Title, badges, author & quick actions */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/noticeboard/${notice.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          navigate(`/noticeboard/${notice.id}`);
                        }
                      }}
                      className="truncate text-base font-bold text-foreground transition-colors hover:text-primary"
                    >
                      {notice.title}
                    </h3>

                    {notice.isPinned && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-600">
                        <Pin className="size-3" />
                        Pinned
                      </span>
                    )}

                    {isUrgent && (
                      <span className="rounded-full border border-rose-500/20 bg-rose-500/10 px-2.5 py-0.5 text-xs font-bold text-rose-600">
                        Urgent
                      </span>
                    )}

                    {notice.status === "scheduled" && (
                      <span className="rounded-full border border-sky-500/20 bg-sky-500/10 px-2.5 py-0.5 text-xs font-bold text-sky-600">
                        Scheduled
                      </span>
                    )}

                    {notice.status === "draft" && (
                      <span className="rounded-full border border-border/40 bg-muted/40 px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
                        Draft
                      </span>
                    )}

                    {notice.actionRequired && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/20 bg-violet-500/10 px-2.5 py-0.5 text-xs font-bold text-violet-600">
                        <AlertCircle className="size-3" />
                        Action
                      </span>
                    )}

                    {notice.hasAcknowledged && (
                      <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-600">
                        Acknowledged
                      </span>
                    )}

                    {notice.hasRead && !notice.actionRequired && (
                      <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                        Read
                      </span>
                    )}

                    {notice.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-border/40 bg-muted/40 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                    {notice.tags.length > 3 && (
                      <span className="text-xs font-semibold text-muted-foreground">
                        +{notice.tags.length - 3}
                      </span>
                    )}
                  </div>

                  {/* Author & Meta bar */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{notice.authorName}</span>
                    <span className="rounded-md bg-muted/50 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {notice.authorRole}
                    </span>
                    <span className="text-border">·</span>
                    <span className="inline-flex items-center gap-1 font-medium" title="Notice published date">
                      <Calendar className="size-3 text-primary" />
                      {formatDate(notice.publishedAt, "MMM d, yyyy HH:mm", "Unknown")}
                    </span>
                    <span className="text-border">·</span>
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Users2 className="size-3" />
                      {notice.audience === "all_staff" ? "All staff" : "Scoped"}
                    </span>
                    <span className="text-border">·</span>
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Eye className="size-3" />
                      {notice.seenCount} seen
                    </span>
                  </div>
                </div>

                {/* Right Action buttons & dropdown menu */}
                <div className="flex items-center gap-2">
                  {hasActions && !isScheduled && !isArchived && (
                    <div className="flex items-center gap-2">
                      {showAcknowledgeBtn && (
                        <Button
                          onClick={handleAcknowledge}
                          disabled={ackMutation.isPending}
                          size="sm"
                          className="h-8 rounded-lg border-none bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-700"
                        >
                          Acknowledge
                        </Button>
                      )}

                      {showMarkReadBtn && (
                        <Button
                          onClick={handleMarkRead}
                          disabled={markReadMutation.isPending}
                          size="sm"
                          className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/95"
                        >
                          Mark as read
                        </Button>
                      )}

                      {hasExternalLink && (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg px-3 text-xs font-semibold"
                        >
                          <a href={notice.actionUrl} target="_blank" rel="noopener noreferrer">
                            {notice.actionLabel}
                            <ExternalLink className="ml-1 size-3" />
                          </a>
                        </Button>
                      )}
                    </div>
                  )}

                  {userCanManage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0 rounded-lg text-muted-foreground hover:text-foreground"
                        >
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-lg">
                        {(notice.status === "draft" || notice.status === "scheduled") && (
                          <DropdownMenuItem
                            onClick={async () => {
                              try {
                                await updateMutation.mutateAsync({
                                  id: notice.id,
                                  status: "published",
                                  publishedAt: new Date().toISOString(),
                                });
                                toast.success("Notice published.");
                              } catch (err: any) {
                                toast.error(err.message || "Failed to publish");
                              }
                            }}
                            className="cursor-pointer gap-2"
                          >
                            <Megaphone className="size-3.5" />
                            Publish now
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => setEditOpen(true)}
                          className="cursor-pointer gap-2"
                        >
                          <Pencil className="size-3.5" />
                          Edit notice
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={handleTogglePin} className="cursor-pointer gap-2">
                          {notice.isPinned ? (
                            <>
                              <PinOff className="size-3.5" />
                              Unpin
                            </>
                          ) : (
                            <>
                              <Pin className="size-3.5" />
                              Pin
                            </>
                          )}
                        </DropdownMenuItem>
                        {isArchived ? (
                          <DropdownMenuItem onClick={handleRestore} className="cursor-pointer gap-2">
                            <RotateCcw className="size-3.5" />
                            Restore
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem onClick={handleArchive} className="cursor-pointer gap-2">
                            <Archive className="size-3.5" />
                            Archive
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => setAnalyticsOpen(true)}
                          className="cursor-pointer gap-2"
                        >
                          <BarChart3 className="size-3.5" />
                          View analytics
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setAckOpen(true)}
                          className="cursor-pointer gap-2"
                        >
                          <ClipboardList className="size-3.5" />
                          View acknowledgements
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setAuditOpen(true)}
                          className="cursor-pointer gap-2"
                        >
                          <History className="size-3.5" />
                          View history
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => setDeleteDialogOpen(true)}
                          className="cursor-pointer gap-2 text-destructive focus:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                          Delete notice
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>

              {/* Body Content */}
              <div className="mt-1">
                <div className={cn("transition-all duration-200", !isContentExpanded && "line-clamp-3")}>
                  <NoticeContent
                    content={notice.content}
                    contentFormat={notice.contentFormat}
                  />
                </div>
                {(notice.content.length > 120 || notice.contentFormat === "html") && (
                  <button
                    type="button"
                    onClick={() => setIsContentExpanded((prev) => !prev)}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 transition-colors"
                  >
                    {isContentExpanded ? (
                      <>
                        Show less <ChevronUp className="size-3.5" />
                      </>
                    ) : (
                      <>
                        Read full notice <ChevronDown className="size-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>

              {notice.attachments && notice.attachments.length > 0 && (
                <NoticeAttachments attachments={notice.attachments} compact className="mt-2" />
              )}

              {notice.expiresAt && (
                <p className="mt-1 text-xs font-medium text-amber-600">
                  Expires {formatDate(notice.expiresAt, "MMM d, yyyy", "")}
                </p>
              )}

              {!isScheduled && (
                <NoticeComments
                  noticeId={notice.id}
                  commentCount={notice.commentCount}
                  expanded={commentsExpanded}
                  onToggle={() => setCommentsExpanded((prev) => !prev)}
                />
              )}
            </div>
          </div>
        </div>
      </article>

      {editOpen && (
        <NoticeEditDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          notice={notice}
          channels={channels}
        />
      )}
      {ackOpen && (
        <NoticeAckReport
          open={ackOpen}
          onOpenChange={setAckOpen}
          noticeId={notice.id}
          noticeTitle={notice.title}
        />
      )}
      {analyticsOpen && (
        <NoticeAnalytics
          open={analyticsOpen}
          onOpenChange={setAnalyticsOpen}
          noticeId={notice.id}
          noticeTitle={notice.title}
          actionRequired={notice.actionRequired}
        />
      )}
      {auditOpen && (
        <NoticeAuditTrail
          open={auditOpen}
          onOpenChange={setAuditOpen}
          noticeId={notice.id}
          noticeTitle={notice.title}
        />
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-foreground">
              Delete Notice
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
              Are you sure you want to delete <strong className="text-foreground">"{notice.title}"</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete notice
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
