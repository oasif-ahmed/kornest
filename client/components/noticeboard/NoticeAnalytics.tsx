import { useMemo, useState } from "react";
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
import { cn } from "@/lib/utils";
import type { NoticeReceiptRow } from "@shared/api";

type ReceiptFilter = "all" | "acknowledged" | "pending" | "not_opened";

interface NoticeAnalyticsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  noticeId: string;
  noticeTitle: string;
  actionRequired?: boolean;
}

function filterReceipts(receipts: NoticeReceiptRow[], filter: ReceiptFilter): NoticeReceiptRow[] {
  if (filter === "all") return receipts;
  if (filter === "acknowledged") return receipts.filter((r) => r.hasAcknowledged);
  if (filter === "not_opened") return receipts.filter((r) => !r.hasRead);
  return receipts.filter((r) => r.hasRead && !r.hasAcknowledged);
}

export default function NoticeAnalytics({
  open,
  onOpenChange,
  noticeId,
  noticeTitle,
  actionRequired = false,
}: NoticeAnalyticsProps) {
  const { data, isLoading } = useNoticeReceipts(noticeId, open);
  const [filter, setFilter] = useState<ReceiptFilter>("all");

  const receipts = data?.receipts ?? [];
  const audienceCount = data?.audienceCount ?? 0;
  const seenCount = data?.seenCount ?? 0;
  const acknowledgedCount = data?.acknowledgedCount ?? 0;
  const readPct = audienceCount > 0 ? Math.round((seenCount / audienceCount) * 100) : 0;
  const ackPct = audienceCount > 0 ? Math.round((acknowledgedCount / audienceCount) * 100) : 0;

  const counts = useMemo(
    () => ({
      all: receipts.length,
      acknowledged: receipts.filter((r) => r.hasAcknowledged).length,
      pending: receipts.filter((r) => r.hasRead && !r.hasAcknowledged).length,
      not_opened: receipts.filter((r) => !r.hasRead).length,
    }),
    [receipts]
  );

  const filtered = filterReceipts(receipts, filter);

  const chips: { id: ReceiptFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "acknowledged", label: "Acknowledged" },
    { id: "pending", label: actionRequired ? "Awaiting ack" : "Read, no ack" },
    { id: "not_opened", label: "Not opened" },
  ];

  const handleExport = async () => {
    try {
      await exportNoticeReceiptsCsv(noticeId);
      toast.success("CSV downloaded.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl rounded-xl">
        <DialogHeader>
          <DialogTitle className="pr-8">Analytics — {noticeTitle}</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-border/40 bg-muted/20 p-3 text-center">
                <p className="text-2xl font-extrabold tabular-nums text-foreground">{audienceCount}</p>
                <p className="text-xs font-semibold uppercase text-muted-foreground">Audience</p>
              </div>
              <div className="rounded-lg border border-primary/20 bg-primary/10 p-3 text-center">
                <p className="text-2xl font-extrabold tabular-nums text-primary">{readPct}%</p>
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Read ({seenCount})
                </p>
              </div>
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-center">
                <p className="text-2xl font-extrabold tabular-nums text-emerald-600">{ackPct}%</p>
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Ack ({acknowledgedCount})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {chips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm font-semibold transition-colors",
                    filter === chip.id
                      ? "border-primary/30 bg-primary/10 text-primary"
                      : "border-border/40 bg-muted/30 text-muted-foreground hover:bg-muted/50"
                  )}
                >
                  {chip.label}
                  <span className="ml-1.5 tabular-nums">({counts[chip.id]})</span>
                </button>
              ))}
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
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                        No recipients in this filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((row) => (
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
                    ))
                  )}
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
