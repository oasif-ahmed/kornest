import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  LifeBuoy,
  Loader2,
  Paperclip,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { authFetch } from "@/lib/api";
import type {
  CreateSupportTicketInput,
  SupportArticle,
  SupportCategory,
  SupportCategoryId,
  SupportTicketAttachment,
} from "@shared/support";
import {
  SUPPORT_ARTICLES,
  SUPPORT_CATEGORIES,
  searchArticlesTypeahead,
} from "./supportData";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MIN_DESCRIPTION_CHARS = 10;

const INITIAL_FORM: Omit<CreateSupportTicketInput, "attachments"> = {
  subject: "",
  categoryId: "account",
  priority: "normal",
  description: "",
};

const fieldClass =
  "h-11 border-primary/20 bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-primary/25";

type PendingAttachment = SupportTicketAttachment & { localId: string };

interface CreateTicketModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: CreateSupportTicketInput) => void | Promise<void>;
  isSubmitting?: boolean;
  articles?: SupportArticle[];
  categories?: SupportCategory[];
}

export function CreateTicketModal({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting = false,
  articles = SUPPORT_ARTICLES,
  categories = SUPPORT_CATEGORIES,
}: CreateTicketModalProps) {
  const { toast } = useToast();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;

  const suggested = useMemo(
    () => searchArticlesTypeahead(articles, form.subject, 3),
    [articles, form.subject]
  );

  const descriptionLength = form.description.trim().length;
  const descriptionMetMin = descriptionLength >= MIN_DESCRIPTION_CHARS;

  const busy = isSubmitting || isUploading;
  const canSubmit =
    form.subject.trim().length > 0 && descriptionMetMin && !busy;

  useEffect(() => {
    if (!open) {
      setForm(INITIAL_FORM);
      setAttachments([]);
      setError(null);
      setIsUploading(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length === 0) return;
      event.preventDefault();
      void uploadFiles(files);
    };

    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [open]);

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    setIsUploading(true);
    try {
      let accepted = 0;
      for (const file of list) {
        const roomLeft = MAX_ATTACHMENTS - (attachmentsRef.current.length + accepted);
        if (roomLeft <= 0) {
          toast({
            variant: "destructive",
            title: "Attachment limit",
            description: `You can attach up to ${MAX_ATTACHMENTS} files.`,
          });
          break;
        }

        if (file.size > MAX_ATTACHMENT_BYTES) {
          toast({
            variant: "destructive",
            title: "File too large",
            description: `${file.name} exceeds the 10MB limit.`,
          });
          continue;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("source", "other");

        const uploadRes = await authFetch("/api/upload", { method: "POST", body: formData });
        if (!uploadRes.ok) {
          const err = await uploadRes.json().catch(() => ({} as { error?: string }));
          if (uploadRes.status === 413) {
            throw new Error("Storage quota exceeded. Upgrade your plan or free up space.");
          }
          throw new Error(err.error || `Failed to upload ${file.name}`);
        }

        const uploaded = await uploadRes.json();
        accepted += 1;
        setAttachments((prev) => {
          if (prev.length >= MAX_ATTACHMENTS) return prev;
          return [
            ...prev,
            {
              localId: `${uploaded.fileId || file.name}-${Date.now()}-${Math.random()}`,
              name: uploaded.name || file.name,
              url: uploaded.url,
              fileId: uploaded.fileId,
              mimeType:
                (typeof uploaded.mimeType === "string" && uploaded.mimeType) ||
                file.type ||
                "application/octet-stream",
              sizeBytes: uploaded.sizeBytes ?? file.size,
            },
          ];
        });
      }
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not upload file.",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const removeAttachment = (localId: string) => {
    setAttachments((prev) => prev.filter((a) => a.localId !== localId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const subject = form.subject.trim();
    const description = form.description.trim();
    if (!subject) {
      setError("Subject is required.");
      return;
    }
    if (description.length < MIN_DESCRIPTION_CHARS) {
      setError(`Please add a bit more detail (at least ${MIN_DESCRIPTION_CHARS} characters).`);
      return;
    }
    if (isUploading) {
      setError("Wait for uploads to finish.");
      return;
    }
    setError(null);
    await onSubmit({
      ...form,
      subject,
      description,
      priority: "normal",
      attachments: attachments.map(({ name, url, fileId, mimeType, sizeBytes }) => ({
        name,
        url,
        fileId,
        mimeType,
        sizeBytes,
      })),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden border-primary/15 p-0 shadow-[0_24px_60px_hsl(var(--primary)/0.12)] sm:max-w-[560px]">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/60 via-primary/25 to-transparent" />
        <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-lg bg-primary/10 blur-3xl" />

        <DialogHeader className="relative space-y-0 border-b border-primary/10 bg-primary/[0.03] p-6 text-left">
          <div className="flex items-start gap-4">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary shadow-sm shadow-primary/10">
              <LifeBuoy className="size-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground">
                Create support ticket
              </DialogTitle>
              <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                Share enough context so we can help quickly. Suggested articles appear as you type a
                subject.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-w-0 flex-col">
          <div className="p-6">
            <div className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="create-ticket-category"
                  className="text-sm font-semibold text-foreground"
                >
                  Category
                </Label>
                <Select
                  value={form.categoryId}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, categoryId: value as SupportCategoryId }))
                  }
                  disabled={busy}
                >
                  <SelectTrigger id="create-ticket-category" className={fieldClass}>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="create-ticket-subject"
                  className="text-sm font-semibold text-foreground"
                >
                  Subject <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="create-ticket-subject"
                  autoFocus
                  value={form.subject}
                  onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
                  placeholder="Brief summary of the issue"
                  maxLength={120}
                  disabled={busy}
                  className={fieldClass}
                />
                {form.subject.trim().length >= 2 && (
                  <div className="animate-in fade-in slide-in-from-top-1 rounded-lg border border-primary/15 bg-primary/5 p-3 duration-200">
                    <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary/80">
                      <BookOpen className="size-3 text-primary" />
                      Suggested articles
                    </p>
                    {suggested.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No close matches — feel free to continue with your ticket.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-0.5">
                        {suggested.map((article) => (
                          <li
                            key={article.id}
                            className="rounded-md px-2.5 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-primary/10 hover:text-primary"
                          >
                            {article.title}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label
                    htmlFor="create-ticket-description"
                    className="text-sm font-semibold text-foreground"
                  >
                    Description <span className="text-destructive">*</span>
                  </Label>
                  <span
                    className={cn(
                      "text-xs font-medium tabular-nums",
                      descriptionMetMin ? "text-muted-foreground" : "text-warning"
                    )}
                  >
                    {descriptionLength}/{MIN_DESCRIPTION_CHARS} min
                  </span>
                </div>
                <Textarea
                  id="create-ticket-description"
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="What happened, what you expected, and steps to reproduce…"
                  rows={5}
                  disabled={busy}
                  aria-invalid={form.description.length > 0 && !descriptionMetMin}
                  className="min-h-[120px] resize-none border-primary/20 bg-primary/5 focus-visible:border-primary/40 focus-visible:ring-primary/25"
                />
                <p className="text-xs text-muted-foreground">
                  Minimum {MIN_DESCRIPTION_CHARS} characters required.
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold text-foreground">
                  Attachments{" "}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  accept="image/*,.pdf,.txt,.log,.json"
                  onChange={(e) => {
                    if (e.target.files) void uploadFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy || attachments.length >= MAX_ATTACHMENTS}
                  className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-primary/25 bg-primary/[0.03] px-4 py-5 text-center transition-all duration-200 hover:border-primary/40 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:opacity-50"
                >
                  <div className="flex size-9 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                    {isUploading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Paperclip className="size-4" />
                    )}
                  </div>
                  <span className="text-sm font-semibold text-foreground">
                    {isUploading ? "Uploading…" : "Choose files or paste an image"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Up to {MAX_ATTACHMENTS} files · 10MB each · images, PDF, logs
                  </span>
                </button>
                {attachments.length > 0 && (
                  <ul className="flex flex-col gap-1.5 pt-1">
                    {attachments.map((file) => (
                      <li
                        key={file.localId}
                        className="flex items-center gap-2 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2.5 text-sm transition-colors duration-150"
                      >
                        <Paperclip className="size-3.5 shrink-0 text-primary/70" />
                        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                          {file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(file.localId)}
                          disabled={busy}
                          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`Remove ${file.name}`}
                        >
                          <X className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {error && (
                <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
                  {error}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="border-t border-primary/10 bg-primary/[0.03] px-6 py-5">
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="hidden text-sm text-muted-foreground sm:block">
                {isUploading
                  ? "Uploading attachments…"
                  : !form.subject.trim()
                    ? "Subject is required."
                    : !descriptionMetMin
                      ? `Add at least ${MIN_DESCRIPTION_CHARS} characters in the description.`
                      : "Ready to submit your request."}
              </p>
              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={busy}
                  className="h-11 flex-1 border-primary/20 px-6 font-semibold hover:bg-primary/5 sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={!canSubmit}
                  className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Send className="mr-2 size-4" />
                  )}
                  Submit ticket
                </Button>
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
