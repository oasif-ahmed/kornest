import { useEffect, useState } from "react";
import {
  FileText,
  ImageIcon,
  Download,
  X,
  FileSpreadsheet,
  FileCode,
  Archive,
  File,
  Loader2,
  ExternalLink,
  Eye,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NoticeAttachmentShared } from "@shared/api";
import { downloadFile, viewFile } from "@/lib/download";
import { toast } from "sonner";

interface NoticeAttachmentsProps {
  attachments?: NoticeAttachmentShared[];
  className?: string;
  compact?: boolean;
  onRemove?: (index: number) => void;
}

function getFileIcon(filename: string, mimeType?: string) {
  const name = filename.toLowerCase();
  const mime = (mimeType || "").toLowerCase();

  if (mime.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(name)) {
    return ImageIcon;
  }
  if (mime.includes("spreadsheet") || mime.includes("excel") || /\.(xlsx?|csv)$/i.test(name)) {
    return FileSpreadsheet;
  }
  if (mime.includes("zip") || mime.includes("compressed") || /\.(zip|rar|7z|tar|gz)$/i.test(name)) {
    return Archive;
  }
  if (
    mime.includes("json") ||
    mime.includes("javascript") ||
    mime.includes("html") ||
    /\.(json|js|ts|html|css)$/i.test(name)
  ) {
    return FileCode;
  }
  if (
    mime.includes("pdf") ||
    mime.includes("word") ||
    mime.includes("text") ||
    /\.(pdf|docx?|txt|md|rtf)$/i.test(name)
  ) {
    return FileText;
  }
  return File;
}

function isImageAttachment(att: NoticeAttachmentShared) {
  const mime = (att.mimeType || "").toLowerCase();
  if (mime.startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(att.filename || "");
}

export default function NoticeAttachments({
  attachments = [],
  className,
  compact = false,
  onRemove,
}: NoticeAttachmentsProps) {
  const [openingIdx, setOpeningIdx] = useState<number | null>(null);
  const [downloadingIdx, setDownloadingIdx] = useState<number | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<number, string>>({});

  useEffect(() => {
    let cancelled = false;
    const objectUrls: string[] = [];

    async function loadImagePreviews() {
      const next: Record<number, string> = {};
      await Promise.all(
        attachments.map(async (att, idx) => {
          if (!isImageAttachment(att) || !att.url) return;
          try {
            const params = new URLSearchParams({ url: att.url, name: att.filename || "image" });
            const { authFetch } = await import("@/lib/api");
            const response = await authFetch(`/api/files/download?${params.toString()}`);
            if (!response.ok) return;
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            objectUrls.push(objectUrl);
            next[idx] = objectUrl;
          } catch {
            /* preview optional */
          }
        })
      );
      if (!cancelled) setPreviewUrls(next);
    }

    setPreviewUrls({});
    if (attachments.some(isImageAttachment)) {
      void loadImagePreviews();
    }

    return () => {
      cancelled = true;
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [attachments]);

  if (!attachments.length) return null;

  const handleView = async (att: NoticeAttachmentShared, idx: number) => {
    if (!att.url) {
      toast.error("Attachment URL is missing");
      return;
    }
    setOpeningIdx(idx);
    try {
      await viewFile(att.url, att.filename || "attachment");
    } catch {
      try {
        window.open(att.url, "_blank", "noopener,noreferrer");
      } catch {
        toast.error("Unable to view attachment");
      }
    } finally {
      setOpeningIdx(null);
    }
  };

  const handleDownload = async (att: NoticeAttachmentShared, idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!att.url) {
      toast.error("Attachment URL is missing");
      return;
    }
    setDownloadingIdx(idx);
    try {
      await downloadFile(att.url, att.filename || "attachment");
      toast.success(`Downloaded ${att.filename || "file"}`);
    } catch {
      toast.error("Download failed");
    } finally {
      setDownloadingIdx(null);
    }
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {!compact && Object.keys(previewUrls).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((att, idx) => {
            const preview = previewUrls[idx];
            if (!preview) return null;
            return (
              <button
                key={`preview-${att.url}-${idx}`}
                type="button"
                onClick={() => handleView(att, idx)}
                className="overflow-hidden rounded-lg border border-border/50 bg-muted/20 transition hover:border-primary/40"
                title={`View ${att.filename}`}
              >
                <img
                  src={preview}
                  alt={att.filename || "Attachment"}
                  className="h-24 w-auto max-w-[180px] object-cover"
                />
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {attachments.map((att, idx) => {
          const Icon = getFileIcon(att.filename || "", att.mimeType);
          const label = att.filename || "Attachment";
          const isViewing = openingIdx === idx;
          const isDownloading = downloadingIdx === idx;

          return (
            <div
              key={`${att.url}-${idx}`}
              className={cn(
                "inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border/50 bg-muted/30 text-xs font-semibold text-foreground transition-all hover:border-primary/40 hover:bg-primary/5",
                compact ? "px-2 py-1" : "px-2.5 py-1.5"
              )}
            >
              {/* Main click button: View in browser / tab */}
              <button
                type="button"
                onClick={() => handleView(att, idx)}
                disabled={isViewing || isDownloading}
                className="inline-flex items-center gap-1.5 truncate text-foreground hover:text-primary disabled:opacity-60"
                title="View / open attachment in new tab"
              >
                {isViewing ? (
                  <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                ) : (
                  <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <span className="max-w-[180px] truncate">{label}</span>
                <ExternalLink className="size-3 shrink-0 text-muted-foreground/80 hover:text-primary" />
              </button>

              {/* Separate Download button */}
              <button
                type="button"
                onClick={(e) => handleDownload(att, idx, e)}
                disabled={isViewing || isDownloading}
                className="ml-0.5 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground disabled:opacity-50"
                title={`Download ${label}`}
              >
                {isDownloading ? (
                  <Loader2 className="size-3 shrink-0 animate-spin text-primary" />
                ) : (
                  <Download className="size-3 shrink-0" />
                )}
              </button>

              {/* Remove button (during edit/compose) */}
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(idx)}
                  className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  title="Remove attachment"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
