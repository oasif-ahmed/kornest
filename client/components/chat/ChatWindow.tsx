import { useState, useEffect, useRef } from "react";
import { MessageList, Message } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { Hash, Lock, MoreVertical, Users, Search, Circle, X, Download, UserPlus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { motion, AnimatePresence } from "framer-motion";
import { authFetch } from "@/lib/api";
import { CHAT_SEARCH_MIN_LENGTH } from "@shared/chat";

interface RecipientInfo {
  name: string;
  avatar: string;
  status: string;
}

interface TeamMember {
  id: string;
  name: string;
  avatar: string;
  status: string;
  position: string;
  [key: string]: any;
}

interface ChatWindowProps {
  channelName?: string;
  recipientInfo?: RecipientInfo;
  messages: Message[];
  currentUserId: string;
  isLoading?: boolean;
  hasMoreMessages?: boolean;
  isLoadingOlder?: boolean;
  onLoadOlder?: () => void;
  onSendMessage?: (content: string, attachments?: File[]) => Promise<void>;
  onTypingStart?: () => void;
  onTypingStop?: () => void;
  typingUsers?: { userId: string; userName: string }[];
  teamMembers?: TeamMember[];
  onReact?: (messageId: string, emoji: string) => void;
  onEdit?: (message: Message) => void;
  editingMessage?: Message;
  onCancelEdit?: () => void;
  channelType?: "public" | "private";
  channelMembers?: string[];
  channelId?: string;
  recipientId?: string;
  onAddMembers?: (memberIds: string[]) => Promise<void>;
}

export function ChatWindow({
  channelName = "General Chat",
  recipientInfo,
  messages,
  currentUserId,
  isLoading,
  hasMoreMessages,
  isLoadingOlder,
  onLoadOlder,
  onSendMessage,
  onTypingStart,
  onTypingStop,
  typingUsers = [],
  teamMembers = [],
  onReact,
  onEdit,
  editingMessage,
  onCancelEdit,
  channelType,
  channelMembers,
  channelId,
  recipientId,
  onAddMembers,
}: ChatWindowProps) {
  const { toast } = useToast();
  const [isSending, setIsSending] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Message[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const searchRequestRef = useRef(0);
  const [showMembers, setShowMembers] = useState(false);
  const [showAddPeople, setShowAddPeople] = useState(false);
  const [selectedPeopleToAdd, setSelectedPeopleToAdd] = useState<string[]>([]);

  const isDm = !!recipientInfo;
  const isPrivate = channelType === "private";
  const currentMembers = isPrivate
    ? teamMembers.filter(m => (channelMembers || []).includes(m.id))
    : teamMembers;
  const availablePeople = isPrivate 
    ? teamMembers.filter(m => !(channelMembers || []).includes(m.id))
    : [];

  const handleAddPeople = async () => {
    if (!onAddMembers) return;
    try {
      await onAddMembers(selectedPeopleToAdd);
      toast({
        title: "Members Added",
        description: `${selectedPeopleToAdd.length} member${selectedPeopleToAdd.length !== 1 ? "s" : ""} added to ${channelName}`,
      });
    } finally {
      setSelectedPeopleToAdd([]);
      setShowAddPeople(false);
    }
  };

  const togglePersonSelection = (personId: string) => {
    setSelectedPeopleToAdd((prev) =>
      prev.includes(personId)
        ? prev.filter((id) => id !== personId)
        : [...prev, personId]
    );
  };

  const handleSendMessage = async (content: string, attachments?: File[]) => {
    if (!onSendMessage) return;

    try {
      setIsSending(true);
      await onSendMessage(content, attachments);
    } finally {
      setIsSending(false);
    }
  };

  const handleExportChat = () => {
    const exportLabel = isDm
      ? recipientInfo?.name || "dm"
      : channelName.replace(/^#/, "");
    const chatContent = messages
      .map(
        (m) =>
          `[${new Date(m.timestamp).toLocaleString()}] ${m.userName}: ${m.content}`
      )
      .join("\n");
    const blob = new Blob([chatContent], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-${exportLabel.replace(/\s+/g, "-")}-${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({
      title: "Chat Exported",
      description: "Chat history downloaded as text file",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "online": return "text-green-500";
      case "away": return "text-yellow-500";
      case "busy": return "text-red-500";
      default: return "text-muted-foreground";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "online": return "Online";
      case "away": return "Away";
      case "busy": return "Busy";
      default: return "Offline";
    }
  };

  const isSearchActive =
    showSearch && searchQuery.trim().length >= CHAT_SEARCH_MIN_LENGTH;

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!showSearch || trimmed.length < CHAT_SEARCH_MIN_LENGTH) {
      setSearchResults([]);
      setSearchHasMore(false);
      setIsSearching(false);
      return;
    }

    const requestId = ++searchRequestRef.current;
    setIsSearching(true);

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const params = new URLSearchParams();
          params.set("q", trimmed);
          if (recipientId) {
            params.set("recipientId", recipientId);
          } else {
            params.set("channelId", channelId || "general");
          }

          const response = await authFetch(`/api/messages?${params.toString()}`);
          if (requestId !== searchRequestRef.current) return;
          if (!response.ok) throw new Error("Search failed");

          const data = await response.json();
          if (requestId !== searchRequestRef.current) return;

          setSearchResults(data.messages || []);
          setSearchHasMore(!!data.hasMore);
        } catch {
          if (requestId !== searchRequestRef.current) return;
          setSearchResults([]);
          setSearchHasMore(false);
          toast({
            variant: "destructive",
            title: "Search failed",
            description: "Could not search message history.",
          });
        } finally {
          if (requestId === searchRequestRef.current) {
            setIsSearching(false);
          }
        }
      })();
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchQuery, showSearch, channelId, recipientId, toast]);

  const displayedMessages = isSearchActive ? searchResults : messages;

  return (
    <Card className="flex h-full flex-col overflow-hidden border-border/40 bg-card/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="shrink-0 border-b border-border/40 bg-muted/30 px-6 py-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {isDm ? (
              // DM Header - Show recipient avatar
              <div className="relative">
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="bg-primary font-semibold text-primary-foreground">
                    {recipientInfo.avatar}
                  </AvatarFallback>
                </Avatar>
                <Circle 
                  size={10} 
                  className={`absolute -bottom-0.5 -right-0.5 fill-current ${getStatusColor(recipientInfo.status)}`} 
                />
              </div>
            ) : (
              // Channel Header - Show hash icon
              <div className="flex size-10 items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
                {channelType === "private" ? (
                  <Lock className="text-primary" size={18} />
                ) : (
                  <Hash className="text-primary" size={18} />
                )}
              </div>
            )}
            <div>
              <h2 className="flex items-center gap-2 font-semibold text-foreground">
                {channelName}
                {!isDm && channelType === "private" && (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                    Private
                  </span>
                )}
                {!isDm && channelType !== "private" && (
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Public
                  </span>
                )}
              </h2>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                {isDm ? (
                  <>
                    <span className={`w-2 h-2 rounded-lg ${
                      recipientInfo.status === "online" ? "bg-emerald-500 animate-pulse" :
                      recipientInfo.status === "away" ? "bg-yellow-500" :
                      recipientInfo.status === "busy" ? "bg-red-500" :
                      "bg-muted-foreground/40"
                    }`}></span>
                    {getStatusText(recipientInfo.status)}
                  </>
                ) : (
                  <button 
                    onClick={() => setShowMembers(true)}
                    className="flex cursor-pointer items-center gap-2 rounded-full px-2 py-0.5 transition-colors hover:bg-muted/50"
                  >
                    <Users size={14} className="text-muted-foreground" />
                    <span>{currentMembers.length} members</span>
                    <span className="text-border">•</span>
                    <span>
                      {hasMoreMessages
                        ? `${messages.length}+ messages`
                        : `${messages.length} message${messages.length !== 1 ? "s" : ""}`}
                    </span>
                  </button>
                )}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className={`text-muted-foreground hover:text-foreground ${showSearch ? "bg-muted" : ""}`}
              onClick={() => setShowSearch(!showSearch)}
              title="Search messages"
            >
              <Search size={18} />
            </Button>
            {!isDm && (
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setShowMembers(true)}
                title="Channel members"
              >
                <Users size={18} />
              </Button>
            )}
            {!isDm && channelType === "private" && (
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setShowAddPeople(true)}
                title="Add people"
              >
                <UserPlus size={18} />
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-foreground"
                  title="More options"
                >
                  <MoreVertical size={18} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={handleExportChat}>
                  <Download size={16} className="mr-2" />
                  Export Chat
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Search Bar */}
        <AnimatePresence>
          {showSearch && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 border-t border-border/40 pt-3"
            >
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search in messages..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-9"
                  autoFocus
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery("")}
                    title="Clear search"
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {searchQuery && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {isSearching
                    ? "Searching full history…"
                    : `Found ${displayedMessages.length} matching message${displayedMessages.length !== 1 ? "s" : ""}${
                        searchHasMore ? " (showing first results)" : ""
                      }`}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <div className="flex-1 min-h-0 min-w-0 overflow-hidden flex flex-col">
        <MessageList
          messages={displayedMessages}
          currentUserId={currentUserId}
          isLoading={isLoading}
          isSearching={isSearchActive && isSearching}
          emptyState={isSearchActive ? "search" : "conversation"}
          hasMoreMessages={isSearchActive ? false : hasMoreMessages}
          isLoadingOlder={isSearchActive ? false : isLoadingOlder}
          onLoadOlder={isSearchActive ? undefined : onLoadOlder}
          typingUsers={isSearchActive ? [] : typingUsers}
          onReact={onReact}
          onEdit={onEdit}
        />
      </div>

      {/* Input */}
      <MessageInput
        onSendMessage={handleSendMessage}
        onTypingStart={onTypingStart}
        onTypingStop={onTypingStop}
        isLoading={isSending}
        editingContent={editingMessage?.content}
        onCancelEdit={onCancelEdit}
      />

      {/* Members Dialog */}
      <Dialog open={showMembers} onOpenChange={setShowMembers}>
        <DialogContent className="border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 w-full pr-4">
              <div className="flex items-center gap-2">
                <Users size={20} />
                Channel Members
              </div>
              {!isDm && channelType === "private" && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-8 border-primary/30 text-primary hover:bg-primary/5"
                  onClick={() => {
                    setShowMembers(false);
                    setShowAddPeople(true);
                  }}
                >
                  <UserPlus size={14} className="mr-2" />
                  Add Person
                </Button>
              )}
            </DialogTitle>
            <DialogDescription>
              {currentMembers.length} members in {channelName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4 max-h-80 overflow-y-auto">
            {currentMembers.map((member) => (
              <div 
                key={member.id}
                className="flex items-center justify-between rounded-lg p-3 transition-colors hover:bg-muted/30"
              >
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-primary text-sm text-primary-foreground">
                        {member.avatar}
                      </AvatarFallback>
                    </Avatar>
                    <Circle 
                      size={10} 
                      className={`absolute -bottom-0.5 -right-0.5 fill-current ${getStatusColor(member.status)}`} 
                    />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">{member.name}</p>
                    <p className="text-sm text-muted-foreground">{getStatusText(member.status)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add People Dialog */}
      <Dialog open={showAddPeople} onOpenChange={setShowAddPeople}>
        <DialogContent className="border-border/40 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus size={20} />
              Add People to {channelName}
            </DialogTitle>
            <DialogDescription>
              Select team members to add to this channel
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4 max-h-80 overflow-y-auto">
            {availablePeople.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                <Users size={40} className="mx-auto mb-3 opacity-50" />
                <p>All team members are already in this channel</p>
              </div>
            ) : (
              availablePeople.map((person) => (
                <div
                  key={person.id}
                  onClick={() => togglePersonSelection(person.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg p-3 transition-colors ${
                    selectedPeopleToAdd.includes(person.id)
                      ? "border border-primary/30 bg-primary/10"
                      : "hover:bg-muted/30"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="bg-primary text-sm text-primary-foreground">
                          {person.avatar}
                        </AvatarFallback>
                      </Avatar>
                      <Circle
                        size={10}
                        className={`absolute -bottom-0.5 -right-0.5 fill-current ${getStatusColor(person.status)}`}
                      />
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{person.name}</p>
                      <p className="text-sm text-muted-foreground">{getStatusText(person.status)}</p>
                    </div>
                  </div>
                  <Checkbox
                    checked={selectedPeopleToAdd.includes(person.id)}
                    onCheckedChange={() => togglePersonSelection(person.id)}
                  />
                </div>
              ))
            )}
          </div>
          {availablePeople.length > 0 && (
            <DialogFooter>
              <Button variant="outline" onClick={() => { setSelectedPeopleToAdd([]); setShowAddPeople(false); }}>
                Cancel
              </Button>
              <Button
                className="bg-primary text-primary-foreground hover:bg-primary/95"
                disabled={selectedPeopleToAdd.length === 0}
                onClick={handleAddPeople}
              >
                <UserPlus size={16} className="mr-2" />
                Add {selectedPeopleToAdd.length > 0 ? `${selectedPeopleToAdd.length} ` : ""}Member{selectedPeopleToAdd.length !== 1 ? "s" : ""}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
