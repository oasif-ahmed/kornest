import { format } from "date-fns";
import { Loader2, History } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useNoticeAudit } from "@/hooks/useNotices";
import { cn } from "@/lib/utils";

interface NoticeAuditTrailProps {
  noticeId: string;
  noticeTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ACTION_LABELS: Record<string, string> = {
  created: "Created",
  updated: "Updated",
  published: "Published",
  scheduled: "Scheduled",
  archived: "Archived",
  restored: "Restored",
  deleted: "Deleted",
  pinned: "Pinned",
  unpinned: "Unpinned",
  acknowledged: "Acknowledged",
  read: "Marked as read",
};

export default function NoticeAuditTrail({
  noticeId,
  noticeTitle,
  open,
  onOpenChange,
}: NoticeAuditTrailProps) {
  const { data: entries = [], isLoading, isError } = useNoticeAudit(noticeId, open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="size-4 text-primary" />
            Notice history
          </DialogTitle>
          <p className="text-sm text-muted-foreground">{noticeTitle}</p>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : isError ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Unable to load audit history.
          </p>
        ) : entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No history recorded yet.</p>
        ) : (
          <ol className="relative space-y-0 border-l border-border/40 pl-4">
            {entries.map((entry) => (
              <li key={entry.id} className="relative pb-4 last:pb-0">
                <span className="absolute -left-[5px] top-1.5 size-2 rounded-full bg-primary/70 ring-2 ring-background" />
                <div className="ml-2">
                  <p className="text-sm font-bold text-foreground">
                    {ACTION_LABELS[entry.action] || entry.action}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {entry.actorName || "Unknown user"}
                    <span className="mx-1.5 text-border">·</span>
                    {format(new Date(entry.createdAt), "MMM d, yyyy HH:mm")}
                  </p>
                  {entry.meta && Object.keys(entry.meta).length > 0 && (
                    <pre
                      className={cn(
                        "mt-1 max-h-24 overflow-auto rounded-md bg-muted/40 p-2 text-xs text-muted-foreground"
                      )}
                    >
                      {JSON.stringify(entry.meta, null, 2)}
                    </pre>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  );
}
