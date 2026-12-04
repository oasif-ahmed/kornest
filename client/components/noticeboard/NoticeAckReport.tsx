import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useNoticeReceipts, exportNoticeReceiptsCsv } from "@/hooks/useNotices";
import { Loader2, Download } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface NoticeAckReportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  noticeId: string;
  noticeTitle: string;
}

export default function NoticeAckReport({
  open,
  onOpenChange,
  noticeId,
  noticeTitle,
}: NoticeAckReportProps) {
  const { data, isLoading } = useNoticeReceipts(noticeId, open);

  const handleExport = async () => {
    try {
      await exportNoticeReceiptsCsv(noticeId);
      toast.success("CSV downloaded.");
    } catch (err: any) {
      toast.error(err.message || "Export failed");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl rounded-xl">
        <DialogHeader>
          <DialogTitle className="pr-8">Acknowledgements — {noticeTitle}</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 text-sm">
              <span className="rounded-full border border-border/40 bg-muted/30 px-3 py-1 font-semibold">
                Audience {data?.audienceCount ?? 0}
              </span>
              <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 font-semibold text-primary">
                Read {data?.seenCount ?? 0}
              </span>
              <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-600">
                Acknowledged {data?.acknowledgedCount ?? 0}
              </span>
            </div>

            <div className="max-h-80 overflow-auto rounded-lg border border-border/40">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-muted/80 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Read</th>
                    <th className="px-3 py-2">Ack</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.receipts ?? []).map((row) => (
                    <tr key={row.userId} className="border-t border-border/30">
                      <td className="px-3 py-2 font-medium">{row.name}</td>
                      <td className="px-3 py-2 text-muted-foreground">{row.email}</td>
                      <td className="px-3 py-2 capitalize">{row.status}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {row.readAt ? format(new Date(row.readAt), "MMM d, HH:mm") : "—"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {row.ackAt ? format(new Date(row.ackAt), "MMM d, HH:mm") : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={handleExport}>
            <Download className="mr-1.5 size-4" />
            Export CSV
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
