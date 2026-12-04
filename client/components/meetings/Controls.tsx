import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  Shield,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  MessageSquare,
  Users,
  Phone,
  Settings,
  MoreVertical,
  Hand,
  Smile,
  Copy,
  Check,
  Circle,
  Square,
  Pause,
  Play,
  Film,
  Download,
  Upload,
  MousePointer2,
  Search,
  ChevronRight,
  Languages,
  Subtitles,
  ShieldCheck,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { SavedMeetingRecording } from "@/hooks/useRecording";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";

const EMOJI_CATEGORIES = {
  "Getting work done": ["✅", "👀", "🙌", "🙏", "➕", "👏", "💡", "🎯", "👋", "👍", "🎉", "1️⃣", "2️⃣", "3️⃣", "📢", "⚪", "🔵", "🔴"],
  "Smileys & people": ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "🥲", "☺️", "🙃", "🫠", "😉", "😊", "😇", "🥰", "😍", "🤩", "😘", "😗", "😚", "😙", "😋", "😛", "😜", "🤪", "😝", "🤑", "🤗", "🤭", "🤫", "🤔"]
};

const DEFAULT_RECENT_EMOJIS = ["🆗", "💯", "🙂", "❤️", "👍"];
const DEFAULT_REACTION_EMOJIS = ["❤️", "👍", "🎉", "😂", "😮", "😢"];

interface ControlsProps {
  onLeave: () => void;
  onToggleChat?: () => void;
  onToggleParticipants?: () => void;
  isChatOpen?: boolean;
  isParticipantsOpen?: boolean;
  meetingId?: string;
  // Real media control props
  isAudioEnabled?: boolean;
  isVideoEnabled?: boolean;
  isScreenSharing?: boolean;
  onToggleAudio?: () => void;
  onToggleVideo?: () => void;
  onToggleScreenShare?: () => void;
  isMediaLoading?: boolean;
  // Recording props
  isRecording?: boolean;
  isRecordingPaused?: boolean;
  recordingDuration?: number;
  onStartRecording?: () => void;
  onStopRecording?: () => void | Promise<SavedMeetingRecording | null | void>;
  onRecordingStopped?: (recording: SavedMeetingRecording) => void;
  onPauseRecording?: () => void;
  onResumeRecording?: () => void;
  onDownloadRecording?: (blobOverride?: Blob | null) => void;
  onUploadToYouTube?: () => void;
  hasRecordedBlob?: boolean;
  canRecord?: boolean;
  onToggleRecordings?: () => void;
  isRecordingsOpen?: boolean;
  recordingsCount?: number;
  // Remote control
  onRequestControl?: () => void;
  onReleaseControl?: () => void;
  remoteControlActive?: boolean;
  isControlling?: boolean;
  isBeingControlled?: boolean;
  controllerName?: string | null;
  hasPendingControlRequest?: boolean;
  onApproveControl?: () => void;
  onDenyControl?: () => void;
  pendingControllerName?: string | null;
  // Screen share awareness
  isSomeoneElseScreenSharing?: boolean;
  screenSharerName?: string | null;
  // Hand raise
  isHandRaised?: boolean;
  onToggleHand?: () => void;
  // Reaction
  onSendReaction?: (emoji: string) => void;
  // Settings
  onOpenSettings?: () => void;
  // Captions
  isCaptionsEnabled?: boolean;
  onToggleCaptions?: () => void;
  captionLanguage?: "en" | "bn" | "ar";
  onSetCaptionLanguage?: (lang: "en" | "bn" | "ar") => void;
}

export function Controls({
  onLeave,
  onToggleChat,
  onToggleParticipants,
  isChatOpen = false,
  isParticipantsOpen = false,
  meetingId,
  isAudioEnabled = true,
  isVideoEnabled = true,
  isScreenSharing = false,
  onToggleAudio,
  onToggleVideo,
  onToggleScreenShare,
  isMediaLoading = false,
  isRecording = false,
  isRecordingPaused = false,
  recordingDuration = 0,
  onStartRecording,
  onStopRecording,
  onRecordingStopped,
  onPauseRecording,
  onResumeRecording,
  onDownloadRecording,
  onUploadToYouTube,
  hasRecordedBlob = false,
  canRecord = true,
  onToggleRecordings,
  isRecordingsOpen = false,
  recordingsCount = 0,
  onRequestControl,
  onReleaseControl,
  remoteControlActive = false,
  isControlling = false,
  isBeingControlled = false,
  controllerName = null,
  hasPendingControlRequest = false,
  onApproveControl,
  onDenyControl,
  pendingControllerName = null,
  isSomeoneElseScreenSharing = false,
  screenSharerName = null,
  isHandRaised = false,
  onToggleHand,
  onSendReaction,
  onOpenSettings,
  isCaptionsEnabled = false,
  onToggleCaptions,
  captionLanguage = "en",
  onSetCaptionLanguage,
}: ControlsProps) {
  const [copied, setCopied] = useState(false);
  const [showRecordingDialog, setShowRecordingDialog] = useState(false);
  const [isStoppingRecording, setIsStoppingRecording] = useState(false);
  const [showControlRequestDialog, setShowControlRequestDialog] = useState(false);
  const [showIncomingControlRequest, setShowIncomingControlRequest] = useState(false);

  const [recentEmojis, setRecentEmojis] = useState(DEFAULT_RECENT_EMOJIS);
  const [isReactionExpanded, setIsReactionExpanded] = useState(false);
  const [searchEmojiQuery, setSearchEmojiQuery] = useState("");

  const handleSendReaction = (emoji: string) => {
    onSendReaction?.(emoji);
    setRecentEmojis(prev => {
      return [emoji, ...prev.filter(e => e !== emoji)].slice(0, 5);
    });
  };

  const filteredCategories = Object.entries(EMOJI_CATEGORIES).filter(([cat, _]) =>
    cat.toLowerCase().includes(searchEmojiQuery.toLowerCase())
  );

  // Show incoming control request dialog when there's a pending request
  useEffect(() => {
    if (hasPendingControlRequest) {
      setShowIncomingControlRequest(true);
    }
  }, [hasPendingControlRequest]);

  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCopyLink = async () => {
    const meetingLink = `${window.location.origin}/meetings/${meetingId}`;
    await navigator.clipboard.writeText(meetingLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const ControlButton = ({
    onClick,
    isActive,
    activeIcon: ActiveIcon,
    inactiveIcon: InactiveIcon,
    tooltip,
    disabled,
    loading,
  }: {
    onClick: () => void;
    isActive: boolean;
    isDestructive?: boolean;
    activeIcon: typeof Mic;
    inactiveIcon: typeof MicOff;
    tooltip: string;
    disabled?: boolean;
    loading?: boolean;
  }) => {
    const Icon = isActive ? ActiveIcon : InactiveIcon;

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={isActive ? "secondary" : "destructive"}
              size="lg"
              onClick={() => {
                if (!disabled && !loading) onClick();
              }}
              // Temporarily comment out disabled to test state lock theory
              // disabled={disabled || loading}
              className={cn(
                "relative w-14 h-14 rounded-lg transition-all duration-300",
                isActive
                  ? "bg-muted hover:bg-muted/80 text-foreground"
                  : "bg-red-500/90 hover:bg-red-600 text-white",
                loading && "opacity-50 cursor-not-allowed"
              )}
            >
              <Icon size={22} />
            </Button>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            className="bg-popover text-popover-foreground border-border"
          >
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const controlIdleClass =
    "size-8 rounded-lg border border-border/30 bg-muted text-foreground shadow-sm transition-all duration-300 hover:bg-muted/80 md:size-11 md:rounded-xl lg:size-12";
  const controlOffClass =
    "size-8 rounded-lg border border-destructive/30 bg-destructive/80 text-destructive-foreground shadow-lg transition-all duration-300 hover:bg-destructive md:size-11 md:rounded-xl lg:size-12";
  const controlActiveClass =
    "size-8 rounded-lg border border-primary/30 bg-primary text-primary-foreground shadow-sm transition-all duration-300 hover:bg-primary/90 md:size-11 md:rounded-xl lg:size-12";
  const controlHandRaisedClass =
    "size-8 rounded-lg border border-amber-500/30 bg-amber-500 text-white shadow-sm transition-all duration-300 hover:bg-amber-600 md:size-11 md:rounded-xl lg:size-12";
  const sideActionClass =
    "rounded-sm border border-border/30 bg-muted px-2 py-2 text-foreground transition-all duration-300 hover:bg-muted/80 max-md:size-7 max-md:p-0 md:max-lg:size-9 lg:px-2.5 lg:py-2.5";

  const bar = (
    <div className="pointer-events-auto fixed bottom-0 left-0 right-0 z-[9999] border-t border-border bg-card/95 px-1.5 py-1.5 backdrop-blur-xl pb-[max(0.375rem,env(safe-area-inset-bottom))] md:px-4 md:py-3 lg:px-6 lg:py-4">
      <div className="mx-auto flex w-full max-w-screen-2xl items-center justify-between gap-0.5 md:gap-2 lg:gap-4">
        {/* Left — participants on mobile (Meet-style edge placement) */}
        <div className="flex shrink-0 items-center md:hidden">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isParticipantsOpen ? "default" : "ghost"}
                  size="icon"
                  onClick={onToggleParticipants}
                  className={cn(
                    sideActionClass,
                    isParticipantsOpen
                      ? "border-primary/30 bg-primary/20 text-primary hover:bg-primary/30"
                      : "text-muted-foreground hover:text-primary"
                  )}
                >
                  <Users className="size-3.5 md:size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="bg-popover text-popover-foreground border-border">
                <p>Participants</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Left section - Meeting info (desktop only) */}
        <div className="hidden min-w-0 flex-1 items-center justify-start gap-4 lg:flex">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="shrink-0 text-emerald-400" />
            <p className="text-sm font-medium leading-4 text-muted-foreground">
              End-to-end encrypted
            </p>
          </div>
        </div>

        {/* Center — primary media controls */}
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1 md:gap-2 lg:shrink-0 lg:flex-none lg:gap-3">
          {/* Microphone */}
          <Button
            variant={isAudioEnabled ? "secondary" : "destructive"}
            size="icon"
            onClick={() => onToggleAudio?.()}
            className={cn(
              "relative shrink-0",
              isAudioEnabled ? controlIdleClass : controlOffClass
            )}
            title={isAudioEnabled ? "Mute" : "Unmute"}
          >
            {isAudioEnabled ? <Mic className="size-4 md:size-5" /> : <MicOff className="size-4 md:size-5" />}
          </Button>

          {/* Camera */}
          <Button
            variant={isVideoEnabled ? "secondary" : "destructive"}
            size="icon"
            onClick={() => onToggleVideo?.()}
            className={cn(
              "relative shrink-0",
              isVideoEnabled ? controlIdleClass : controlOffClass
            )}
            title={isVideoEnabled ? "Stop video" : "Start video"}
          >
            {isVideoEnabled ? <Video className="size-4 md:size-5" /> : <VideoOff className="size-4 md:size-5" />}
          </Button>

          <div className="hidden h-7 w-px shrink-0 bg-border md:block" />

          {/* Screen Share */}
          <div className="relative">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={isScreenSharing ? "default" : "secondary"}
                    size="icon"
                    onClick={onToggleScreenShare}
                    className={cn(
                      "shrink-0",
                      isScreenSharing ? controlActiveClass : controlIdleClass
                    )}
                  >
                    {isScreenSharing ? (
                      <Monitor className="size-4 md:size-5" />
                    ) : (
                      <MonitorOff className="size-4 md:size-5" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  className="bg-popover text-popover-foreground border-border"
                >
                  <p>{isScreenSharing ? "Stop sharing" : "Share Your Screen"}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {/* Stop Sharing popup above button */}
            <AnimatePresence>
              {isScreenSharing && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.9 }}
                  className="absolute bottom-full left-1/2 z-[60] mb-2 max-w-[calc(100vw-2rem)] -translate-x-1/2 md:mb-3"
                >
                  <button
                    onClick={onToggleScreenShare}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-destructive px-2.5 py-1 text-xs font-medium text-destructive-foreground shadow-lg transition-colors hover:bg-destructive/90 md:px-3 md:py-1.5 md:text-sm"
                  >
                    <Monitor className="size-3 md:size-3.5" />
                    Stop Sharing
                  </button>
                  {/* Arrow pointing down */}
                  <div className="absolute left-1/2 top-full -mt-px -translate-x-1/2">
                    <div className="h-0 w-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-destructive" />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Raise Hand — tablet + desktop inline */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isHandRaised ? "default" : "secondary"}
                  size="icon"
                  onClick={onToggleHand}
                  className={cn(
                    "hidden shrink-0 md:flex",
                    isHandRaised ? controlHandRaisedClass : controlIdleClass
                  )}
                >
                  <Hand className="size-4 md:size-5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                className="bg-popover text-popover-foreground border-border"
              >
                <p>{isHandRaised ? "Lower hand" : "Raise hand"}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Recording Button */}
          {canRecord && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={isRecording ? "default" : "secondary"}
                    size="icon"
                    onClick={() => {
                      if (isRecording) {
                        setShowRecordingDialog(true);
                      } else {
                        onStartRecording?.();
                      }
                    }}
                    className={cn(
                      "relative hidden shrink-0 lg:flex",
                      isRecording
                        ? "size-8 rounded-lg border border-destructive/30 bg-destructive text-destructive-foreground shadow-sm ring-4 ring-destructive/30 transition-all duration-300 hover:bg-destructive/90 md:size-11 md:rounded-xl lg:size-12"
                        : controlIdleClass
                    )}
                  >
                    {isRecording ? (
                      <>
                        <Square size={16} className="fill-current md:size-[18px]" />
                        {/* Recording pulse indicator */}
                        <motion.div
                          className="absolute -right-1 -top-1 size-3 rounded-lg bg-destructive"
                          animate={{ scale: [1, 1.3, 1], opacity: [1, 0.7, 1] }}
                          transition={{ duration: 1, repeat: Infinity }}
                        />
                      </>
                    ) : (
                      <Circle size={20} className="fill-destructive text-destructive" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  className="bg-popover text-popover-foreground border-border"
                >
                  <p>
                    {isRecording
                      ? `Recording ${formatDuration(recordingDuration)} - Click to stop`
                      : hasRecordedBlob
                        ? "Start a new recording"
                        : "Start recording"}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {/* Captions Toggle — tablet + desktop inline */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isCaptionsEnabled ? "default" : "secondary"}
                  size="icon"
                  onClick={onToggleCaptions}
                  className={cn(
                    "relative hidden shrink-0 md:flex",
                    isCaptionsEnabled ? controlActiveClass : controlIdleClass
                  )}
                >
                  <Subtitles className="size-4 md:size-5" />
                  {isCaptionsEnabled && (
                    <motion.div
                      className="absolute -right-1 -top-1 size-3 rounded-lg bg-primary"
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                className="bg-popover text-popover-foreground border-border"
              >
                <p>{isCaptionsEnabled ? "Turn off captions" : "Turn on captions"}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Send Reaction - quick access on control bar */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenu onOpenChange={(open) => { if (!open) setIsReactionExpanded(false); }}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="secondary"
                      size="icon"
                      className={cn("hidden shrink-0 lg:flex", controlIdleClass)}
                    >
                      <Smile className="size-4 md:size-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="center"
                    side="top"
                    sideOffset={8}
                    className={cn("z-[10001] border-border bg-popover p-2", isReactionExpanded ? "w-[min(320px,calc(100vw-2rem))]" : "w-auto")}
                  >
                    {!isReactionExpanded ? (
                      <div className="mx-1 my-1 flex items-center gap-2">
                        {DEFAULT_REACTION_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleSendReaction(emoji);
                            }}
                            className="rounded-lg p-1 text-2xl transition-transform hover:scale-125 hover:bg-muted"
                          >
                            {emoji}
                          </button>
                        ))}
                        <div className="mx-1 h-8 w-px bg-border" />
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setIsReactionExpanded(true);
                          }}
                          className="flex items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          title="More emojis"
                        >
                          <ChevronRight size={20} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-[300px] flex-col gap-3">
                        <div className="sticky top-0 z-10 border-b border-border bg-popover pb-2">
                          <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                              value={searchEmojiQuery}
                              onChange={e => setSearchEmojiQuery(e.target.value)}
                              placeholder="Search all emoji"
                              className="h-9 border-border bg-background pl-9 text-foreground placeholder:text-muted-foreground focus-visible:ring-primary"
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
                              onKeyDown={(e) => { e.stopPropagation(); }}
                            />
                          </div>
                        </div>
                        <div className="scrollbar-thin scrollbar-thumb-background/30 scrollbar-track-transparent flex-1 space-y-4 overflow-y-auto pr-1">
                          {(!searchEmojiQuery || "frequently used".includes(searchEmojiQuery.toLowerCase())) && recentEmojis.length > 0 && (
                            <div className="space-y-1">
                              <h4 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">Frequently used</h4>
                              <div className="flex flex-wrap gap-1">
                                {recentEmojis.map((emoji, i) => (
                                  <button
                                    key={`recent-${emoji}-${i}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleSendReaction(emoji);
                                    }}
                                    className="rounded-lg p-1.5 text-2xl transition-colors hover:bg-muted"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                          {filteredCategories.map(([cat, emojis]) => (
                            <div key={cat} className="space-y-1">
                              <h4 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">{cat}</h4>
                              <div className="flex flex-wrap gap-1">
                                {emojis.map((emoji, idx) => (
                                  <button
                                    key={`${cat}-${idx}`}
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleSendReaction(emoji);
                                    }}
                                    className="rounded-lg p-1.5 text-2xl transition-colors hover:bg-muted"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                          {filteredCategories.length === 0 && searchEmojiQuery && (
                            <p className="py-4 text-center text-sm text-muted-foreground">No categories found</p>
                          )}
                        </div>
                      </div>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                className="bg-popover text-popover-foreground border-border"
              >
                <p>Send reaction</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Remote Control Request - only visible when someone ELSE is screen sharing */}
          {isSomeoneElseScreenSharing && !isScreenSharing && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={isControlling || isBeingControlled ? "default" : "secondary"}
                    size="lg"
                    onClick={() => {
                      if (isControlling) {
                        onReleaseControl?.();
                      } else {
                        onRequestControl?.();
                      }
                    }}
                    className={cn(
                      "relative hidden shrink-0 lg:flex",
                      isControlling
                        ? controlActiveClass
                        : isBeingControlled
                          ? "size-8 rounded-lg border border-amber-500/30 bg-amber-500 text-white shadow-sm ring-4 ring-amber-500/30 transition-all duration-300 hover:bg-amber-600 md:size-11 md:rounded-xl lg:size-12"
                          : controlIdleClass
                    )}
                  >
                    <MousePointer2 className="size-4 md:size-5" />
                    {(isControlling || isBeingControlled) && (
                      <motion.div
                        className="absolute -right-1 -top-1 size-3 rounded-lg bg-background"
                        animate={{ scale: [1, 1.3, 1], opacity: [1, 0.7, 1] }}
                        transition={{ duration: 1, repeat: Infinity }}
                      />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  className="bg-popover text-popover-foreground border-border"
                >
                  <p>
                    {isControlling
                      ? "Click to release control"
                      : isBeingControlled
                        ? `${controllerName || "Someone"} is controlling`
                        : `Request control of ${screenSharerName || "shared screen"}`}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {/* More Options — desktop only */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                className={cn("hidden shrink-0 rotate-90 lg:flex", controlIdleClass)}
              >
                <MoreVertical className="size-4 md:size-[18px]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="z-[10001] w-56 border-border bg-popover"
            >
              <DropdownMenuItem
                className="cursor-pointer text-foreground hover:bg-muted"
                onClick={onOpenSettings}
              >
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="cursor-pointer text-foreground hover:bg-muted">
                  <Languages className="mr-2 h-4 w-4" />
                  Caption Language
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="border-border bg-popover">
                  <DropdownMenuItem
                    className={cn("cursor-pointer text-foreground hover:bg-muted", captionLanguage === "en" && "bg-primary/20")}
                    onClick={() => onSetCaptionLanguage?.("en")}
                  >
                    English
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn("cursor-pointer text-foreground hover:bg-muted", captionLanguage === "bn" && "bg-primary/20")}
                    onClick={() => onSetCaptionLanguage?.("bn")}
                  >
                    Bangla
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn("cursor-pointer text-foreground hover:bg-muted", captionLanguage === "ar" && "bg-primary/20")}
                    onClick={() => onSetCaptionLanguage?.("ar")}
                  >
                    Arabic
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                className="cursor-pointer text-foreground hover:bg-muted"
                onClick={handleCopyLink}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy meeting link
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Mobile + tablet overflow menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="secondary"
                size="icon"
                className={cn("flex shrink-0 rotate-90 lg:hidden", controlIdleClass)}
              >
                <MoreVertical className="size-4 md:size-[18px]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" side="top" sideOffset={8} className="z-[10001] w-56 border-border bg-popover">
              <DropdownMenuItem className="cursor-pointer md:hidden" onClick={onToggleHand}>
                <Hand className="mr-2 h-4 w-4" />
                {isHandRaised ? "Lower hand" : "Raise hand"}
              </DropdownMenuItem>
              {canRecord && (
                <DropdownMenuItem
                  className="cursor-pointer lg:hidden"
                  onClick={() => {
                    if (isRecording) setShowRecordingDialog(true);
                    else onStartRecording?.();
                  }}
                >
                  <Circle className="mr-2 h-4 w-4 fill-destructive text-destructive" />
                  {isRecording ? "Stop recording" : "Start recording"}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className="cursor-pointer md:hidden" onClick={onToggleCaptions}>
                <Subtitles className="mr-2 h-4 w-4" />
                {isCaptionsEnabled ? "Turn off captions" : "Turn on captions"}
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="cursor-pointer lg:hidden">
                  <Smile className="mr-2 h-4 w-4" />
                  Send reaction
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="border-border bg-popover">
                  {DEFAULT_REACTION_EMOJIS.map((emoji) => (
                    <DropdownMenuItem
                      key={emoji}
                      className="cursor-pointer text-lg"
                      onClick={() => handleSendReaction(emoji)}
                    >
                      {emoji}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              {isSomeoneElseScreenSharing && !isScreenSharing && (
                <DropdownMenuItem
                  className="cursor-pointer lg:hidden"
                  onClick={() => {
                    if (isControlling) onReleaseControl?.();
                    else onRequestControl?.();
                  }}
                >
                  <MousePointer2 className="mr-2 h-4 w-4" />
                  {isControlling
                    ? "Release control"
                    : isBeingControlled
                      ? `${controllerName || "Someone"} is controlling`
                      : `Request control`}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator className="bg-border lg:hidden" />
              <DropdownMenuItem className="cursor-pointer" onClick={onOpenSettings}>
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="cursor-pointer">
                  <Languages className="mr-2 h-4 w-4" />
                  Caption language
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="border-border bg-popover">
                  <DropdownMenuItem
                    className={cn("cursor-pointer text-foreground hover:bg-muted", captionLanguage === "en" && "bg-primary/20")}
                    onClick={() => onSetCaptionLanguage?.("en")}
                  >
                    English
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn("cursor-pointer text-foreground hover:bg-muted", captionLanguage === "bn" && "bg-primary/20")}
                    onClick={() => onSetCaptionLanguage?.("bn")}
                  >
                    Bangla
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className={cn("cursor-pointer text-foreground hover:bg-muted", captionLanguage === "ar" && "bg-primary/20")}
                    onClick={() => onSetCaptionLanguage?.("ar")}
                  >
                    Arabic
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuItem className="cursor-pointer" onClick={handleCopyLink}>
                <Copy className="mr-2 h-4 w-4" />
                {copied ? "Link copied" : "Copy meeting link"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="mx-0.5 hidden h-7 w-px shrink-0 bg-border md:block" />

          {/* Leave Call */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="destructive"
                  size="lg"
                  onClick={onLeave}
                  className="size-8 shrink-0 rounded-lg px-0 text-white shadow-lg transition-all duration-300 md:h-12 md:w-auto md:gap-2 md:rounded-xl md:px-6 md:text-sm"
                >
                  <Phone className="size-3.5 rotate-[135deg] md:size-[18px]" />
                  <span className="hidden md:inline">Leave Meeting</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                className="bg-popover text-popover-foreground border-border"
              >
                <p>Leave meeting</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Right section - Secondary controls */}
        <div className="flex shrink-0 items-center justify-end gap-1 md:gap-2 lg:min-w-0 lg:flex-1">
          {/* Participants Toggle — tablet + desktop (mobile uses left edge) */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isParticipantsOpen ? "default" : "ghost"}
                  size="sm"
                  onClick={onToggleParticipants}
                  className={cn(
                    sideActionClass,
                    "hidden gap-2 md:flex",
                    isParticipantsOpen
                      ? "border-primary/30 bg-primary/20 text-primary hover:bg-primary/30"
                      : "text-muted-foreground hover:text-primary"
                  )}
                >
                  <Users size={18} />
                  <span className="hidden text-sm font-medium leading-4 md:inline lg:inline">
                    Participants
                  </span>
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                className="bg-popover text-popover-foreground border-border"
              >
                <p>Participants</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Chat Toggle */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isChatOpen ? "default" : "ghost"}
                  size="icon"
                  onClick={onToggleChat}
                  className={cn(
                    sideActionClass,
                    "relative shrink-0",
                    isChatOpen
                      ? "border-primary/30 bg-primary/20 text-primary hover:bg-primary/30"
                      : "text-muted-foreground hover:text-primary"
                  )}
                >
                  <MessageSquare className="size-3.5 md:size-[18px]" />
                </Button>
              </TooltipTrigger>
              <TooltipContent
                side="top"
                className="bg-popover text-popover-foreground border-border"
              >
                <p>Chat</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {canRecord && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={isRecordingsOpen ? "default" : "ghost"}
                    size="icon"
                    onClick={onToggleRecordings}
                    className={cn(
                      sideActionClass,
                      "relative shrink-0",
                      isRecordingsOpen
                        ? "border-primary/30 bg-primary/20 text-primary hover:bg-primary/30"
                        : "text-muted-foreground hover:text-primary"
                    )}
                  >
                    <Film className="size-3.5 md:size-[18px]" />
                    {recordingsCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
                        {recordingsCount}
                      </span>
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  className="bg-popover text-popover-foreground border-border"
                >
                  <p>Recordings</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>

      {/* Recording indicator */}
      <AnimatePresence>
        {isRecording && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute right-2 top-0 max-w-[calc(100vw-1rem)] -translate-y-full md:right-4"
          >
            <div className="flex flex-wrap items-center justify-end gap-1.5 rounded-t-lg bg-red-500 px-2.5 py-1.5 text-xs text-white md:gap-2 md:px-4 md:py-2 md:text-sm">
              <motion.div
                className="w-2 h-2 bg-white rounded-lg"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
              />
              REC {formatDuration(recordingDuration)}
              {isRecordingPaused ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onResumeRecording}
                  className="ml-2 h-6 px-2 bg-white/20 hover:bg-white/30 text-white"
                >
                  <Play size={12} className="mr-1" />
                  Resume
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onPauseRecording}
                  className="ml-2 h-6 px-2 bg-white/20 hover:bg-white/30 text-white"
                >
                  <Pause size={12} className="mr-1" />
                  Pause
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Recording Stop / Save Dialog */}
      <Dialog
        open={showRecordingDialog}
        onOpenChange={(open) => {
          setShowRecordingDialog(open);
          if (!open) setIsStoppingRecording(false);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto border-border bg-card text-foreground">
          {isRecording ? (
            <>
              <DialogHeader>
                <DialogTitle>Stop Recording</DialogTitle>
                <DialogDescription className="text-muted-foreground">
                  Your recording is {formatDuration(recordingDuration)} long. Stop to upload it to org
                  storage (counts toward your plan quota).
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-4">
                <Button
                  disabled={isStoppingRecording}
                  onClick={async () => {
                    setIsStoppingRecording(true);
                    try {
                      const recording = await onStopRecording?.();
                      if (recording) {
                        onRecordingStopped?.(recording);
                        setShowRecordingDialog(false);
                      }
                    } finally {
                      setIsStoppingRecording(false);
                    }
                  }}
                  className="w-full bg-red-500 hover:bg-red-600 text-white"
                >
                  <Square size={16} className="mr-2 fill-current" />
                  {isStoppingRecording ? "Stopping…" : "Stop Recording"}
                </Button>
              </div>
              <DialogFooter>
                <Button
                  variant="ghost"
                  onClick={() => setShowRecordingDialog(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  Continue Recording
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Remote Control Request Dialog */}
      <Dialog open={showControlRequestDialog} onOpenChange={setShowControlRequestDialog}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MousePointer2 className="text-primary" />
              Request Remote Control
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Remote control allows you to control the presenter's screen directly in the browser.
              The presenter must approve your request before you can take control.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-3">
            <div className="p-4 bg-primary/10 border border-primary/30 rounded-lg">
              <p className="text-sm text-primary">
                <strong>How it works:</strong> Once approved, your mouse movements and keyboard
                inputs will be transmitted to control the presenter's shared screen in real-time.
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="w-2 h-2 bg-green-400 rounded-lg" />
              WebRTC DataChannel powered - No external apps needed
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              onClick={() => setShowControlRequestDialog(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                onRequestControl?.();
                setShowControlRequestDialog(false);
              }}
              className="bg-primary hover:bg-primary/90 text-white"
            >
              <MousePointer2 size={16} className="mr-2" />
              Send Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Incoming Control Request Dialog */}
      <Dialog open={showIncomingControlRequest} onOpenChange={setShowIncomingControlRequest}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-lg overflow-y-auto border-border bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
              >
                <MousePointer2 className="text-amber-400" />
              </motion.div>
              Incoming Control Request
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Someone wants to control your shared screen.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-primary flex items-center justify-center">
                  <span className="text-lg font-bold text-primary-foreground">
                    {pendingControllerName?.charAt(0)?.toUpperCase() || '?'}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-foreground">{pendingControllerName || 'Unknown User'}</p>
                  <p className="text-sm text-muted-foreground">Requesting remote control access</p>
                </div>
              </div>
            </div>
            <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
              <p className="text-sm text-amber-300">
                <strong>Warning:</strong> Granting control allows this user to control your
                mouse and keyboard on your shared screen. Only approve if you trust this user.
              </p>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                onDenyControl?.();
                setShowIncomingControlRequest(false);
              }}
              className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
            >
              Deny
            </Button>
            <Button
              onClick={() => {
                onApproveControl?.();
                setShowIncomingControlRequest(false);
              }}
              className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white"
            >
              <Check size={16} className="mr-2" />
              Approve Control
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
  return createPortal(bar, document.body);
}
