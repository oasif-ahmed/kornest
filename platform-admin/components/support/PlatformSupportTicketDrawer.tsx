import { useEffect, useRef, useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import {
  Building2,
  Download,
  Eye,
  Loader2,
  Mail,
  Paperclip,
  Plus,
  Send,
  UserRound,
  X,
} from "lucide-react";
import { Badge } from "@ui/badge";
import { Button } from "@ui/button";
import { Textarea } from "@ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@ui/sheet";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { authFetch } from "@/lib/api";
import {
  categoryLabel,
  statusBadgeClass,
  priorityBadgeClass,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
} from "@/lib/supportLabels";
import {
  usePlatformSupportTicket,
  useReplyPlatformSupportTicket,
  useUpdatePlatformSupportTicket,
} from "@/hooks/usePlatformSupport";
import type {
  SupportTicketAttachment,
  SupportTicketPriority,
  SupportTicketStatus,
} from "@shared/support";

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const STATUS_OPTIONS: SupportTicketStatus[] = [
  "open",
  "in_progress",
  "waiting",
  "resolved",
  "closed",
];

const PRIORITY_OPTIONS: SupportTicketPriority[] = ["low", "normal", "high", "urgent"];

type PendingAttachment = SupportTicketAttachment & { localId: string };

function messageDisplayName(author: string, authorName: string): string {
  if (author === "user") return authorName;
  return "Kornest Support Admin";
}

function isImageAttachment(file: SupportTicketAttachment): boolean {
  const mime = (file.mimeType || "").toLowerCase().trim();
  if (mime.startsWith("image/")) return true;
  if (mime === "image" || mime === "jpg" || mime === "jpeg" || mime === "png") return true;

  const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg|heic|heif|avif)(?:\?.*)?$/i;
  if (IMAGE_EXT.test((file.name || "").trim())) return true;
  if (IMAGE_EXT.test((file.url || "").split("?")[0] || "")) return true;
  return false;
}

async function downloadSupportFile(
  ticketId: string,
  url: string,
  name: string
): Promise<void> {
  const params = new URLSearchParams({ url, name });
  const response = await authFetch(
    `/api/platform/support/tickets/${ticketId}/files/download?${params.toString()}`
  );
  if (!response.ok) throw new Error("Download failed");

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

async function viewSupportFile(
  ticketId: string,
  url: string,
  name: string
): Promise<void> {
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("blob:")) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  const params = new URLSearchParams({ url, name });
  const response = await authFetch(
    `/api/platform/support/tickets/${ticketId}/files/download?${params.toString()}`
  );
  if (!response.ok) throw new Error("View failed");

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
}

interface PlatformSupportTicketDrawerProps {
  ticketId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PlatformSupportTicketDrawer({
  ticketId,
  open,
  onOpenChange,
}: PlatformSupportTicketDrawerProps) {
  const [reply, setReply] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<SupportTicketAttachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;
  const messagesScrollRef = useRef<HTMLDivElement>(null);

  const { data: ticket, isLoading } = usePlatformSupportTicket(open ? ticketId : null, {
    refetchInterval: open ? 1000 : false,
  });
  const updateMutation = useUpdatePlatformSupportTicket();
  const replyMutation = useReplyPlatformSupportTicket();

  const messageCount = ticket?.messages?.length ?? 0;
  const lastMessageId = ticket?.messages?.at(-1)?.id;

  useEffect(() => {
    setReply("");
    setAttachments([]);
    setIsUploading(false);
  }, [ticketId]);

  useEffect(() => {
    if (!open || !ticket) return;

    let cancelled = false;
    const scrollToBottom = () => {
      const el = messagesScrollRef.current;
      if (!el || cancelled) return;
      el.scrollTop = el.scrollHeight;
    };

    scrollToBottom();
    const raf = requestAnimationFrame(() => {
      scrollToBottom();
      requestAnimationFrame(scrollToBottom);
    });
    const timers = [50, 150, 350].map((ms) => window.setTimeout(scrollToBottom, ms));

    const el = messagesScrollRef.current;
    const onContentLoad = () => scrollToBottom();
    el?.addEventListener("load", onContentLoad, true);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      el?.removeEventListener("load", onContentLoad, true);
    };
  }, [open, ticket?.id, messageCount, lastMessageId]);

  const busy = replyMutation.isPending || isUploading;
  const canSend = (!!reply.trim() || attachments.length > 0) && !busy;

  const handleStatusChange = async (status: SupportTicketStatus) => {
    if (!ticketId || !ticket || status === ticket.status) return;
    try {
      await updateMutation.mutateAsync({ ticketId, status });
      toast.success("Ticket status updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update status");
    }
  };

  const handlePriorityChange = async (priority: SupportTicketPriority) => {
    if (!ticketId || !ticket || priority === ticket.priority) return;
    try {
      await updateMutation.mutateAsync({ ticketId, priority });
      toast.success("Ticket priority updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update priority");
    }
  };

  const uploadFiles = async (files: FileList | File[]) => {
    if (!ticketId) return;
    const list = Array.from(files);
    if (list.length === 0) return;

    setIsUploading(true);
    try {
      let accepted = 0;
      for (const file of list) {
        const roomLeft = MAX_ATTACHMENTS - (attachmentsRef.current.length + accepted);
        if (roomLeft <= 0) {
          toast.error(`You can attach up to ${MAX_ATTACHMENTS} files.`);
          break;
        }

        if (file.size > MAX_ATTACHMENT_BYTES) {
          toast.error(`${file.name} exceeds the 10MB limit.`);
          continue;
        }

        const formData = new FormData();
        formData.append("file", file);

        const uploadRes = await authFetch(
          `/api/platform/support/tickets/${ticketId}/upload`,
          { method: "POST", body: formData }
        );
        if (!uploadRes.ok) {
          const err = await uploadRes.json().catch(() => ({} as { error?: string }));
          if (uploadRes.status === 413) {
            throw new Error("Organization storage quota exceeded.");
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
      toast.error(err instanceof Error ? err.message : "Could not upload file.");
    } finally {
      setIsUploading(false);
    }
  };

  const removeAttachment = (localId: string) => {
    setAttachments((prev) => prev.filter((a) => a.localId !== localId));
  };

  const handleSendReply = async () => {
    if (!canSend || !ticketId) return;
    try {
      await replyMutation.mutateAsync({
        ticketId,
        body: reply.trim(),
        attachments: attachments.map(({ name, url, fileId, mimeType, sizeBytes }) => ({
          name,
          url,
          fileId,
          mimeType,
          sizeBytes,
        })),
      });
      setReply("");
      setAttachments([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send reply");
    }
  };

  const handleDownload = async (url: string, name: string) => {
    if (!ticketId) return;
    setDownloadingUrl(url);
    try {
      await downloadSupportFile(ticketId, url, name);
    } catch {
      toast.error("Could not download this attachment.");
    } finally {
      setDownloadingUrl(null);
    }
  };

  const handleView = async (url: string, name: string) => {
    if (!ticketId) return;
    setViewingUrl(url);
    try {
      await viewSupportFile(ticketId, url, name);
    } catch {
      toast.error("Could not open this attachment in a new tab.");
    } finally {
      setViewingUrl(null);
    }
  };

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        {isLoading && !ticket ? (
          <div className="flex flex-1 items-center justify-center p-8">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : ticket ? (
          <>
            <SheetHeader className="border-b border-primary/10 bg-primary/[0.03] px-6 py-5 text-left">
              <div className="flex flex-wrap items-center gap-2 pr-8">
                <span className="font-mono text-xs font-semibold text-primary/80">
                  #{ticket.number}
                </span>
                <Badge
                  variant="outline"
                  className={cn("font-semibold", statusBadgeClass(ticket.status))}
                >
                  {TICKET_STATUS_LABELS[ticket.status]}
                </Badge>
                <Badge
                  variant="outline"
                  className={cn("font-semibold", priorityBadgeClass(ticket.priority))}
                >
                  {TICKET_PRIORITY_LABELS[ticket.priority]}
                </Badge>
              </div>
              <SheetTitle className="text-left text-lg leading-snug">{ticket.subject}</SheetTitle>
              <SheetDescription className="text-left space-y-1">
                <span className="block">
                  {categoryLabel(ticket.categoryId)} · Updated{" "}
                  {formatDistanceToNow(new Date(ticket.updatedAt), { addSuffix: true })}
                </span>
                <span className="flex items-center gap-1.5 text-xs">
                  <Building2 className="size-3.5 shrink-0 text-primary/70" />
                  {ticket.organizationName}
                </span>
                <span className="flex items-center gap-1.5 text-xs">
                  <UserRound className="size-3.5 shrink-0 text-primary/70" />
                  {ticket.userName}
                </span>
                <span className="flex items-center gap-1.5 text-xs">
                  <Mail className="size-3.5 shrink-0 text-primary/70" />
                  {ticket.userEmail}
                </span>
              </SheetDescription>
            </SheetHeader>

            <div className="border-b border-primary/10 bg-primary/[0.02] px-6 py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary/70">
                    Status
                  </p>
                  <Select
                    value={ticket.status}
                    onValueChange={(v) => handleStatusChange(v as SupportTicketStatus)}
                    disabled={updateMutation.isPending}
                  >
                    <SelectTrigger className="border-primary/20 bg-primary/5 focus:ring-primary/25">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {TICKET_STATUS_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary/70">
                    Priority
                  </p>
                  <Select
                    value={ticket.priority}
                    onValueChange={(v) => handlePriorityChange(v as SupportTicketPriority)}
                    disabled={updateMutation.isPending}
                  >
                    <SelectTrigger className="border-primary/20 bg-primary/5 focus:ring-primary/25">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PRIORITY_OPTIONS.map((p) => (
                        <SelectItem key={p} value={p}>
                          {TICKET_PRIORITY_LABELS[p]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div
              ref={messagesScrollRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-gradient-to-b from-primary/[0.04] to-muted/20 px-4 py-4"
            >
              <div className="flex flex-col gap-2.5 pb-4">
                {(ticket.messages ?? []).length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    No messages yet. Send a reply below to start the conversation.
                  </div>
                ) : (
                  (ticket.messages ?? []).map((msg) => {
                    const name = messageDisplayName(msg.author, msg.authorName);
                    const time = format(new Date(msg.createdAt), "h:mm a");

                    if (msg.author === "system") {
                      return (
                        <div key={msg.id} className="flex justify-center py-1">
                          <p className="max-w-[85%] rounded-full bg-muted/80 px-3 py-1 text-center text-[11px] leading-relaxed text-muted-foreground">
                            {msg.body}
                            <span className="ml-1.5 text-muted-foreground/60">· {time}</span>
                          </p>
                        </div>
                      );
                    }

                    const isMine = msg.author === "agent";
                    const messageAttachments = msg.attachments ?? [];
                    const showBody =
                      !!msg.body &&
                      msg.body !== "Sent an attachment" &&
                      msg.body !== "Sent attachments";
                    const initial = (name.trim()[0] || "?").toUpperCase();

                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex w-full gap-2",
                          isMine ? "justify-end" : "justify-start"
                        )}
                      >
                        {!isMine ? (
                          <div
                            className="mt-auto mb-5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary"
                            aria-hidden
                          >
                            {initial}
                          </div>
                        ) : null}

                        <div
                          className={cn(
                            "flex max-w-[78%] flex-col gap-0.5",
                            isMine ? "items-end" : "items-start"
                          )}
                        >
                          {!isMine ? (
                            <span className="px-2 text-[11px] font-medium text-muted-foreground">
                              {name}
                            </span>
                          ) : null}

                          <div
                            className={cn(
                              "px-3.5 py-2.5 text-sm leading-snug",
                              isMine
                                ? "rounded-[1.25rem] rounded-br-md bg-primary text-primary-foreground"
                                : "rounded-[1.25rem] rounded-bl-md bg-muted text-foreground"
                            )}
                          >
                            {showBody ? (
                              <p className="break-words whitespace-pre-wrap">{msg.body}</p>
                            ) : null}

                            {messageAttachments.length > 0 ? (
                              <ul
                                className={cn(
                                  "flex flex-col gap-1.5",
                                  showBody ? "mt-2" : undefined
                                )}
                              >
                                {messageAttachments.map((file) => (
                                  <li key={`${msg.id}-${file.url}-${file.name}`}>
                                    {isImageAttachment(file) ? (
                                      <div className="overflow-hidden rounded-2xl">
                                        <img
                                          src={file.url}
                                          alt={file.name}
                                          className="max-h-56 w-full cursor-pointer object-cover"
                                          onClick={() => setPreviewImage(file)}
                                        />
                                        <div
                                          className={cn(
                                            "mt-1.5 flex items-center gap-1",
                                            isMine ? "justify-end" : "justify-start"
                                          )}
                                        >
                                          <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className={cn(
                                              "size-7",
                                              isMine
                                                ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                                : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                            )}
                                            onClick={() => setPreviewImage(file)}
                                            aria-label={`View ${file.name}`}
                                          >
                                            <Eye className="size-3.5" />
                                          </Button>
                                          <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            className={cn(
                                              "size-7",
                                              isMine
                                                ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                                : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                            )}
                                            disabled={downloadingUrl === file.url}
                                            onClick={() =>
                                              void handleDownload(file.url, file.name)
                                            }
                                            aria-label={`Download ${file.name}`}
                                          >
                                            {downloadingUrl === file.url ? (
                                              <Loader2 className="size-3.5 animate-spin" />
                                            ) : (
                                              <Download className="size-3.5" />
                                            )}
                                          </Button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div
                                        className={cn(
                                          "flex w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs",
                                          isMine
                                            ? "bg-primary-foreground/15"
                                            : "bg-background/70"
                                        )}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => void handleView(file.url, file.name)}
                                          disabled={viewingUrl === file.url}
                                          className="flex min-w-0 flex-1 items-center gap-2 rounded-full px-1 py-1 text-left transition-colors hover:opacity-90 disabled:opacity-60"
                                          title={`Open ${file.name}`}
                                        >
                                          <Paperclip
                                            className={cn(
                                              "size-3.5 shrink-0",
                                              isMine ? "opacity-80" : "text-primary/70"
                                            )}
                                          />
                                          <span className="min-w-0 flex-1 truncate font-medium underline-offset-2 hover:underline">
                                            {file.name}
                                          </span>
                                        </button>
                                        <Button
                                          type="button"
                                          size="icon"
                                          variant="ghost"
                                          className={cn(
                                            "size-7 shrink-0",
                                            isMine
                                              ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                              : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                          )}
                                          disabled={viewingUrl === file.url}
                                          onClick={() => void handleView(file.url, file.name)}
                                          aria-label={`View ${file.name}`}
                                        >
                                          {viewingUrl === file.url ? (
                                            <Loader2 className="size-3.5 animate-spin" />
                                          ) : (
                                            <Eye className="size-3.5" />
                                          )}
                                        </Button>
                                        <Button
                                          type="button"
                                          size="icon"
                                          variant="ghost"
                                          className={cn(
                                            "size-7 shrink-0",
                                            isMine
                                              ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                              : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                          )}
                                          disabled={downloadingUrl === file.url}
                                          onClick={() => void handleDownload(file.url, file.name)}
                                          aria-label={`Download ${file.name}`}
                                        >
                                          {downloadingUrl === file.url ? (
                                            <Loader2 className="size-3.5 animate-spin" />
                                          ) : (
                                            <Download className="size-3.5" />
                                          )}
                                        </Button>
                                      </div>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                          <span className="px-2 text-[10px] text-muted-foreground/70">{time}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {ticket.status !== "closed" ? (
              <div className="shrink-0 border-t border-primary/10 bg-card px-4 pb-4 pt-3">
                {attachments.length > 0 ? (
                  <ul className="mb-2 flex flex-col gap-1">
                    {attachments.map((file) => (
                      <li
                        key={file.localId}
                        className="flex items-center gap-2 rounded-lg border border-primary/15 bg-primary/5 px-2.5 py-1.5 text-xs"
                      >
                        <Paperclip className="size-3 shrink-0 text-primary/70" />
                        <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(file.localId)}
                          disabled={busy}
                          className="rounded p-0.5 text-muted-foreground hover:bg-primary/10 hover:text-foreground"
                          aria-label={`Remove ${file.name}`}
                        >
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}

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

                <div className="flex items-end gap-1.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={busy || attachments.length >= MAX_ATTACHMENTS}
                    onClick={() => fileInputRef.current?.click()}
                    className="size-9 shrink-0 rounded-full border-primary/20 bg-primary/5 text-primary hover:bg-primary/10"
                    aria-label="Attach file"
                  >
                    {isUploading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                  </Button>
                  <Textarea
                    placeholder="Write a reply to the customer…"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    rows={1}
                    className="min-h-[36px] max-h-24 flex-1 resize-none rounded-2xl border-primary/20 bg-primary/5 py-2 text-sm focus-visible:border-primary/40 focus-visible:ring-primary/25"
                    disabled={busy}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendReply();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="icon"
                    onClick={() => void handleSendReply()}
                    disabled={!canSend}
                    className="size-9 shrink-0 rounded-full shadow-md shadow-primary/20"
                  >
                    {replyMutation.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
            Ticket not found
          </div>
        )}
      </SheetContent>
    </Sheet>

    <Dialog
      open={!!previewImage}
      onOpenChange={(open) => {
        if (!open) setPreviewImage(null);
      }}
    >
      <DialogContent
        className="max-h-[92vh] w-[min(56rem,calc(100vw-2rem))] max-w-none overflow-hidden border-primary/20 bg-background p-3 sm:p-4"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">
          {previewImage?.name || "Image preview"}
        </DialogTitle>
        {previewImage ? (
          <div className="flex flex-col gap-3">
            <div className="flex max-h-[min(80vh,48rem)] items-center justify-center overflow-auto rounded-xl bg-muted/30 p-2">
              <img
                src={previewImage.url}
                alt={previewImage.name}
                className="max-h-[min(78vh,46rem)] w-auto max-w-full object-contain"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloadingUrl === previewImage.url}
                onClick={() => void handleDownload(previewImage.url, previewImage.name)}
                className="gap-1.5"
              >
                {downloadingUrl === previewImage.url ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                Download
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
    </>
  );
}
