import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  useNoticeComments,
  useCreateNoticeComment,
  useDeleteNoticeComment,
} from "@/hooks/useNotices";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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

interface NoticeCommentsProps {
  noticeId: string;
  commentCount?: number;
  expanded: boolean;
  onToggle: () => void;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}


export default function NoticeComments({
  noticeId,
  commentCount = 0,
  expanded,
  onToggle,
}: NoticeCommentsProps) {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
  const { data: comments = [], isLoading } = useNoticeComments(noticeId, expanded);
  const createMutation = useCreateNoticeComment();
  const deleteMutation = useDeleteNoticeComment();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    try {
      await createMutation.mutateAsync({ noticeId, content: trimmed });
      setContent("");
      toast.success("Comment posted");
    } catch (err: any) {
      toast.error(err.message || "Failed to post comment");
    }
  };

  const handleDelete = async () => {
    if (!commentToDelete) return;
    try {
      await deleteMutation.mutateAsync({ noticeId, commentId: commentToDelete });
      toast.success("Comment deleted");
      setCommentToDelete(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete comment");
    }
  };

  return (
    <div className="mt-2.5 border-t border-border/25 pt-2.5">
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-semibold transition-colors",
          expanded ? "text-primary" : "text-muted-foreground hover:text-primary"
        )}
      >
        <MessageSquare className="size-3.5" />
        {commentCount > 0 ? `${commentCount} comment${commentCount === 1 ? "" : "s"}` : "Comment"}
      </button>

      {expanded && (
        <div className="mt-3 space-y-3.5">
          {isLoading ? (
            <p className="text-xs text-muted-foreground">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/40 bg-muted/10 px-4 py-3.5 text-center text-xs font-medium text-muted-foreground">
              No comments yet. Be the first to share a reply!
            </p>
          ) : (
            <div className="space-y-2.5">
              {comments.map((comment) => {
                const canDelete =
                  user?.id === comment.authorId || user?.role === "owner" || user?.role === "admin";

                return (
                  <div
                    key={comment.id}
                    className="group flex gap-3 rounded-xl border border-border/30 bg-muted/15 p-3 transition-colors hover:bg-muted/30"
                  >
                    <Avatar className="size-8 shrink-0 ring-2 ring-border/20">
                      {comment.authorAvatarUrl ? (
                        <AvatarImage src={comment.authorAvatarUrl} alt={comment.authorName} />
                      ) : (
                        <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
                          {getInitials(comment.authorName)}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-foreground">{comment.authorName}</span>
                          <span className="shrink-0 rounded-md bg-muted/60 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            {comment.authorRole}
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            · {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setCommentToDelete(comment.id)}
                            disabled={deleteMutation.isPending}
                            className="rounded-lg p-1 text-muted-foreground opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                            title="Delete comment"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground/90">
                        {comment.content}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Integrated Comment Form Container */}
          <form
            onSubmit={handleSubmit}
            className="group rounded-xl border border-border/50 bg-card/80 transition-all focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20"
          >
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Write a comment... (Ctrl+Enter to post)"
              rows={2}
              maxLength={2000}
              className="min-h-[56px] w-full resize-none border-none bg-transparent p-3 text-xs leading-relaxed placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none"
            />

            <div className="flex items-center justify-between border-t border-border/30 bg-muted/20 px-3 py-2 rounded-b-xl">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                {user && (
                  <span className="truncate max-w-[150px]">Commenting as <strong className="font-semibold text-foreground">{`${user.firstName} ${user.lastName}`.trim() || user.email}</strong></span>
                )}
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={!content.trim() || createMutation.isPending}
                className="h-7 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/95"
              >
                <Send className="mr-1.5 size-3" />
                Post
              </Button>
            </div>
          </form>
        </div>
      )}

      <AlertDialog open={!!commentToDelete} onOpenChange={(open) => !open && setCommentToDelete(null)}>
        <AlertDialogContent className="rounded-xl sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-foreground">
              Delete Comment
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-muted-foreground">
              Are you sure you want to delete this comment? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="rounded-lg">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete comment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
