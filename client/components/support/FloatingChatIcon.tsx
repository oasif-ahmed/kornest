import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Headset } from "lucide-react";
import { cn } from "@/lib/utils";
import { queryKeys } from "@/lib/queryKeys";
import { useSupportTickets } from "@/hooks/useSupport";
import type { SupportTicket, SupportTicketMessage } from "@shared/support";
import { FloatingSupportChatbox } from "./FloatingSupportChatbox";

const SEEN_STORAGE_KEY = "support-floating-seen";
const CHAT_OPEN_KEY = "support-floating-chat-open";
const CHAT_TICKET_KEY = "support-floating-chat-ticket";

function readSeenMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSeenMap(map: Record<string, string>) {
  try {
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota / private mode
  }
}

function readPersistedChat(): { open: boolean; ticketId: string | null } {
  try {
    const open = sessionStorage.getItem(CHAT_OPEN_KEY) === "1";
    const ticketId = sessionStorage.getItem(CHAT_TICKET_KEY);
    return { open, ticketId: open && ticketId ? ticketId : null };
  } catch {
    return { open: false, ticketId: null };
  }
}

function writePersistedChat(open: boolean, ticketId: string | null) {
  try {
    if (open && ticketId) {
      sessionStorage.setItem(CHAT_OPEN_KEY, "1");
      sessionStorage.setItem(CHAT_TICKET_KEY, ticketId);
    } else {
      sessionStorage.removeItem(CHAT_OPEN_KEY);
      sessionStorage.removeItem(CHAT_TICKET_KEY);
    }
  } catch {
    // ignore quota / private mode
  }
}

function isAdminMessage(message: SupportTicketMessage): boolean {
  if (message.author === "agent") return true;
  if (message.author !== "system") return false;
  return !/^ticket created/i.test(message.body.trim());
}

function getUnreadAdminMessages(
  ticket: SupportTicket,
  seenAtIso: string | undefined
): SupportTicketMessage[] {
  const messages = ticket.messages ?? [];
  const adminMessages = messages.filter(isAdminMessage);
  if (!seenAtIso) return adminMessages;
  const seenAt = new Date(seenAtIso).getTime();
  if (Number.isNaN(seenAt)) return adminMessages;
  return adminMessages.filter((m) => new Date(m.createdAt).getTime() > seenAt);
}

function pickActiveTicket(
  tickets: SupportTicket[],
  seenMap: Record<string, string>
): SupportTicket | null {
  const withUnread = tickets
    .map((t) => ({
      ticket: t,
      unread: getUnreadAdminMessages(t, seenMap[t.id]),
    }))
    .filter((x) => x.unread.length > 0)
    .sort(
      (a, b) =>
        new Date(b.unread[b.unread.length - 1].createdAt).getTime() -
        new Date(a.unread[a.unread.length - 1].createdAt).getTime()
    );

  if (withUnread[0]) return withUnread[0].ticket;

  const withAdmin = tickets
    .filter((t) => (t.messages ?? []).some(isAdminMessage) && t.status !== "closed")
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return withAdmin[0] ?? null;
}

export function FloatingChatIcon() {
  const queryClient = useQueryClient();
  const persisted = useMemo(() => readPersistedChat(), []);
  const [chatOpen, setChatOpen] = useState(persisted.open);
  const [seenMap, setSeenMap] = useState<Record<string, string>>(() => readSeenMap());
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(persisted.ticketId);

  // Poll at 1s so new admin messages can open the chat immediately
  const { data: tickets = [], isLoading } = useSupportTickets({
    refetchInterval: 1_000,
  });

  const seedTicketCache = (ticketId: string | null) => {
    if (!ticketId) return;
    const ticket = tickets.find((t) => t.id === ticketId);
    if (ticket) {
      queryClient.setQueryData(queryKeys.support.ticket(ticketId), ticket);
    }
  };

  const unreadByTicket = useMemo(() => {
    return tickets.map((ticket) => ({
      ticket,
      unread: getUnreadAdminMessages(ticket, seenMap[ticket.id]),
    }));
  }, [tickets, seenMap]);

  const suggestedTicket = useMemo(
    () => pickActiveTicket(tickets, seenMap),
    [tickets, seenMap]
  );

  const latestUnread = useMemo(() => {
    const all = unreadByTicket.flatMap((row) =>
      row.unread.map((message) => ({
        ticketId: row.ticket.id,
        createdAt: message.createdAt,
      }))
    );
    if (all.length === 0) return null;
    return all.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];
  }, [unreadByTicket]);

  const latestUnreadKey = latestUnread
    ? `${latestUnread.ticketId}:${latestUnread.createdAt}`
    : null;

  useEffect(() => {
    writePersistedChat(chatOpen, selectedTicketId);
  }, [chatOpen, selectedTicketId]);

  useEffect(() => {
    if (!chatOpen || !selectedTicketId) return;
    const ticket = tickets.find((t) => t.id === selectedTicketId);
    if (!ticket) return;
    const messages = ticket.messages ?? [];
    const last = messages[messages.length - 1];
    if (!last) return;
    setSeenMap((prev) => {
      const next = { ...prev, [ticket.id]: last.createdAt };
      writeSeenMap(next);
      return next;
    });
  }, [chatOpen, selectedTicketId, tickets]);

  // Auto-open chat when a new support message arrives
  useEffect(() => {
    if (isLoading || !latestUnread) return;
    seedTicketCache(latestUnread.ticketId);
    setSelectedTicketId(latestUnread.ticketId);
    setChatOpen(true);
  }, [isLoading, latestUnread, latestUnreadKey]);

  const openChat = (ticketId?: string) => {
    const id =
      ticketId ??
      suggestedTicket?.id ??
      latestUnread?.ticketId ??
      tickets.find((t) => t.status !== "closed")?.id ??
      tickets[0]?.id ??
      null;
    seedTicketCache(id);
    setSelectedTicketId(id);
    setChatOpen(true);
  };

  const closeChat = () => {
    if (selectedTicketId) {
      const ticket = tickets.find((t) => t.id === selectedTicketId);
      const last = ticket?.messages?.at(-1);
      if (last) {
        setSeenMap((prev) => {
          const next = { ...prev, [selectedTicketId]: last.createdAt };
          writeSeenMap(next);
          return next;
        });
      }
    }
    setChatOpen(false);
    setSelectedTicketId(null);
    writePersistedChat(false, null);
  };

  return (
    <div className="pointer-events-none fixed bottom-[calc(50%-1.25rem)] right-0 z-40">
      <div className="pointer-events-auto relative">
        {chatOpen ? (
          <div className="absolute top-0 right-full mr-3">
            <FloatingSupportChatbox
              ticketId={selectedTicketId}
              open={chatOpen}
              onClose={closeChat}
            />
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => (chatOpen ? closeChat() : openChat())}
          className={cn(
            "inline-flex w-9 flex-col items-center justify-center gap-1.5 rounded-l-md rounded-r-none bg-primary px-1.5 py-2.5 text-primary-foreground shadow-md",
            "transition-colors hover:bg-primary/95",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          )}
          aria-label={chatOpen ? "Close support chat" : "Open support chat"}
          aria-expanded={chatOpen}
        >
          <Headset
            className={cn("size-3.5 shrink-0 transition-transform -rotate-90 dark:text-foreground", chatOpen && 'rotate-90')}
            strokeWidth={2.5}
          />
          <span
            className="text-[11px] font-bold uppercase tracking-wide dark:text-foreground"
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
          >
            Support
          </span>
        </button>
      </div>
    </div>
  );
}
