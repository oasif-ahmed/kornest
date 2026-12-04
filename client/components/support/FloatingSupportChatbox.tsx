import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Download, Eye, Headset, Loader2, Paperclip, Plus, Send, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { authFetch } from "@/lib/api";
import { downloadFile, viewFile } from "@/lib/download";
import { TICKET_STATUS_LABELS, statusBadgeClass } from "./supportData";
import { useReplySupportTicket, useSupportTicket } from "@/hooks/useSupport";
import { useToast } from "@/hooks/use-toast";
import type { SupportTicketAttachment } from "@shared/support";

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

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

interface FloatingSupportChatboxProps {
  ticketId: string | null;
  open: boolean;
  onClose: () => void;
}

export function FloatingSupportChatbox({
  ticketId,
  open,
  onClose,
}: FloatingSupportChatboxProps) {
  const { toast } = useToast();
  const [reply, setReply] = useState("");
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<SupportTicketAttachment | null>(null);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentsRef = useRef(attachments);
  attachmentsRef.current = attachments;
  const messagesScrollRef = useRef<HTMLDivElement>(null);

  const { data: ticket, isLoading } = useSupportTicket(open ? ticketId : null, {
    refetchInterval: open ? 1000 : false,
  });
  const replyMutation = useReplySupportTicket();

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

  if (!open) return null;

  const busy = replyMutation.isPending || isUploading;
  const canSend = (!!reply.trim() || attachments.length > 0) && !busy;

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

  const handleSend = async () => {
    if (!canSend || !ticketId) return;
    if (ticket?.status === "closed") return;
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
      toast({
        variant: "destructive",
        title: "Couldn’t send reply",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    }
  };

  const handleDownload = async (url: string, name: string) => {
    setDownloadingUrl(url);
    try {
      await downloadFile(url, name);
    } catch {
      toast({
        variant: "destructive",
        title: "Download failed",
        description: "Could not download this attachment.",
      });
    } finally {
      setDownloadingUrl(null);
    }
  };

  const handleView = async (url: string, name: string) => {
    setViewingUrl(url);
    try {
      await viewFile(url, name);
    } catch {
      toast({
        variant: "destructive",
        title: "Couldn’t open file",
        description: "Could not open this attachment in a new tab.",
      });
    } finally {
      setViewingUrl(null);
    }
  };

  return (
    <>
    <div
      className="pointer-events-auto flex h-[min(32rem,calc(50vh+1.25rem-1.5rem))] min-h-[16rem] w-[min(26rem,calc(100vw-5.5rem))] flex-col overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-2xl shadow-primary/15 animate-in fade-in zoom-in-95 slide-in-from-right-2 duration-200"
      role="dialog"
      aria-label="Support chat"
    >
      <div className="flex shrink-0 items-start gap-3 border-b border-primary/10 bg-primary/[0.04] px-4 py-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md shadow-primary/20">
          <Headset className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          {isLoading && !ticket ? (
            <p className="text-sm font-semibold text-foreground">Loading…</p>
          ) : ticket ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-semibold text-primary/80">
                  #{ticket.number}
                </span>
                <Badge
                  variant="outline"
                  className={cn("h-5 px-1.5 text-[10px] font-semibold", statusBadgeClass(ticket.status))}
                >
                  {TICKET_STATUS_LABELS[ticket.status]}
                </Badge>
              </div>
              <p className="mt-0.5 truncate text-sm font-semibold leading-snug text-foreground">
                {ticket.subject}
              </p>
            </>
          ) : (
            <p className="text-sm font-semibold text-foreground">Support</p>
          )}
          <p className="text-[11px] text-muted-foreground">Kornest Support Admin</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-foreground"
          aria-label="Close support chat"
        >
          <X className="size-4" />
        </button>
      </div>

      <div
        ref={messagesScrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-gradient-to-b from-primary/[0.03] to-muted/15"
      >
        <div className="flex flex-col gap-2.5 px-4 pb-5 pt-3">
          {isLoading && !ticket ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : !ticket ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Ticket not found</p>
          ) : (ticket.messages ?? []).length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No conversation yet. Send a reply below.
            </p>
          ) : (
            (ticket.messages ?? []).map((message) => {
              const name = messageDisplayName(message.author, message.authorName);
              const time = format(new Date(message.createdAt), "h:mm a");

              if (message.author === "system") {
                return (
                  <div key={message.id} className="flex justify-center py-1">
                    <p className="max-w-[85%] rounded-full bg-muted/80 px-3 py-1 text-center text-[10px] leading-relaxed text-muted-foreground">
                      {message.body}
                      <span className="ml-1.5 text-muted-foreground/60">· {time}</span>
                    </p>
                  </div>
                );
              }

              const isMine = message.author === "user";
              const messageAttachments = message.attachments ?? [];
              const showBody =
                !!message.body &&
                message.body !== "Sent an attachment" &&
                message.body !== "Sent attachments";
              const initial = (name.trim()[0] || "?").toUpperCase();

              return (
                <div
                  key={message.id}
                  className={cn("flex w-full gap-2", isMine ? "justify-end" : "justify-start")}
                >
                  {!isMine ? (
                    <div
                      className="mt-auto mb-5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary"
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
                      <span className="px-2 text-[10px] font-medium text-muted-foreground">
                        {name}
                      </span>
                    ) : null}

                    <div
                      className={cn(
                        "px-3.5 py-2 text-[13px] leading-snug",
                        isMine
                          ? "rounded-[1.25rem] rounded-br-md bg-primary text-primary-foreground"
                          : "rounded-[1.25rem] rounded-bl-md bg-muted text-foreground"
                      )}
                    >
                      {showBody ? (
                        <p className="break-words whitespace-pre-wrap">{message.body}</p>
                      ) : null}
                      {messageAttachments.length > 0 ? (
                        <ul
                          className={cn(
                            "flex flex-col gap-1.5",
                            showBody ? "mt-1.5" : undefined
                          )}
                        >
                          {messageAttachments.map((file) => (
                            <li key={`${message.id}-${file.url}-${file.name}`}>
                              {isImageAttachment(file) ? (
                                <div className="overflow-hidden rounded-2xl">
                                  <img
                                    src={file.url}
                                    alt={file.name}
                                    className="max-h-48 w-full cursor-pointer object-cover"
                                    onClick={() => setPreviewImage(file)}
                                  />
                                  <div
                                    className={cn(
                                      "mt-1 flex items-center gap-0.5",
                                      isMine ? "justify-end" : "justify-start"
                                    )}
                                  >
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="ghost"
                                      className={cn(
                                        "size-6",
                                        isMine
                                          ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                          : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                      )}
                                      onClick={() => setPreviewImage(file)}
                                      aria-label={`View ${file.name}`}
                                    >
                                      <Eye className="size-3" />
                                    </Button>
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="ghost"
                                      className={cn(
                                        "size-6",
                                        isMine
                                          ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                          : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                      )}
                                      disabled={downloadingUrl === file.url}
                                      onClick={() => void handleDownload(file.url, file.name)}
                                      aria-label={`Download ${file.name}`}
                                    >
                                      {downloadingUrl === file.url ? (
                                        <Loader2 className="size-3 animate-spin" />
                                      ) : (
                                        <Download className="size-3" />
                                      )}
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div
                                  className={cn(
                                    "flex w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px]",
                                    isMine
                                      ? "bg-primary-foreground/15"
                                      : "bg-secondary"
                                  )}
                                >
                                  <button
                                    type="button"
                                    onClick={() => void handleView(file.url, file.name)}
                                    disabled={viewingUrl === file.url}
                                    className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full px-1 py-1 text-left transition-colors hover:opacity-90 disabled:opacity-60"
                                    title={`Open ${file.name}`}
                                  >
                                    <Paperclip
                                      className={cn(
                                        "size-3 shrink-0",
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
                                      "size-6 shrink-0",
                                      isMine
                                        ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                        : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                    )}
                                    disabled={viewingUrl === file.url}
                                    onClick={() => void handleView(file.url, file.name)}
                                    aria-label={`View ${file.name}`}
                                  >
                                    {viewingUrl === file.url ? (
                                      <Loader2 className="size-3 animate-spin" />
                                    ) : (
                                      <Eye className="size-3" />
                                    )}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    className={cn(
                                      "size-6 shrink-0",
                                      isMine
                                        ? "text-primary-foreground/85 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                                        : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
                                    )}
                                    disabled={downloadingUrl === file.url}
                                    onClick={() => void handleDownload(file.url, file.name)}
                                    aria-label={`Download ${file.name}`}
                                  >
                                    {downloadingUrl === file.url ? (
                                      <Loader2 className="size-3 animate-spin" />
                                    ) : (
                                      <Download className="size-3" />
                                    )}
                                  </Button>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                    <span className="px-2 text-[9px] text-muted-foreground/70">{time}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {ticket && ticket.status !== "closed" ? (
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
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Write a quick reply…"
              rows={1}
              className="min-h-[36px] max-h-24 flex-1 resize-none rounded-2xl border-primary/20 bg-primary/5 py-2 text-sm focus-visible:border-primary/40 focus-visible:ring-primary/25"
              disabled={busy}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
            />
            <Button
              type="button"
              size="icon"
              disabled={!canSend}
              onClick={() => void handleSend()}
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
      ) : ticket?.status === "closed" ? (
        <div className="shrink-0 border-t border-primary/10 bg-muted/30 px-4 py-4 text-center text-xs text-muted-foreground">
          This ticket is closed
        </div>
      ) : null}
    </div>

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
