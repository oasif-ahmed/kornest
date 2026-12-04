import { useEffect, useRef, useState } from "react";
import { NoticeShared, NoticeChannelShared, NoticeType, NoticeAttachmentShared } from "@shared/api";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useUpdateNotice } from "@/hooks/useNotices";
import { authFetch } from "@/lib/api";
import { toast } from "sonner";
import { Paperclip, Loader2 } from "lucide-react";
import NoticeRichEditor from "./NoticeRichEditor";
import NoticeContent from "./NoticeContent";
import NoticeAttachments from "./NoticeAttachments";
import { NOTICE_TYPES, isHtmlContentEmpty } from "./noticeTypes";

interface NoticeEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notice: NoticeShared;
  channels: NoticeChannelShared[];
}

export default function NoticeEditDialog({ open, onOpenChange, notice, channels }: NoticeEditDialogProps) {
  const [title, setTitle] = useState(notice.title);
  const [content, setContent] = useState(notice.content);
  const [noticeType, setNoticeType] = useState<NoticeType>((notice.noticeType as NoticeType) || "general");
  const [channelId, setChannelId] = useState(notice.channelId);
  const [priority, setPriority] = useState<"normal" | "urgent">(notice.priority);
  const [isPinned, setIsPinned] = useState(notice.isPinned);
  const [actionRequired, setActionRequired] = useState(notice.actionRequired);
  const [expiresAt, setExpiresAt] = useState(
    notice.expiresAt ? new Date(notice.expiresAt).toISOString().slice(0, 10) : ""
  );
  const [attachments, setAttachments] = useState<NoticeAttachmentShared[]>(notice.attachments || []);
  const [isUploading, setIsUploading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const updateMutation = useUpdateNotice();

  useEffect(() => {
    if (!open) return;
    setTitle(notice.title);
    setContent(notice.content);
    setNoticeType((notice.noticeType as NoticeType) || "general");
    setChannelId(notice.channelId);
    setPriority(notice.priority);
    setIsPinned(notice.isPinned);
    setActionRequired(notice.actionRequired);
    setExpiresAt(notice.expiresAt ? new Date(notice.expiresAt).toISOString().slice(0, 10) : "");
    setAttachments(notice.attachments || []);
    setShowPreview(false);
  }, [open, notice]);

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setIsUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} exceeds the 10MB limit.`);
          continue;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("source", "notice");

        const uploadRes = await authFetch("/api/upload", { method: "POST", body: formData });
        if (!uploadRes.ok) {
          const err = await uploadRes.json().catch(() => ({}));
          throw new Error((err as { error?: string }).error || `Failed to upload ${file.name}`);
        }

        const uploaded = await uploadRes.json();
        const mimeType =
          (file.type && file.type.includes("/") ? file.type : undefined) ||
          (typeof uploaded.mimeType === "string" && uploaded.mimeType.includes("/")
            ? uploaded.mimeType
            : undefined) ||
          "application/octet-stream";
        setAttachments((prev) => [
          ...prev,
          {
            url: uploaded.url,
            filename: uploaded.name || file.name,
            mimeType,
            size: uploaded.sizeBytes ?? file.size,
            fileId: uploaded.fileId,
          },
        ]);
      }
      toast.success("Attachment added.");
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveAttachment = (idx: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!title.trim() || isHtmlContentEmpty(content)) {
      toast.error("Title and content are required.");
      return;
    }
    try {
      await updateMutation.mutateAsync({
        id: notice.id,
        title: title.trim(),
        content: content.trim(),
        contentFormat: "html",
        noticeType,
        channelId,
        priority,
        isPinned,
        actionRequired,
        attachments,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
      toast.success("Notice updated.");
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to update notice");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle>Edit notice</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} className="font-bold" />
          {showPreview ? (
            <div className="rounded-lg border border-border/40 bg-muted/10 p-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Preview</p>
              <NoticeContent content={content} contentFormat="html" />
            </div>
          ) : (
            <NoticeRichEditor value={content} onChange={setContent} minHeight="160px" />
          )}

          {/* Attachments Section */}
          <div className="space-y-1.5 rounded-lg border border-border/40 bg-muted/15 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Attachments ({attachments.length})
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
                multiple
                className="hidden"
                onChange={handleAttachmentUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="h-7 text-xs font-semibold"
              >
                {isUploading ? (
                  <Loader2 className="mr-1 size-3 animate-spin" />
                ) : (
                  <Paperclip className="mr-1 size-3 text-muted-foreground" />
                )}
                Add file
              </Button>
            </div>
            {attachments.length > 0 && (
              <NoticeAttachments
                attachments={attachments}
                compact
                onRemove={handleRemoveAttachment}
              />
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <select
              value={noticeType}
              onChange={(e) => setNoticeType(e.target.value as NoticeType)}
              className="h-9 rounded-lg border border-border/60 bg-card px-2 text-sm"
            >
              {NOTICE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
              className="h-9 min-w-[10rem] rounded-lg border border-border/60 bg-card px-2 text-sm"
            >
              {channels.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPreview((p) => !p)}
              className="h-9 rounded-lg"
            >
              {showPreview ? "Edit content" : "Preview"}
            </Button>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <Checkbox
                checked={priority === "urgent"}
                onCheckedChange={(c) => setPriority(c ? "urgent" : "normal")}
              />
              Urgent
            </label>
            <label className="flex items-center gap-2">
              <Checkbox checked={isPinned} onCheckedChange={(c) => setIsPinned(!!c)} />
              Pinned
            </label>
            <label className="flex items-center gap-2">
              <Checkbox checked={actionRequired} onCheckedChange={(c) => setActionRequired(!!c)} />
              Action required
            </label>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Expires</span>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="h-9 rounded-lg border border-border/60 px-2"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={updateMutation.isPending}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}