import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { Message } from "@/components/chat/MessageList";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useSocket } from "@/contexts/SocketContext";
import { useQueryClient } from "@tanstack/react-query";
import { uploadOrgFile } from "@/lib/upload";
import { authFetch } from "@/lib/api";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  resolveOrgChatRoomId,
  CHAT_MESSAGES_DEFAULT_LIMIT,
  CHAT_SOCKET_JOIN_EVENT,
  CHAT_SOCKET_LEAVE_EVENT,
} from "@shared/chat";
import { formatDistanceToNow } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Search, 
  Hash, 
  Plus, 
  Users, 
  MessageCircle,
  Star,
  Bell,
  MoreHorizontal,
  User,
  X,
  ChevronDown,
  BellOff,
  Trash2,
  Lock,
  Loader2,
  FileText,
  Shield
} from "lucide-react";

interface Channel {
  id: string;
  mongoId?: string;
  name: string;
  description: string;
  unread?: number;
  isPinned?: boolean;
  type?: "public" | "private";
  members?: string[];
}

interface TeamMember {
  id: string;
  name: string;
  email: string;
  avatar: string;
  avatarUrl?: string;
  status: "online" | "offline" | "away" | "busy";
  position: string;
  lastSeen: string | null;
}

interface Conversation {
  recipientId: string;
  recipientName: string;
  recipientAvatar: string;
  recipientStatus: "online" | "offline" | "away" | "busy";
  lastMessage: string;
  timestamp: string;
  unread: number;
}

type ConversationType = "channel" | "dm";

type RealtimeMessage = Message & {
  type?: "channel" | "dm";
  conversationKey?: string;
  channelId?: string;
};

function dmOtherParticipantId(
  conversationKey: string,
  currentUserId: string
): string | null {
  const parts = conversationKey.split("-");
  if (parts.length < 2) return null;
  return parts[0] === currentUserId ? parts[1] : parts[0];
}

function channelMatchesMessage(channel: Channel, message: RealtimeMessage): boolean {
  const messageChannelId = message.channelId?.toString();
  if (!messageChannelId) return false;
  return channel.id === messageChannelId || channel.mongoId === messageChannelId;
}

function findChannelForMessage(channels: Channel[], message: RealtimeMessage): Channel | undefined {
  return channels.find((channel) => channelMatchesMessage(channel, message));
}

function buildChatRoomId(
  organizationId: string | undefined,
  conversationType: ConversationType,
  userId: string,
  channelId: string,
  recipientId: string | null
): string | null {
  if (!organizationId) return null;
  return resolveOrgChatRoomId(
    organizationId,
    conversationType,
    userId,
    channelId,
    recipientId
  );
}

/** Optimistic socket relay — server REST also broadcasts (CHAT-P1-001). */
function emitTeamChatRoom(
  event: "chat-message" | "message:edit" | "message:reaction",
  message: Message,
  emitFn: (event: string, data: unknown) => void,
  user: { id: string; organizationId?: string } | null,
  conversationType: ConversationType,
  channelId: string,
  recipientId: string | null
) {
  if (!user?.organizationId) return;
  const roomId = buildChatRoomId(
    user.organizationId,
    conversationType,
    user.id,
    channelId,
    recipientId
  );
  if (!roomId) return;
  if (event === "chat-message") {
    emitFn("chat-message", { roomId, message });
  } else {
    emitFn(event, { roomId, message });
  }
}

// --- Web Audio notification sound (no external file needed) ---
function playNotificationSound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.4);
  } catch (_) { /* AudioContext may be unavailable in some environments */ }
}

export default function Chat() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { on, off, emit, isConnected } = useSocket();
  const [searchParams] = useSearchParams();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [chatSidebarLoaded, setChatSidebarLoaded] = useState(false);
  
  // Active conversation state
  const [conversationType, setConversationType] = useState<ConversationType>("channel");
  const [selectedChannelId, setSelectedChannelId] = useState("general");
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(null);
  const [selectedRecipient, setSelectedRecipient] = useState<{ name: string; avatar: string; status: string } | null>(null);
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [oldestMessageId, setOldestMessageId] = useState<string | null>(null);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showOfflineUsers, setShowOfflineUsers] = useState(false);
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelDesc, setNewChannelDesc] = useState("");
  const [isPrivateChannel, setIsPrivateChannel] = useState(false);
  const [isCreatingChannel, setIsCreatingChannel] = useState(false);
  const [channelToDelete, setChannelToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeletingChannel, setIsDeletingChannel] = useState(false);
  const [muteAll, setMuteAll] = useState(false);
  const [dmNotify, setDmNotify] = useState(true);
  const [mentionNotify, setMentionNotify] = useState(true);
  const [allMsgNotify, setAllMsgNotify] = useState(false);

  // Typing & editing state
  const [typingUsers, setTypingUsers] = useState<{ userId: string; userName: string }[]>([]);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const typingTimeoutsRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const messagesFetchGenRef = useRef(0);
  const conversationScopeRef = useRef("");
  const channelsRef = useRef<Channel[]>([]);
  channelsRef.current = channels;
  
  const { toast } = useToast();

  // Handle URL params for opening DM from Teams page
  useEffect(() => {
    const recipientId = searchParams.get("dm");
    if (recipientId) {
      setConversationType("dm");
      setSelectedRecipientId(recipientId);
    }
  }, [searchParams]);

  // Fetch channels, team members, and conversations on mount
  useEffect(() => {
    void (async () => {
      try {
        await Promise.all([fetchChannels(), fetchTeamMembers(), fetchConversations()]);
      } finally {
        setChatSidebarLoaded(true);
      }
    })();

    const handleStatusChange = ({ userId, status }: { userId: string, status: "online" | "offline" }) => {
      console.log(`📡 Status changed for ${userId}: ${status}`);
      setTeamMembers(prev => prev.map(m => m.id === userId ? { ...m, status } : m));
      setConversations(prev => prev.map(c => c.recipientId === userId ? { ...c, recipientStatus: status } : c));
    };

    const handleInitialState = ({ onlineUsers }: { onlineUsers: string[] }) => {
      console.log(`📡 Initial presence state received:`, onlineUsers);
      setTeamMembers(prev => prev.map(m => ({
        ...m,
        status: onlineUsers.includes(m.id) ? "online" : "offline"
      })));
      setConversations(prev => prev.map(c => ({
        ...c,
        recipientStatus: onlineUsers.includes(c.recipientId) ? "online" : "offline"
      })));
    };

    const handleChannelCreated = ({ channel }: { channel: any }) => {
      // For private channels, only add if the current user is a member
      if (channel.type === "private" && !channel.members?.includes(user?.id)) {
        return;
      }
      const channelData: Channel = { 
        id: channel.id || channel.slug, 
        name: channel.name, 
        description: channel.description || "", 
        isPinned: channel.isPinned, 
        unread: 0, 
        type: channel.type, 
        members: channel.members 
      };
      setChannels(prev => prev.find(c => c.id === channelData.id) ? prev : [...prev, channelData]);
    };

    const handleChannelDeleted = ({ channelId }: { channelId: string }) => {
      setChannels(prev => prev.filter(c => c.id !== channelId));
      if (selectedChannelId === channelId) {
        handleSelectChannel("general");
      }
    };

    on("user:status-changed", handleStatusChange);
    on("presence:initial-state", handleInitialState);
    on("channel:created", handleChannelCreated);
    on("channel:deleted", handleChannelDeleted);

    if (isConnected) {
      emit("presence:sync");
    }

    return () => {
      off("user:status-changed", handleStatusChange);
      off("presence:initial-state", handleInitialState);
      off("channel:created", handleChannelCreated);
      off("channel:deleted", handleChannelDeleted);
    };
  }, [on, off, emit, isConnected, selectedChannelId]);

  const fetchTeamMembers = async () => {
    try {
      const response = await authFetch("/api/team-members");
      const data = await response.json();
      setTeamMembers(data.members || []);
    } catch (error) {
      console.error("Failed to fetch team members", error);
    }
  };

  // Refresh presence after reconnect (server clears presence on transport drop).
  useEffect(() => {
    if (!isConnected) return;
    emit("presence:sync");
    void fetchTeamMembers();
  }, [isConnected, emit]);

  useEffect(() => {
    const handleChannelUnread = ({
      channelId,
      unread,
    }: {
      channelId: string;
      unread: number;
    }) => {
      setChannels((prev) =>
        prev.map((channel) =>
          channel.id === channelId ? { ...channel, unread } : channel
        )
      );
    };

    on("chat:channel-unread", handleChannelUnread);
    return () => off("chat:channel-unread", handleChannelUnread);
  }, [on, off]);

  // Live DM preview / unread bumps for conversations list (sidebar list inside Chat)
  useEffect(() => {
    const handleDmPreview = ({
      recipientId,
      lastMessage,
      timestamp,
      unread,
    }: {
      recipientId: string;
      lastMessage: string;
      timestamp: string;
      unread?: number;
    }) => {
      const isOpen =
        conversationType === "dm" && selectedRecipientId === recipientId;

      setConversations((prev) => {
        const existing = prev.find((c) => c.recipientId === recipientId);
        if (!existing) {
          // Unknown conversation — refresh from server
          void fetchConversations();
          return prev;
        }
        return prev
          .map((c) =>
            c.recipientId === recipientId
              ? {
                  ...c,
                  lastMessage,
                  timestamp,
                  unread: isOpen
                    ? 0
                    : typeof unread === "number"
                      ? unread
                      : (c.unread || 0) + 1,
                }
              : c
          )
          .sort(
            (a, b) =>
              new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          );
      });
    };

    on("chat:dm-preview", handleDmPreview);
    return () => off("chat:dm-preview", handleDmPreview);
  }, [on, off, conversationType, selectedRecipientId]);

  const buildMessagesUrl = useCallback(
    (opts?: { before?: string }) => {
      const params = new URLSearchParams();
      params.set("limit", String(CHAT_MESSAGES_DEFAULT_LIMIT));
      if (opts?.before) params.set("before", opts.before);
      if (conversationType === "dm" && selectedRecipientId) {
        params.set("recipientId", selectedRecipientId);
      } else {
        params.set("channelId", selectedChannelId);
      }
      return `/api/messages?${params.toString()}`;
    },
    [conversationType, selectedChannelId, selectedRecipientId]
  );

  const loadOlderMessages = useCallback(async () => {
    if (!hasMoreMessages || isLoadingOlder || !oldestMessageId || isLoading) return;
    const scopeAtStart = conversationScopeRef.current;
    setIsLoadingOlder(true);
    try {
      const response = await authFetch(buildMessagesUrl({ before: oldestMessageId }));
      if (scopeAtStart !== conversationScopeRef.current) return;
      if (!response.ok) throw new Error("Failed to load older messages");
      const data = await response.json();
      if (scopeAtStart !== conversationScopeRef.current) return;
      setHasMoreMessages(!!data.hasMore);
      setOldestMessageId(data.oldestMessageId ?? null);
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        const older = (data.messages || []).filter((m: Message) => !ids.has(m.id));
        return [...older, ...prev];
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load older messages",
      });
    } finally {
      setIsLoadingOlder(false);
    }
  }, [hasMoreMessages, isLoadingOlder, oldestMessageId, isLoading, buildMessagesUrl, toast]);

  const markChannelRead = useCallback(async (channelId: string) => {
    try {
      await authFetch(`/api/channels/${channelId}/read`, { method: "POST" });
      setChannels((prev) =>
        prev.map((channel) =>
          channel.id === channelId ? { ...channel, unread: 0 } : channel
        )
      );
    } catch {
      // Non-blocking — viewing the channel is still usable
    }
  }, []);

  // Fetch messages when conversation changes + listen for real-time events
  useEffect(() => {
    conversationScopeRef.current =
      conversationType === "dm"
        ? `dm:${selectedRecipientId ?? ""}`
        : `ch:${selectedChannelId}`;

    const controller = new AbortController();
    const fetchId = ++messagesFetchGenRef.current;

    setMessages([]);
    setHasMoreMessages(false);
    setOldestMessageId(null);
    setIsLoading(true);

    void (async () => {
      try {
        const response = await authFetch(buildMessagesUrl(), { signal: controller.signal });
        if (fetchId !== messagesFetchGenRef.current) return;

        if (!response.ok) throw new Error("Failed to fetch messages");

        const data = await response.json();
        if (fetchId !== messagesFetchGenRef.current) return;

        setMessages(data.messages || []);
        setHasMoreMessages(!!data.hasMore);
        setOldestMessageId(data.oldestMessageId ?? null);

        if (data.type === "channel" && conversationType === "channel") {
          setChannels((prev) =>
            prev.map((channel) =>
              channel.id === selectedChannelId ? { ...channel, unread: 0 } : channel
            )
          );
        }

        if (data.type === "dm" && data.recipientName) {
          setSelectedRecipient({
            name: data.recipientName,
            avatar: data.recipientAvatar,
            status: data.recipientStatus,
          });
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (fetchId !== messagesFetchGenRef.current) return;
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to fetch messages",
        });
      } finally {
        if (fetchId === messagesFetchGenRef.current) {
          setIsLoading(false);
        }
      }
    })();

    const roomId =
      user?.id != null && user.organizationId
        ? buildChatRoomId(
            user.organizationId,
            conversationType,
            user.id,
            selectedChannelId,
            selectedRecipientId
          )
        : null;

    if (user?.id && roomId) {
      emit(CHAT_SOCKET_JOIN_EVENT, {
        roomId,
        userId: user.id,
        organizationId: user.organizationId,
      });
    }

    // Clear any lingering typing users when switching conversations
    setTypingUsers([]);

    const handleNewMessage = (message: RealtimeMessage) => {
      if (message.type === "channel" && message.channelId && user?.id) {
        const channel = findChannelForMessage(channelsRef.current, message);
        const channelKey = channel?.id ?? message.channelId.toString();
        const isOpen =
          conversationType === "channel" &&
          (selectedChannelId === channelKey ||
            selectedChannelId === message.channelId.toString());

        if (!isOpen) {
          // Unread is updated by chat:channel-unread from the server — avoid double-counting.
          return;
        }
      }

      if (message.type === "dm" && message.conversationKey && user?.id) {
        const otherId = dmOtherParticipantId(message.conversationKey, user.id);
        if (!otherId) return;

        const isOpen =
          conversationType === "dm" && selectedRecipientId === otherId;

        if (!isOpen) {
          // Preview + unread are handled by chat:dm-preview — avoid double-counting.
          return;
        }
      }

      setMessages((prev) => {
        if (prev.find(m => m.id === message.id)) return prev;
        // Play notification sound for incoming messages from other users
        if (message.userId !== user?.id && !muteAll) {
          playNotificationSound();
        }
        return [...prev, message];
      });
      // Update lastMessage in conversations list for DMs
      if (conversationType === "dm" && selectedRecipientId) {
        setConversations(prev => prev.map(c =>
          c.recipientId === selectedRecipientId
            ? { ...c, lastMessage: message.content.slice(0, 50) || "📎", timestamp: message.timestamp, unread: 0 }
            : c
        ));
        // Viewing this DM live — mark read so sidebar badge stays accurate
        if (message.userId !== user?.id) {
          authFetch("/api/conversations/read", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ recipientId: selectedRecipientId }),
          }).catch(() => {});
        }
      }

      if (conversationType === "channel" && selectedChannelId && message.userId !== user?.id) {
        void markChannelRead(selectedChannelId);
      }
    };

    const handleTypingStart = ({ userId, userName }: { userId: string; userName: string }) => {
      if (userId === user?.id) return;
      // Clear any existing timeout for this user
      if (typingTimeoutsRef.current[userId]) clearTimeout(typingTimeoutsRef.current[userId]);
      setTypingUsers(prev => prev.find(u => u.userId === userId) ? prev : [...prev, { userId, userName }]);
      // Fallback if typing:stop is missed — keep slightly above sender idle (2s)
      typingTimeoutsRef.current[userId] = setTimeout(() => {
        setTypingUsers(prev => prev.filter(u => u.userId !== userId));
      }, 3500);
    };

    const handleTypingStop = ({ userId }: { userId: string }) => {
      if (typingTimeoutsRef.current[userId]) clearTimeout(typingTimeoutsRef.current[userId]);
      setTypingUsers(prev => prev.filter(u => u.userId !== userId));
    };


    const handleMessageEdit = ({ message }: { message: RealtimeMessage }) => {
      if (
        message.type === "dm" &&
        message.conversationKey &&
        user?.id &&
        conversationType === "dm" &&
        selectedRecipientId
      ) {
        const otherId = dmOtherParticipantId(message.conversationKey, user.id);
        if (otherId !== selectedRecipientId) return;
      }
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, ...message } : m));
    };

    const handleMessageReaction = ({ message }: { message: RealtimeMessage }) => {
      if (
        message.type === "dm" &&
        message.conversationKey &&
        user?.id &&
        conversationType === "dm" &&
        selectedRecipientId
      ) {
        const otherId = dmOtherParticipantId(message.conversationKey, user.id);
        if (otherId !== selectedRecipientId) return;
      }
      setMessages(prev => prev.map(m => m.id === message.id ? { ...m, reactions: message.reactions } : m));
    };

    on("chat-message", handleNewMessage);
    on("typing:start", handleTypingStart);
    on("typing:stop", handleTypingStop);
    on("message:edit", handleMessageEdit);
    on("message:reaction", handleMessageReaction);

    return () => {
      controller.abort();
      off("chat-message", handleNewMessage);
      off("typing:start", handleTypingStart);
      off("typing:stop", handleTypingStop);
      off("message:edit", handleMessageEdit);
      off("message:reaction", handleMessageReaction);
      if (user?.id && roomId) {
        emit(CHAT_SOCKET_LEAVE_EVENT, { roomId, userId: user.id });
      }
    };
  }, [conversationType, selectedChannelId, selectedRecipientId, user?.id, user?.organizationId, on, off, emit, muteAll, buildMessagesUrl, toast, markChannelRead]);

  // Update recipient info when selectedRecipientId changes
  useEffect(() => {
    if (selectedRecipientId && teamMembers.length > 0) {
      const member = teamMembers.find(m => m.id === selectedRecipientId);
      if (member) {
        setSelectedRecipient({
          name: member.name,
          avatar: member.avatar,
          status: member.status,
        });
      }
    }
  }, [selectedRecipientId, teamMembers]);

  const fetchChannels = async () => {
    try {
      const response = await authFetch("/api/channels");
      const data = await response.json();
      setChannels(data.channels || []);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to fetch channels",
      });
    }
  };

  const fetchConversations = async () => {
    try {
      const response = await authFetch("/api/conversations");
      const data = await response.json();
      setConversations(data.conversations || []);
    } catch (error) {
      console.error("Failed to fetch conversations", error);
    }
  };

  const handleSendMessage = async (
    content: string,
    attachments?: File[]
  ) => {
    if (editingMessage) {
      // Edit mode
      await handleConfirmEdit(content);
      return;
    }
    try {
      const uploadedAttachments = [];
      
      if (attachments && attachments.length > 0) {
        for (const file of attachments) {
          const uploadData = await uploadOrgFile(file, {
            source: "chat",
            queryClient,
            userId: user?.id,
          });
          uploadedAttachments.push({
            type: uploadData.type || (file.type.startsWith("image") ? "image" : (file.type.startsWith("audio") ? "audio" : "video")),
            url: uploadData.url,
            name: uploadData.name || file.name,
          });
        }
      }

      const body: { content: string; channelId?: string; recipientId?: string; attachments?: any[] } = {
        content,
        attachments: uploadedAttachments,
      };

      if (conversationType === "dm" && selectedRecipientId) {
        body.recipientId = selectedRecipientId;
      } else {
        body.channelId = selectedChannelId;
      }

      const response = await authFetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        const message =
          (err as { error?: string }).error ||
          (response.status === 429
            ? "Too many messages sent. Please wait before sending again."
            : "Failed to send message");
        throw new Error(message);
      }

      const newMessage = await response.json();
      emitTeamChatRoom(
        "chat-message",
        newMessage,
        emit,
        user,
        conversationType,
        selectedChannelId,
        selectedRecipientId
      );
      setMessages((prev) => prev.find(m => m.id === newMessage.id) ? prev : [...prev, newMessage]);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send message",
      });
    }
  };

  const handleConfirmEdit = async (newContent: string) => {
    if (!editingMessage) return;
    try {
      const response = await authFetch(`/api/messages/${editingMessage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newContent }),
      });
      if (!response.ok) throw new Error("Failed to edit message");
      const updated = await response.json();
      setMessages(prev => prev.map(m => m.id === updated.id ? { ...m, ...updated } : m));
      emitTeamChatRoom(
        "message:edit",
        updated,
        emit,
        user,
        conversationType,
        selectedChannelId,
        selectedRecipientId
      );
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: "Failed to edit message" });
    } finally {
      setEditingMessage(null);
    }
  };


  const handleReactToMessage = async (messageId: string, emoji: string) => {
    console.log(`[Chat] Reacting to ${messageId} with ${emoji}`);
    try {
      const response = await authFetch(`/api/messages/${messageId}/reaction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error(`[Chat] Reaction API error:`, errorData);
        throw new Error("Failed to add reaction");
      }
      const updatedMessage = await response.json();
      console.log(`[Chat] Reaction successful, updated message:`, updatedMessage);
      setMessages(prev => prev.map(m => m.id === updatedMessage.id ? { ...m, reactions: updatedMessage.reactions } : m));
      emitTeamChatRoom(
        "message:reaction",
        updatedMessage,
        emit,
        user,
        conversationType,
        selectedChannelId,
        selectedRecipientId
      );
    } catch (e) {
      console.error(`[Chat] Catch handleReactToMessage error:`, e);
      toast({ variant: "destructive", title: "Error", description: "Failed to react" });
    }
  };

  const handleCreateChannel = async () => {
    if (!newChannelName.trim() || isCreatingChannel) return;
    try {
      setIsCreatingChannel(true);
      const response = await authFetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          name: newChannelName, 
          description: newChannelDesc,
          type: isPrivateChannel ? "private" : "public"
        }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to create channel");
      }
      const channel = await response.json();
      const channelData: Channel = { id: channel.id || channel.slug, name: channel.name, description: channel.description || "", isPinned: channel.isPinned, unread: 0, type: channel.type, members: channel.members };
      setChannels(prev => [...prev, channelData]);
      // Broadcast to other org members
      if (user?.organizationId) emit("channel:created", { orgRoom: `org-${user.organizationId}`, channel: channelData });
      toast({ title: "Channel Created", description: `#${channelData.name} has been created` });
      setNewChannelName("");
      setNewChannelDesc("");
      setIsPrivateChannel(false);
      setShowNewChannel(false);
      handleSelectChannel(channelData.id);
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: e instanceof Error ? e.message : "Failed to create channel" });
    } finally {
      setIsCreatingChannel(false);
    }
  };

  const confirmDeleteChannel = async () => {
    if (!channelToDelete) return;
    const { id: channelId, name: channelName } = channelToDelete;
    if (channelId === "general") return;

    setIsDeletingChannel(true);
    try {
      const response = await authFetch(`/api/channels/${channelId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete channel");
      }

      setChannels(prev => prev.filter(c => c.id !== channelId));

      if (selectedChannelId === channelId) {
        handleSelectChannel("general");
      }

      toast({ title: "Channel Deleted", description: `#${channelName} has been removed` });

      if (user?.organizationId) {
        emit("channel:deleted", { orgRoom: `org-${user.organizationId}`, channelId });
      }

      setChannelToDelete(null);
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Error",
        description: e instanceof Error ? e.message : "Failed to delete channel",
      });
    } finally {
      setIsDeletingChannel(false);
    }
  };
 
  const handleAddMembers = async (memberIds: string[]) => {
    if (!selectedChannelId || !selectedChannel) return;
    try {
      const response = await authFetch(`/api/channels/${selectedChannelId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberIds: Array.from(new Set([...(selectedChannel.members || []), ...memberIds])) }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to add members");
      }
      const data = await response.json();
      
      setChannels(prev => prev.map(c => 
        c.id === selectedChannelId ? { ...c, members: data.channel.members } : c
      ));

      toast({ title: "Members Added", description: "Successfully updated channel members" });
    } catch (e) {
      toast({ 
        variant: "destructive", 
        title: "Error", 
        description: e instanceof Error ? e.message : "Failed to add members" 
      });
    }
  };

  // Typing callbacks passed to ChatWindow/MessageInput
  const handleTypingStart = useCallback(() => {
    if (!user?.id || !user.organizationId) return;
    const roomId = buildChatRoomId(
      user.organizationId,
      conversationType,
      user.id,
      selectedChannelId,
      selectedRecipientId
    );
    if (!roomId) return;
    emit("typing:start", {
      roomId,
      userId: user.id,
      userName:
        `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
        user.email ||
        "Someone",
    });
  }, [conversationType, selectedChannelId, selectedRecipientId, user, emit]);

  const handleTypingStop = useCallback(() => {
    if (!user?.id || !user.organizationId) return;
    const roomId = buildChatRoomId(
      user.organizationId,
      conversationType,
      user.id,
      selectedChannelId,
      selectedRecipientId
    );
    if (!roomId) return;
    emit("typing:stop", { roomId, userId: user.id });
  }, [conversationType, selectedChannelId, selectedRecipientId, user, emit]);

  const handleSelectChannel = (channelId: string) => {
    setConversationType("channel");
    setSelectedChannelId(channelId);
    setSelectedRecipientId(null);
    setSelectedRecipient(null);
    setChannels((prev) =>
      prev.map((channel) =>
        channel.id === channelId ? { ...channel, unread: 0 } : channel
      )
    );
    void markChannelRead(channelId);
  };

  const handleStartNewDm = (member: TeamMember) => {
    setConversationType("dm");
    setSelectedRecipientId(member.id);
    setSelectedRecipient({
      name: member.name,
      avatar: member.avatar,
      status: member.status,
    });
    setConversations((prev) =>
      prev.map((c) => (c.recipientId === member.id ? { ...c, unread: 0 } : c))
    );
  };

  const selectedChannel = (channels || []).find((c) => c.id === selectedChannelId);
  const filteredChannels = (channels || []).filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const conversationByRecipientId = useMemo(() => {
    const map = new Map<string, Conversation>();
    for (const conversation of conversations) {
      map.set(conversation.recipientId, conversation);
    }
    return map;
  }, [conversations]);

  const isPeopleSearch = searchQuery.trim().length > 0;
  const peopleQuery = searchQuery.trim().toLowerCase();

  const otherMembers = useMemo(
    () => teamMembers.filter((member) => member.id !== user?.id),
    [teamMembers, user?.id]
  );

  const statusRank = (status: TeamMember["status"]) =>
    ({ online: 0, away: 1, busy: 2, offline: 3 }[status] ?? 3);

  const sortByStatusThenName = (a: TeamMember, b: TeamMember) => {
    const byStatus = statusRank(a.status) - statusRank(b.status);
    if (byStatus !== 0) return byStatus;
    return a.name.localeCompare(b.name);
  };

  const getMemberLastActiveMs = useCallback((member: TeamMember) => {
    if (!member.lastSeen) return 0;
    const ms = new Date(member.lastSeen).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }, []);

  const activeSidebarPeople = useMemo(() => {
    if (isPeopleSearch) return [];
    return otherMembers
      .filter((member) => member.status !== "offline")
      .sort(sortByStatusThenName);
  }, [otherMembers, isPeopleSearch]);

  const searchedPeople = useMemo(() => {
    if (!isPeopleSearch) return [];
    return otherMembers
      .filter(
        (member) =>
          member.name.toLowerCase().includes(peopleQuery) ||
          member.email.toLowerCase().includes(peopleQuery)
      )
      .sort(sortByStatusThenName);
  }, [otherMembers, isPeopleSearch, peopleQuery]);

  const searchedOnlinePeople = searchedPeople.filter((member) => member.status !== "offline");
  const searchedOfflinePeople = searchedPeople.filter((member) => member.status === "offline");

  const totalOfflineCount = useMemo(
    () => otherMembers.filter((member) => member.status === "offline").length,
    [otherMembers]
  );

  const recentOfflineUsers = useMemo(() => {
    if (isPeopleSearch) return [];
    return otherMembers
      .filter((member) => member.status === "offline" && getMemberLastActiveMs(member) > 0)
      .sort((a, b) => getMemberLastActiveMs(b) - getMemberLastActiveMs(a))
      .slice(0, 10);
  }, [otherMembers, isPeopleSearch, getMemberLastActiveMs]);

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "online": return "Online";
      case "away": return "Away";
      case "busy": return "Busy";
      default: return "Offline";
    }
  };

  const formatLastActive = (member: TeamMember) => {
    const lastActiveMs = getMemberLastActiveMs(member);
    if (!lastActiveMs) return undefined;
    return formatDistanceToNow(new Date(lastActiveMs), { addSuffix: true });
  };

  const renderSidebarPerson = (
    member: TeamMember,
    options?: { showLastActive?: boolean }
  ) => (
    <TeamMemberSidebarButton
      key={member.id}
      member={member}
      conversation={conversationByRecipientId.get(member.id)}
      isSelected={conversationType === "dm" && selectedRecipientId === member.id}
      onClick={() => handleStartNewDm(member)}
      getStatusBgColor={getStatusBgColor}
      getStatusLabel={getStatusLabel}
      showStatusLabel={isPeopleSearch}
      showLastActive={options?.showLastActive}
      lastActiveLabel={options?.showLastActive ? formatLastActive(member) : undefined}
    />
  );

  // Get chat header name
  const getChatName = () => {
    if (conversationType === "dm" && selectedRecipient) {
      return selectedRecipient.name;
    }
    return selectedChannel ? `#${selectedChannel.name}` : "General Chat";
  };

  const getStatusBgColor = (status: string) => {
    switch (status) {
      case "online": return "bg-emerald-500";
      case "away": return "bg-amber-500";
      case "busy": return "bg-rose-500";
      default: return "bg-muted-foreground/40";
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "online": return "text-emerald-500";
      case "away": return "text-amber-500";
      case "busy": return "text-rose-500";
      default: return "text-muted-foreground";
    }
  };

  const isChatEmpty =
    chatSidebarLoaded && channels.length === 0 && conversations.length === 0;

  return (
    <MainLayout lockContentScroll>
      <div className="relative flex h-full min-h-0 flex-col overflow-hidden p-4 lg:p-6">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.3)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.3)_1px,transparent_1px)] bg-[size:48px_48px]" />
        <div className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-1 min-h-0 flex-col overflow-hidden" data-tour="chat-main">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 shrink-0"
        >
          <div>
            <h2 className="flex items-center gap-3 text-2xl font-bold text-foreground md:text-3xl">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                <MessageCircle className="text-primary" size={20} />
              </div>
              Team Chat
            </h2>
            <p className="mt-1 text-muted-foreground">
              Collaborate with your team in real-time
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* <Button 
              variant="outline" 
              size="icon"
              className="border-border/60 hover:bg-muted"
              onClick={() => setShowNotifications(true)}
            >
              <Bell size={18} />
            </Button> */}
            <Button
              variant="outline"
              size="icon"
              className="border-border/60 hover:bg-muted"
              onClick={() => setShowMembers(true)}
            >
              <Users size={18} />
            </Button>
            <Button
              className="bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95"
              onClick={() => setShowNewChannel(true)}
            >
              <Plus size={18} className="mr-2" />
              New Channel
            </Button>
          </div>
        </motion.div>

        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] gap-6 overflow-hidden lg:grid-cols-4">
          {/* Sidebar */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-1 h-full min-h-0"
          >
            <Card className="flex h-full flex-col overflow-hidden border-border/40 bg-card/80 p-4 backdrop-blur-sm">
              <div className="relative mb-4 shrink-0">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  placeholder="Search people..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-border/60 bg-muted/30 pl-9"
                />
              </div>

              <div className="flex-1 overflow-y-auto pr-2 min-h-0">
                <div className="space-y-6">
                {/* Active Users / People Search */}
                <div>
                  <div className="mb-2 flex items-center justify-between px-2">
                    <div className="flex items-center gap-2">
                      <User size={14} className="text-primary" />
                      <span className="text-sm font-semibold uppercase text-muted-foreground">
                        {isPeopleSearch ? "People" : "Active Users"}
                      </span>
                    </div>
                    {!isPeopleSearch && activeSidebarPeople.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {activeSidebarPeople.length} online
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    {isPeopleSearch ? (
                      searchedPeople.length === 0 ? (
                        <p className="px-2 py-3 text-sm text-muted-foreground">No matching people</p>
                      ) : (
                        <>
                          {searchedOnlinePeople.length > 0 && (
                            <div className="space-y-1">
                              <p className="px-2 pt-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-600">
                                Online
                              </p>
                              {searchedOnlinePeople.map((member) => renderSidebarPerson(member))}
                            </div>
                          )}
                          {searchedOfflinePeople.length > 0 && (
                            <div className="space-y-1">
                              <p className="px-2 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                Offline
                              </p>
                              {searchedOfflinePeople.map((member) => renderSidebarPerson(member))}
                            </div>
                          )}
                        </>
                      )
                    ) : activeSidebarPeople.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-muted-foreground">No one is online right now</p>
                    ) : (
                      activeSidebarPeople.map((member) => renderSidebarPerson(member))
                    )}
                  </div>

                  {!isPeopleSearch && totalOfflineCount > 0 && (
                    <div className="mt-3 space-y-1">
                      <button
                        type="button"
                        onClick={() => setShowOfflineUsers((open) => !open)}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/50"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Offline ({totalOfflineCount})
                        </span>
                        <ChevronDown
                          size={14}
                          className={`text-muted-foreground transition-transform ${showOfflineUsers ? "rotate-180" : ""}`}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {showOfflineUsers && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-1 overflow-hidden"
                          >
                            {recentOfflineUsers.map((member) =>
                              renderSidebarPerson(member, { showLastActive: true })
                            )}
                            {recentOfflineUsers.length === 0 && (
                              <p className="px-2 py-2 text-sm text-muted-foreground">
                                Last seen times appear after users go offline
                              </p>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>

                {/* Pinned Channels */}
                <div>
                  <div className="flex items-center gap-2 mb-2 px-2">
                    <Star size={14} className="text-amber-500" />
                    <span className="text-sm font-semibold uppercase text-muted-foreground">
                      Pinned Channels
                    </span>
                  </div>
                  <div className="space-y-1">
                    {filteredChannels.filter(c => c.isPinned).map((channel) => (
                      <ChannelButton
                        key={channel.id}
                        channel={channel}
                        isSelected={conversationType === "channel" && selectedChannelId === channel.id}
                        onClick={() => handleSelectChannel(channel.id)}
                      />
                    ))}
                  </div>
                </div>

                {/* All Channels */}
                <div>
                  <div className="flex items-center justify-between mb-2 px-2">
                    <div className="flex items-center gap-2">
                      <Hash size={14} className="text-muted-foreground" />
                      <span className="text-sm font-semibold uppercase text-muted-foreground">
                        Channels
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      onClick={() => setShowNewChannel(true)}
                    >
                      <Plus size={14} />
                    </Button>
                  </div>
                  <AnimatePresence>
                    <div className="space-y-1">
                      {filteredChannels.filter(c => !c.isPinned).length === 0 && chatSidebarLoaded && (
                        <p className="px-2 py-3 text-sm text-muted-foreground">No channels yet</p>
                      )}
                      {filteredChannels.filter(c => !c.isPinned).map((channel, index) => (
                        <motion.div
                          key={channel.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.05 }}
                          className="group relative"
                        >
                          <ChannelButton
                            channel={channel}
                            isSelected={conversationType === "channel" && selectedChannelId === channel.id}
                            onClick={() => handleSelectChannel(channel.id)}
                          />
                          {channel.id !== "general" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="absolute right-2 top-1/2 size-6 -translate-y-1/2 p-0 opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                setChannelToDelete({ id: channel.id, name: channel.name });
                              }}
                            >
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  </AnimatePresence>
                </div>
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Chat Window */}
          <motion.div 
            className="lg:col-span-3 h-full min-h-0"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            {isChatEmpty ? (
              <Card className="flex h-full flex-col overflow-hidden border-border/40 bg-card/80 p-6 backdrop-blur-sm">
                <EmptyState
                  icon={MessageCircle}
                  title="Start team conversations"
                  description="Create a channel for project updates or invite teammates so everyone can collaborate in one place."
                  minHeight="min-h-[420px]"
                  actions={[
                    { label: "New Channel", onClick: () => setShowNewChannel(true) },
                    { label: "Invite team", to: "/teams", variant: "outline" },
                  ]}
                />
              </Card>
            ) : (
            <ChatWindow
              channelName={getChatName()}
              recipientInfo={conversationType === "dm" && selectedRecipient ? {
                name: selectedRecipient.name,
                avatar: selectedRecipient.avatar,
                status: selectedRecipient.status,
              } : undefined}
              messages={messages}
              currentUserId={user?.id || "current"}
              isLoading={isLoading}
              hasMoreMessages={hasMoreMessages}
              isLoadingOlder={isLoadingOlder}
              onLoadOlder={loadOlderMessages}
              onSendMessage={handleSendMessage}
              onTypingStart={handleTypingStart}
              onTypingStop={handleTypingStop}
              typingUsers={typingUsers}
              teamMembers={teamMembers}
              channelType={selectedChannel?.type}
              channelMembers={selectedChannel?.members}
              channelId={selectedChannelId}
              recipientId={selectedRecipientId ?? undefined}
              onAddMembers={handleAddMembers}
              onReact={handleReactToMessage}
              onEdit={(msg) => setEditingMessage(msg)}
              editingMessage={editingMessage || undefined}
              onCancelEdit={() => setEditingMessage(null)}
            />
            )}
          </motion.div>
        </div>
        </div>
      </div>

      {/* New Channel Dialog */}
      <Dialog open={showNewChannel} onOpenChange={setShowNewChannel}>
        <DialogContent className="gap-0 overflow-hidden border-border/40 p-0 shadow-[0_24px_60px_rgba(15,23,42,0.15)] sm:max-w-[560px]">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-primary/50 via-violet-500/25 to-emerald-500/30" />
          <div className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-lg bg-primary/[0.07] blur-3xl" />

          <DialogHeader className="relative space-y-0 border-b border-border/40 bg-card/80 p-6 text-left md:p-8">
            <div className="flex items-start gap-4">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-sm">
                <Hash className="size-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <DialogTitle className="text-xl font-extrabold tracking-tight text-foreground md:text-2xl">
                  Create new channel
                </DialogTitle>
                <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                  Create a space for your team to collaborate and share updates.
                </DialogDescription>
                {newChannelName.trim() && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-sm font-semibold text-primary">
                      <Hash className="size-3 shrink-0" />
                      {newChannelName.trim().replace(/^#/, "")}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-muted/50 px-2.5 py-0.5 text-sm font-semibold text-muted-foreground">
                      {isPrivateChannel ? (
                        <>
                          <Lock className="size-3 shrink-0" />
                          Private
                        </>
                      ) : (
                        <>
                          <Users className="size-3 shrink-0" />
                          Public
                        </>
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="custom-scrollbar max-h-[min(68vh,480px)] overflow-y-auto">
            <div className="space-y-8 p-6 md:p-8">
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Channel details
                  </h3>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="channel-name" className="text-sm font-semibold text-foreground">
                      Channel name
                    </Label>
                    <div className="relative">
                      <Hash className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="channel-name"
                        placeholder="e.g., project-updates"
                        value={newChannelName}
                        onChange={(e) => setNewChannelName(e.target.value)}
                        className="h-11 border-border/60 bg-muted/30 pl-9 focus-visible:ring-primary/30"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="channel-desc" className="text-sm font-semibold text-foreground">
                      Description <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <Textarea
                      id="channel-desc"
                      placeholder="What's this channel about?"
                      value={newChannelDesc}
                      onChange={(e) => setNewChannelDesc(e.target.value)}
                      className="min-h-[100px] resize-none border-border/60 bg-muted/30 focus-visible:ring-primary/30"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Shield className="size-4 text-primary" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                    Privacy
                  </h3>
                </div>
                <div className="flex items-center justify-between gap-4 rounded-lg border border-border/40 bg-muted/20 p-4 md:p-5">
                  <div className="min-w-0 space-y-1">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      {isPrivateChannel ? (
                        <Lock className="size-3.5 text-muted-foreground" />
                      ) : (
                        <Users className="size-3.5 text-muted-foreground" />
                      )}
                      Private channel
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Only invited members can access this channel.
                    </p>
                  </div>
                  <Switch
                    checked={isPrivateChannel}
                    onCheckedChange={setIsPrivateChannel}
                  />
                </div>
              </section>
            </div>
          </div>

          <DialogFooter className="border-t border-border/40 bg-muted/20 px-6 py-5 md:px-8">
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="hidden text-sm text-muted-foreground sm:block">
                {newChannelName.trim()
                  ? "Ready to create this channel for your team."
                  : "Channel name is required to continue."}
              </p>
              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowNewChannel(false)}
                  className="h-11 flex-1 border-border/60 px-6 font-semibold sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="h-11 min-w-[160px] flex-1 bg-primary px-8 font-bold text-primary-foreground shadow-lg shadow-primary/20 hover:bg-primary/95 sm:flex-none"
                  onClick={handleCreateChannel}
                  disabled={!newChannelName.trim() || isCreatingChannel}
                >
                  {isCreatingChannel ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : (
                    <Plus className="mr-2 size-4" />
                  )}
                  {isCreatingChannel ? "Creating..." : "Create channel"}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Notifications Dialog */}
      <Dialog open={showNotifications} onOpenChange={setShowNotifications}>
        <DialogContent className="border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell size={20} />
              Notification Settings
            </DialogTitle>
            <DialogDescription>
              Manage your chat notification preferences
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Mute All Notifications</Label>
                <p className="text-sm text-muted-foreground">Silence all chat notifications</p>
              </div>
              <Switch 
                checked={muteAll} 
                onCheckedChange={(checked) => {
                  setMuteAll(checked);
                  if (checked) {
                    setDmNotify(false);
                    setMentionNotify(false);
                    setAllMsgNotify(false);
                  }
                }} 
              />
            </div>
            <div className={`flex items-center justify-between ${muteAll ? 'opacity-50' : ''}`}>
              <div className="space-y-0.5">
                <Label>Direct Messages</Label>
                <p className="text-sm text-muted-foreground">Get notified for DMs</p>
              </div>
              <Switch 
                checked={dmNotify} 
                onCheckedChange={setDmNotify} 
                disabled={muteAll} 
              />
            </div>
            <div className={`flex items-center justify-between ${muteAll ? 'opacity-50' : ''}`}>
              <div className="space-y-0.5">
                <Label>Channel Mentions</Label>
                <p className="text-sm text-muted-foreground">Get notified when mentioned</p>
              </div>
              <Switch 
                checked={mentionNotify} 
                onCheckedChange={setMentionNotify} 
                disabled={muteAll} 
              />
            </div>
            <div className={`flex items-center justify-between ${muteAll ? 'opacity-50' : ''}`}>
              <div className="space-y-0.5">
                <Label>All Channel Messages</Label>
                <p className="text-sm text-muted-foreground">Get notified for all messages</p>
              </div>
              <Switch 
                checked={allMsgNotify} 
                onCheckedChange={setAllMsgNotify} 
                disabled={muteAll} 
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => {
              toast({
                title: muteAll ? "Notifications Muted" : "Settings Saved",
                description: muteAll ? "All notifications have been muted" : "Your notification preferences have been updated",
              });
              setShowNotifications(false);
            }}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Team Members Dialog */}
      <Dialog open={showMembers} onOpenChange={setShowMembers}>
        <DialogContent className="border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users size={20} />
              Team Members
            </DialogTitle>
            <DialogDescription>
              {teamMembers.length} members in this workspace
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4 max-h-80 overflow-y-auto">
            {teamMembers.map((member) => (
              <div 
                key={member.id}
                className="flex items-center justify-between rounded-lg p-3 transition-colors hover:bg-muted/30"
              >
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Avatar className="size-9">
                      <AvatarFallback className="bg-primary text-sm text-primary-foreground">
                        {member.avatar}
                      </AvatarFallback>
                    </Avatar>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card ${getStatusBgColor(member.status)} ${member.status === "online" ? "animate-pulse" : ""}`}
                    />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{member.name}</p>
                    <p className="text-sm text-muted-foreground">{member.position}</p>
                  </div>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    handleStartNewDm(member);
                    setShowMembers(false);
                  }}
                >
                  Message
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!channelToDelete}
        onOpenChange={(open) => {
          if (!open && !isDeletingChannel) setChannelToDelete(null);
        }}
      >
        <AlertDialogContent className="border-border/40 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete #{channelToDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              All messages in this channel will be permanently removed. Other team members will
              see the channel disappear from their sidebar. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingChannel}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isDeletingChannel}
              onClick={(e) => {
                e.preventDefault();
                void confirmDeleteChannel();
              }}
            >
              {isDeletingChannel ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Deleting…
                </>
              ) : (
                "Delete channel"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
}

// Team member sidebar button
function TeamMemberSidebarButton({
  member,
  conversation,
  isSelected,
  onClick,
  getStatusBgColor,
  getStatusLabel,
  showStatusLabel,
  showLastActive,
  lastActiveLabel,
}: {
  member: TeamMember;
  conversation?: Conversation;
  isSelected: boolean;
  onClick: () => void;
  getStatusBgColor: (status: string) => string;
  getStatusLabel: (status: string) => string;
  showStatusLabel?: boolean;
  showLastActive?: boolean;
  lastActiveLabel?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-all duration-200 ${
        isSelected
          ? "border border-primary/20 bg-primary/10 text-primary"
          : "text-foreground hover:bg-muted/50"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <div className="relative shrink-0">
          <Avatar className="size-7">
            <AvatarFallback className="bg-primary text-sm text-primary-foreground">
              {member.avatar}
            </AvatarFallback>
          </Avatar>
          <span
            className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card ${getStatusBgColor(member.status)} ${member.status === "online" ? "animate-pulse" : ""}`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <span className="block truncate font-medium">{member.name}</span>
          {conversation?.lastMessage ? (
            <span className="block truncate text-sm text-muted-foreground">
              {conversation.lastMessage}
            </span>
          ) : (
            <span className="block truncate text-sm text-muted-foreground">
              {member.position}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {showLastActive && lastActiveLabel && (
          <span className="text-xs text-muted-foreground">{lastActiveLabel}</span>
        )}
        {showStatusLabel && (
          <span className="text-xs text-muted-foreground">{getStatusLabel(member.status)}</span>
        )}
        {(conversation?.unread ?? 0) > 0 && (
          <span className="rounded-full bg-primary px-2 py-0.5 text-sm font-bold text-primary-foreground">
            {conversation!.unread}
          </span>
        )}
      </div>
    </button>
  );
}

// Channel Button Component
function ChannelButton({ 
  channel, 
  isSelected, 
  onClick 
}: { 
  channel: Channel; 
  isSelected: boolean; 
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left transition-all duration-200 ${
        isSelected
          ? "border border-primary/20 bg-primary/10 text-primary"
          : "text-foreground hover:bg-muted/50"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        {channel.type === "private" ? (
          <Lock size={16} className={isSelected ? "text-primary" : "text-muted-foreground"} />
        ) : (
          <Hash size={16} className={isSelected ? "text-primary" : "text-muted-foreground"} />
        )}
        <span className="truncate font-medium">{channel.name}</span>
      </div>
      <div className="flex items-center gap-2">
        {(channel.unread ?? 0) > 0 && (
          <span className="rounded-full bg-primary px-2 py-0.5 text-sm font-bold text-primary-foreground">
            {channel.unread}
          </span>
        )}
        <MoreHorizontal
          size={14}
          className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
        />
      </div>
    </button>
  );
}
