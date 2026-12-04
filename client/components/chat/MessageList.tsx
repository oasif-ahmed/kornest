import { useRef, useEffect, useState, useLayoutEffect, useCallback } from "react";
import {
  Image as ImageIcon,
  Video as VideoIcon,
  MessageCircle,
  X,
  Play,
  Maximize2,
  Pencil,
  Trash2,
  Smile,
  Paperclip,
  Mic,
  AtSign,
  Download,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { downloadFile } from "@/lib/download";

export interface Message {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  content: string;
  timestamp: string;
  attachments?: { type: "image" | "video" | "audio" | "file"; url: string; name: string }[];
  reactions?: Record<string, string[]>; // emoji -> array of user IDs
  edited?: boolean;
}

interface TypingUser {
  userId: string;
  userName: string;
}

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
  isLoading?: boolean;
  isSearching?: boolean;
  emptyState?: "conversation" | "search";
  hasMoreMessages?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
  typingUsers?: TypingUser[];
  onReact?: (messageId: string, emoji: string) => void;
  onEdit?: (message: Message) => void;
}

const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🎉", "🔥", "👏"];

export function MessageList({
  messages,
  currentUserId,
  isLoading,
  isSearching = false,
  emptyState = "conversation",
  hasMoreMessages = false,
  isLoadingOlder = false,
  onLoadOlder,
  typingUsers = [],
  onReact,
  onEdit,
}: MessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const firstMessageIdRef = useRef<string | null>(null);
  const pendingPrependRef = useRef(false);
  const prevScrollHeightRef = useRef(0);
  const prevScrollTopRef = useRef(0);
  const shouldStickToBottomRef = useRef(true);
  const loadOlderCooldownRef = useRef(false);
  const paginationReadyRef = useRef(false);
  const topSentinelRef = useRef<HTMLDivElement>(null);
  const [lightboxMedia, setLightboxMedia] = useState<{ type: "image" | "video" | "audio" | "file"; url: string; name: string } | null>(null);
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null);
  const [showEmojiPickerFor, setShowEmojiPickerFor] = useState<string | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Find the message container we might be over
      const container = target.closest('[data-message-container="true"]');
      const clickedMsgId = container?.getAttribute('data-message-id');

      // If clicking completely outside any message area, or clicking a different message
      if (!container || (showEmojiPickerFor && clickedMsgId !== showEmojiPickerFor)) {
        setShowEmojiPickerFor(null);
        setHoveredMessageId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showEmojiPickerFor]);

  useEffect(() => {
    if (isLoading) {
      shouldStickToBottomRef.current = true;
      firstMessageIdRef.current = null;
      loadOlderCooldownRef.current = false;
      paginationReadyRef.current = false;
    }
  }, [isLoading]);

  useEffect(() => {
    if (!isLoadingOlder) {
      loadOlderCooldownRef.current = true;
    }
  }, [isLoadingOlder]);

  const requestLoadOlder = useCallback(() => {
    if (!onLoadOlder || !hasMoreMessages || isLoadingOlder || isLoading) return;
    pendingPrependRef.current = true;
    const scrollEl = scrollRef.current;
    if (scrollEl) {
      prevScrollHeightRef.current = scrollEl.scrollHeight;
      prevScrollTopRef.current = scrollEl.scrollTop;
    }
    onLoadOlder();
  }, [onLoadOlder, hasMoreMessages, isLoadingOlder, isLoading]);

  useEffect(() => {
    const scrollEl = scrollRef.current;
    const sentinel = topSentinelRef.current;
    if (!scrollEl || !sentinel || !onLoadOlder) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting) {
          loadOlderCooldownRef.current = false;
          return;
        }
        if (
          !paginationReadyRef.current ||
          loadOlderCooldownRef.current ||
          isLoadingOlder ||
          isLoading ||
          !hasMoreMessages
        ) {
          return;
        }
        requestLoadOlder();
      },
      { root: scrollEl, rootMargin: "80px 0px 0px 0px", threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [onLoadOlder, hasMoreMessages, isLoadingOlder, isLoading, requestLoadOlder, messages.length]);

  useLayoutEffect(() => {
    const scrollEl = scrollRef.current;
    const firstId = messages[0]?.id ?? null;

    if (
      pendingPrependRef.current &&
      scrollEl &&
      firstId &&
      firstId !== firstMessageIdRef.current
    ) {
      scrollEl.scrollTop =
        prevScrollTopRef.current + (scrollEl.scrollHeight - prevScrollHeightRef.current);
      pendingPrependRef.current = false;
    } else if (shouldStickToBottomRef.current && scrollEl && !isLoading) {
      endRef.current?.scrollIntoView({ behavior: "auto" });
      shouldStickToBottomRef.current = false;
      paginationReadyRef.current = true;
    } else if (scrollEl) {
      const nearBottom =
        scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight < 120;
      if (nearBottom) {
        endRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    }

    firstMessageIdRef.current = firstId;
  }, [messages, typingUsers, isLoading]);

  const handleScroll = () => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;

    if (scrollEl.scrollTop > 120) {
      loadOlderCooldownRef.current = false;
    }
  };

  if (isLoading || isSearching) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="size-16 rounded-full border-4 border-border"></div>
            <div className="absolute left-0 top-0 size-16 animate-spin rounded-full border-4 border-t-primary"></div>
          </div>
          <p className="text-sm text-muted-foreground">
            {isSearching ? "Searching messages..." : "Loading messages..."}
          </p>
        </div>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
            <MessageCircle className="text-primary" size={28} />
          </div>
          <p className="font-medium text-foreground">
            {emptyState === "search" ? "No matching messages" : "No messages yet"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {emptyState === "search"
              ? "Try a different search term"
              : "Start a conversation"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
    <div ref={listRef} className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent min-h-0 flex-1 overflow-y-auto p-4 space-y-4"
      >
        <div ref={topSentinelRef} className="h-px shrink-0" aria-hidden />
        {isLoadingOlder && (
          <div className="sticky top-0 z-10 flex justify-center py-2">
            <div className="flex items-center gap-2 rounded-full border border-border/60 bg-background/95 px-3 py-1.5 text-xs text-muted-foreground shadow-sm backdrop-blur-sm">
              <Loader2 className="size-4 animate-spin" />
              Loading older messages…
            </div>
          </div>
        )}
        {!hasMoreMessages && messages.length > 0 && (
          <p className="py-2 text-center text-xs text-muted-foreground">
            Beginning of conversation
          </p>
        )}
        {hasMoreMessages && !isLoadingOlder && (
          <div className="flex justify-center py-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={requestLoadOlder}
            >
              Load older messages
            </Button>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((message) => {
            const isOwn = message.userId === currentUserId;
            const isHovered = hoveredMessageId === message.id;
            const showEmojiPicker = showEmojiPickerFor === message.id;
            const totalReactions = Object.entries(message.reactions || {}).filter(([, users]) => users.length > 0);

            return (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2 }}
                className={`flex gap-3 group relative ${isOwn ? "flex-row-reverse" : ""}`}
                data-message-id={message.id}
                data-message-container="true"
                onMouseEnter={() => setHoveredMessageId(message.id)}
                onMouseLeave={() => {
                  if (!showEmojiPicker) {
                    setHoveredMessageId(null);
                  }
                }}
              >
                {/* Avatar */}
                <div
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold shadow-lg ${
                    isOwn ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {message.userAvatar}
                </div>

                {/* Message Content — min-w-0 so long filenames/URLs cannot overflow the flex row */}
                <div className={`flex flex-col gap-1 max-w-md min-w-0 ${isOwn ? "items-end" : "items-start"}`}>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {message.userName}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    {message.edited && (
                      <span className="text-sm italic text-muted-foreground">(edited)</span>
                    )}
                  </div>

                  {/* Message bubble container with relative positioning for action bar */}
                  <div className="relative group/bubble pb-1 max-w-full min-w-0">
                    <div
                      className={`max-w-full min-w-0 rounded-lg px-4 py-3 shadow-sm ${
                        isOwn
                          ? "rounded-br-lg bg-primary text-primary-foreground"
                          : "rounded-bl-lg bg-muted text-foreground"
                      }`}
                    >
                      {message.content && (
                        <p className="text-sm break-words leading-relaxed">{message.content}</p>
                      )}

                      {/* Attachments */}
                      {message.attachments && message.attachments.length > 0 && (
                        <div className={`${message.content ? "mt-3" : ""} space-y-2`}>
                          {message.attachments.map((att, idx) => (
                            <div key={idx} className="relative group/att">
                              {att.type === "image" ? (
                                <div 
                                  className="relative cursor-pointer overflow-hidden rounded-lg"
                                  onClick={() => setLightboxMedia(att)}
                                >
                                  <img 
                                    src={att.url} 
                                    alt={att.name}
                                    className="max-w-[250px] max-h-[200px] rounded-lg object-cover hover:opacity-90 transition-opacity"
                                  />
                                </div>
                              ) : att.type === "video" ? (
                                 <div 
                                  className="relative cursor-pointer overflow-hidden rounded-lg"
                                  onClick={() => setLightboxMedia(att)}
                                >
                                  <video 
                                    src={att.url}
                                    className="max-w-[250px] max-h-[200px] rounded-lg object-cover"
                                  />
                                </div>
                              ) : att.type === "audio" ? (
                                <div className="min-w-0 w-full max-w-[250px] py-1">
                                  <audio 
                                    controls 
                                    className="h-10 w-full rounded-lg accent-primary"
                                  >
                                    <source src={att.url} type="audio/webm" />
                                    Your browser does not support the audio element.
                                  </audio>
                                </div>
                              ) : (
                                <div className="flex min-w-0 max-w-full items-center gap-2 rounded-lg border border-border/40 bg-card p-2 text-foreground shadow-sm">
                                  <Paperclip size={14} className="shrink-0 text-muted-foreground" />
                                  <a
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={att.name}
                                    className="min-w-0 flex-1 truncate text-sm hover:underline"
                                  >
                                    {att.name}
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => downloadFile(att.url, att.name).catch(() => window.open(att.url, "_blank", "noopener,noreferrer"))}
                                    className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                                    title="Download"
                                    aria-label={`Download ${att.name}`}
                                  >
                                    <Download size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Action bar — now anchored to the bottom-center of the bubble */}
                    <AnimatePresence>
                      {(isHovered || showEmojiPicker) && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: -4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9, y: -4 }}
                          className="absolute left-1/2 top-full z-40 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-border/40 bg-card px-2 py-1 shadow-xl"
                        >
                          <button
                            onClick={() => setShowEmojiPickerFor(showEmojiPickerFor === message.id ? null : message.id)}
                            className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                            title="React"
                          >
                            <Smile size={14} />
                          </button>
                          {isOwn && (
                            <button
                              onClick={() => { onEdit?.(message); setHoveredMessageId(null); }}
                              className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                              title="Edit"
                            >
                              <Pencil size={14} />
                            </button>
                          )}

                          {showEmojiPicker && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className={`absolute ${isOwn ? "right-0" : "left-0"} bottom-10 z-40 flex w-44 flex-wrap gap-1 rounded-lg border border-border/40 bg-card p-1.5 shadow-2xl`}
                            >
                              {QUICK_EMOJIS.map(emoji => (
                                <button
                                  key={emoji}
                                  onClick={() => { onReact?.(message.id, emoji); setShowEmojiPickerFor(null); }}
                                  className="text-lg hover:scale-125 transition-transform p-0.5"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </motion.div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Reactions display below bubble */}
                  {totalReactions.length > 0 && (
                    <div className={`flex gap-1 flex-wrap mt-1 ${isOwn ? "justify-end" : "justify-start"}`}>
                      {totalReactions.map(([emoji, users]) => (
                        <button
                          key={emoji}
                          onClick={() => onReact?.(message.id, emoji)}
                          className={`flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] transition ${
                            users.includes(currentUserId)
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-border/40 bg-muted/50 text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          {emoji} <span>{users.length}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Typing indicator */}
        <AnimatePresence>
          {typingUsers.length > 0 && (
            <motion.div
              key="typing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex gap-3 items-center"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground">
                {typingUsers[0].userName.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex items-center gap-1 rounded-lg rounded-bl-lg bg-muted px-4 py-3">
                <span className="mr-2 text-sm text-muted-foreground">
                  {typingUsers.length === 1
                    ? `${typingUsers[0].userName} is typing`
                    : `${typingUsers.slice(0, 2).map(u => u.userName).join(", ")} are typing`}
                </span>
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={endRef} />
      </div>
    </div>

      {/* Lightbox Dialog for full-size media */}
      <Dialog open={!!lightboxMedia} onOpenChange={() => setLightboxMedia(null)}>
        <DialogContent className="max-w-[90vw] max-h-[90vh] p-0 bg-black/95 border-none">
          <DialogTitle className="sr-only">Media Preview</DialogTitle>
          <button
            onClick={() => setLightboxMedia(null)}
            className="absolute top-4 right-4 z-50 bg-black/50 hover:bg-black/70 text-white rounded-lg p-2 transition-colors"
            title="Close"
            aria-label="Close media preview"
          >
            <X size={24} />
          </button>
          {lightboxMedia?.type === "image" ? (
            <img 
              src={lightboxMedia.url} 
              alt={lightboxMedia.name}
              className="max-w-full max-h-[85vh] object-contain mx-auto"
            />
          ) : lightboxMedia?.type === "video" ? (
            <video 
              src={lightboxMedia.url}
              controls
              autoPlay
              className="max-w-full max-h-[85vh] mx-auto"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
