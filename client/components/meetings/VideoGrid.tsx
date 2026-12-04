import { useRef, useEffect, useState, memo } from "react";
import { UserCircle, Mic, MicOff, Maximize2, Minimize2, Pin, LayoutGrid, Square, RectangleHorizontal, Grid3X3, Sparkles, Hand, Expand, AudioLines, Monitor } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useParticipantAudioLevel } from "@/hooks/useParticipantAudioLevel";
import { useVideoEffectsContext } from "@/contexts/VideoEffectsContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { RemoteCursorOverlay } from "./RemoteCursorOverlay";
import { ControlCapture } from "./ControlCapture";
import { hasLiveScreenVideo } from "@/hooks/useMeetingParticipants";

type GridLayoutMode = 'auto' | 'square' | 'rectangle' | 'focus';

export interface Participant {
  id: string;
  name: string;
  avatar: string;
  isVideoOn: boolean;
  isAudioOn: boolean;
  isSpeaking?: boolean;
  audioLevel?: number; // 0-1 for audio visualization
  stream?: MediaStream | null;
  screenStream?: MediaStream | null;
  isScreenShare?: boolean;
  isHandRaised?: boolean;
  isLocal?: boolean;
  reactions?: { emoji: string; timestamp: number; id: string }[];
}

export interface VideoGridProps {
  participants: Participant[];
  currentUserId: string;
  screenShareStream?: MediaStream | null;
  isScreenSharing?: boolean;
  isLocalScreenSharing?: boolean;
  sharingParticipantName?: string | null;
  onStopScreenShare?: () => void;
  onPinParticipant?: (id: string | null) => void;
  pinnedParticipantId?: string | null;
  remoteControl?: any; // The remote control hook return object
  containerRef?: React.RefObject<HTMLDivElement>;
  outputDeviceId?: string | null;
  allowHeavyVideoEffects?: boolean;
}

function streamTrackKey(stream: MediaStream | null | undefined): string {
  if (!stream) return "";
  return stream
    .getTracks()
    .map((t) => `${t.kind}:${t.id}:${t.readyState}`)
    .join("|");
}

function reactionsKey(reactions?: Participant["reactions"]): string {
  if (!reactions?.length) return "";
  return reactions.map((r) => `${r.id}:${r.emoji}`).join("|");
}

function participantTilePropsEqual(
  prev: {
    participant: Participant;
    isCurrentUser: boolean;
    isMain?: boolean;
    isPinned?: boolean;
    outputDeviceId?: string | null;
    compactUI?: boolean;
    allowHeavyVideoEffects?: boolean;
  },
  next: typeof prev
) {
  return (
    prev.participant.id === next.participant.id &&
    prev.isCurrentUser === next.isCurrentUser &&
    prev.isMain === next.isMain &&
    prev.isPinned === next.isPinned &&
    prev.outputDeviceId === next.outputDeviceId &&
    prev.compactUI === next.compactUI &&
    prev.allowHeavyVideoEffects === next.allowHeavyVideoEffects &&
    prev.participant.isVideoOn === next.participant.isVideoOn &&
    prev.participant.isAudioOn === next.participant.isAudioOn &&
    prev.participant.isSpeaking === next.participant.isSpeaking &&
    prev.participant.isHandRaised === next.participant.isHandRaised &&
    prev.participant.isScreenShare === next.participant.isScreenShare &&
    prev.participant.name === next.participant.name &&
    prev.participant.avatar === next.participant.avatar &&
    streamTrackKey(prev.participant.stream) === streamTrackKey(next.participant.stream) &&
    reactionsKey(prev.participant.reactions) === reactionsKey(next.participant.reactions)
  );
}

async function applyAudioOutput(
  deviceId: string | null | undefined,
  el: HTMLAudioElement | null
) {
  if (!el || !deviceId) return;
  const sink = el as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
  if (typeof sink.setSinkId === "function") {
    try {
      await sink.setSinkId(deviceId);
    } catch {
      /* unsupported or invalid device */
    }
  }
}

// Compact circle avatar for sidebar during screen share
function ParticipantCircle({
  participant,
  isCurrentUser,
  outputDeviceId,
  compactUI = false,
}: {
  participant: Participant;
  isCurrentUser: boolean;
  outputDeviceId?: string | null;
  compactUI?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioLevel = useParticipantAudioLevel(
    participant.id,
    participant.stream,
    !!participant.isAudioOn
  );

  // Get effects from context for local user
  const { getCSSFilter, hasActiveEffects } = useVideoEffectsContext();

  useEffect(() => {
    if (videoRef.current && participant.stream) {
      videoRef.current.srcObject = participant.stream;
      if (!isCurrentUser) {
        videoRef.current.play().catch(() => { });
      }
    }
    // Attach remote stream to audio element so sidebar participants are heard
    if (audioRef.current && participant.stream && !isCurrentUser) {
      audioRef.current.srcObject = participant.stream;
      void applyAudioOutput(outputDeviceId, audioRef.current);
      audioRef.current.play().catch(() => { });
    }
  }, [participant.stream, participant.isVideoOn, isCurrentUser, outputDeviceId]);

  const pulseIntensity = Math.min(1, audioLevel * 2);
  const isSpeaking = participant.isSpeaking || audioLevel > 0.15;
  const showEffectsIndicator = isCurrentUser && hasActiveEffects();
  const showActiveOverlay = isSpeaking || !!participant.isScreenShare;
  const Wrapper = compactUI ? "div" : motion.div;
  const wrapperProps = compactUI
    ? { className: "flex w-20 shrink-0 flex-col items-center gap-1 max-lg:w-[4.5rem] md:w-24 lg:w-28" }
    : {
      initial: { opacity: 0, scale: 0.8 },
      animate: { opacity: 1, scale: 1 },
      exit: { opacity: 0, scale: 0.8 },
      className: "flex w-20 shrink-0 flex-col items-center gap-1 max-lg:w-[4.5rem] md:w-24 lg:w-28",
    };

  return (
    <Wrapper {...wrapperProps}>
      <Card
        className={cn(
          "relative m-0 flex size-20 flex-col items-center justify-center overflow-hidden !rounded-[0.75rem] border bg-card shadow-sm max-lg:size-[4.5rem] md:size-24 lg:size-28",
          showActiveOverlay
            ? "border-transparent outline outline-2 outline-offset-[-2px] outline-primary"
            : "border-border"
        )}
      >
        {participant.stream && !isCurrentUser && (
          <audio
            ref={audioRef}
            data-meet-audio
            autoPlay
            playsInline
            className="hidden"
          />
        )}

        {participant.isVideoOn && participant.stream ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted // Always mute video element to avoid double audio or feedback
            className="absolute inset-0 h-full w-full object-cover transform -scale-x-100"
            style={{ filter: isCurrentUser ? getCSSFilter() : undefined }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-card via-muted/40 to-background dark:from-background dark:via-card dark:to-muted">
            <AnimatePresence>
              {!compactUI && isSpeaking && (
                <>
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{
                      scale: [1, 1.8 + pulseIntensity * 0.6, 1],
                      opacity: [0.5 * pulseIntensity, 0.05, 0.5 * pulseIntensity],
                    }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute size-20 rounded-xl bg-primary/30 blur-xl"
                  />
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{
                      scale: [1, 1.5 + pulseIntensity * 0.4, 1],
                      opacity: [0.7 * pulseIntensity, 0.1, 0.7 * pulseIntensity],
                    }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
                    className="absolute size-16 rounded-xl bg-primary/40 blur-lg"
                  />
                </>
              )}
            </AnimatePresence>

            <motion.div
              animate={
                isSpeaking
                  ? { scale: [1, 1.1 + pulseIntensity * 0.1, 1] }
                  : {}
              }
              transition={{ duration: 0.3, repeat: Infinity, ease: "easeInOut" }}
              className={cn(
                "relative z-10 inline-flex size-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-foreground transition-all duration-300",
                isSpeaking
                  ? "shadow-[1px_1px_40px_0px_hsl(var(--primary)/0.8)]"
                  : "shadow-lg"
              )}
            >
              {participant.avatar}
            </motion.div>
          </div>
        )}

        <AnimatePresence mode="popLayout">
          {participant.reactions?.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={{ scale: 0, y: 0, opacity: 0 }}
              animate={{
                scale: [0, 1.5, 1.2],
                y: -60,
                opacity: [0, 1, 0],
                x: [0, -10, 10, 0],
              }}
              transition={{
                duration: 2,
                times: [0, 0.2, 1],
                ease: "easeOut",
              }}
              className="pointer-events-none absolute bottom-2 left-2 z-30 text-lg"
            >
              {reaction.emoji}
            </motion.div>
          ))}
        </AnimatePresence>

        {isSpeaking && !compactUI && (
          <div className="absolute left-2 top-2 z-20">
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-2 py-0.5 text-[10px] font-medium leading-4 text-foreground shadow-sm">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-muted opacity-75" />
                <span className="relative inline-flex size-2.5 rounded-full bg-white" />
              </span>
              Speaking
            </div>
          </div>
        )}

        {showEffectsIndicator && !isSpeaking && (
          <div className="absolute left-2 top-2 z-20">
            <div className="inline-flex items-center gap-1 rounded-xl border border-warning/30 bg-warning px-2 py-0.5 text-[10px] font-medium leading-4 text-warning-foreground shadow-sm">
              <Sparkles className="size-2.5" />
              Effects
            </div>
          </div>
        )}

        {participant.isHandRaised && (
          <div className="absolute left-2 top-8 z-20">
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-foreground shadow-lg shadow-amber-500/30"
            >
              <Hand size={10} className="fill-current" />
              Hand
            </motion.div>
          </div>
        )}

        <div className="absolute right-2 top-2 z-20 flex items-center gap-2">
          {!participant.isAudioOn && (
            <div className="flex flex-col items-start rounded-sm border border-destructive/20 bg-destructive/80 px-1 pb-1.5 pt-2 backdrop-blur-sm">
              <MicOff size={12} className="text-destructive-foreground" />
            </div>
          )}
        </div>
      </Card>

      <span className="w-full truncate text-center text-sm font-bold text-foreground">
        {participant.name}
        {isCurrentUser ? " (You)" : ""}
      </span>
    </Wrapper>
  );
}

const VideoTile = memo(function VideoTile({
  participant,
  isCurrentUser,
  isMain,
  onPin,
  isPinned,
  outputDeviceId,
  compactUI = false,
  allowHeavyVideoEffects = true,
}: {
  participant: Participant;
  isCurrentUser: boolean;
  isMain?: boolean;
  onPin?: () => void;
  isPinned?: boolean;
  outputDeviceId?: string | null;
  compactUI?: boolean;
  allowHeavyVideoEffects?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const segmentationCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const audioLevel = useParticipantAudioLevel(
    participant.id,
    participant.stream,
    !!participant.isAudioOn
  );

  // Get effects from context for local user
  const {
    settings: effectSettings,
    getCSSFilter,
    hasActiveEffects,
    segmentationReady,
    hasReceivedResult,
    startSegmentation,
    stopSegmentation,
  } = useVideoEffectsContext();

  const pulseIntensity = Math.min(1, audioLevel * 2);
  const isSpeaking = participant.isSpeaking || audioLevel > 0.15;
  const TileWrapper = compactUI ? "div" : motion.div;
  const tileWrapperProps = compactUI
    ? {
      className: "relative h-full overflow-hidden rounded-[0.75rem]",
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
    }
    : {
      layout: true as const,
      initial: { opacity: 0, scale: 0.9 },
      animate: { opacity: 1, scale: 1 },
      exit: { opacity: 0, scale: 0.9 },
      className: "relative h-full overflow-hidden rounded-[0.75rem] transition-all duration-300",
      onMouseEnter: () => setIsHovered(true),
      onMouseLeave: () => setIsHovered(false),
    };

  // Set srcObject when stream is available and ensure remote audio plays
  useEffect(() => {
    if (videoRef.current && participant.stream) {
      videoRef.current.srcObject = participant.stream;
      if (!isCurrentUser) {
        videoRef.current.play().catch(() => { });
      }
    }
    if (audioRef.current && participant.stream && !isCurrentUser) {
      audioRef.current.srcObject = participant.stream;
      void applyAudioOutput(outputDeviceId, audioRef.current);
      audioRef.current.play().catch(() => { });
    }
  }, [participant.stream, participant.isVideoOn, isCurrentUser, outputDeviceId]);

  // Handle segmentation for local user with background effects
  useEffect(() => {
    if (!isCurrentUser || participant.isScreenShare || !allowHeavyVideoEffects) return;

    const needsSegmentation = effectSettings.background !== 'none' && segmentationReady;

    if (needsSegmentation && videoRef.current && segmentationCanvasRef.current && participant.stream) {
      startSegmentation(videoRef.current, segmentationCanvasRef.current, 'video-grid');
    }

    return () => {
      if (isCurrentUser) {
        stopSegmentation('video-grid');
      }
    };
  }, [isCurrentUser, effectSettings.background, segmentationReady, participant.stream, startSegmentation, stopSegmentation, allowHeavyVideoEffects, participant.isScreenShare]);

  // Check if effects are active for local user
  const showEffectsIndicator = isCurrentUser && !participant.isScreenShare && allowHeavyVideoEffects && hasActiveEffects();
  const useSegmentation = isCurrentUser && !participant.isScreenShare && allowHeavyVideoEffects && effectSettings.background !== 'none';
  const hasLiveVideo = !!(participant.isVideoOn && participant.stream);
  const isPresenting = !!(participant.isScreenShare || (hasLiveVideo && isSpeaking));
  const showActiveOverlay = isSpeaking || !!participant.isScreenShare;

  return (
    <TileWrapper {...tileWrapperProps}>
      <Card
        className={cn(
          "relative m-2 flex h-full w-full flex-col items-center justify-center overflow-hidden !rounded-[0.75rem] border bg-card shadow-md",
          showActiveOverlay
            ? "border-transparent outline outline-2 outline-offset-[-2px] outline-primary"
            : "border-border"
        )}
      >
        {/* Audio Element for remote users */}
        {participant.stream && !isCurrentUser && (
          <audio
            ref={audioRef}
            data-meet-audio
            autoPlay
            playsInline
            className="hidden"
          />
        )}

        {/* Video Element */}
        {participant.isVideoOn && participant.stream ? (
          <>
            {/* Original video - hidden when using segmentation */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted // Always mute video element
              className={cn(
                "absolute inset-0 h-full w-full object-cover transform -scale-x-100",
                (useSegmentation && hasReceivedResult) && "opacity-0"
              )}
              style={{
                filter: isCurrentUser && !participant.isScreenShare && !useSegmentation
                  ? getCSSFilter()
                  : undefined
              }}
            />
            {/* Segmentation canvas for background effects */}
            {useSegmentation && (
              <canvas
                ref={segmentationCanvasRef}
                className="absolute inset-0 h-full w-full object-cover transform -scale-x-100"
              />
            )}
          </>
        ) : (
          /* Avatar Placeholder */
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-card via-muted/40 to-background dark:from-background dark:via-card dark:to-muted">
            {/* Pulsing rings behind avatar - Increased intensity */}
            <AnimatePresence>
              {!compactUI && isSpeaking && (
                <>
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{
                      scale: [1, 1.8 + pulseIntensity * 0.6, 1],
                      opacity: [0.5 * pulseIntensity, 0.05, 0.5 * pulseIntensity]
                    }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute size-44 rounded-xl bg-primary/30 blur-2xl"
                  />
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{
                      scale: [1, 1.5 + pulseIntensity * 0.4, 1],
                      opacity: [0.7 * pulseIntensity, 0.1, 0.7 * pulseIntensity]
                    }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
                    className="absolute size-36 rounded-xl bg-primary/40 blur-xl"
                  />
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{
                      scale: [1, 1.3 + pulseIntensity * 0.2, 1],
                      opacity: [0.9 * pulseIntensity, 0.3, 0.9 * pulseIntensity]
                    }}
                    transition={{ duration: 0.8, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                    className="absolute size-28 rounded-xl bg-primary/30 blur-md"
                  />
                </>
              )}
            </AnimatePresence>

            <div className="relative z-10 flex flex-col items-center">
              <motion.div
                animate={isSpeaking ? {
                  scale: [1, 1.1 + pulseIntensity * 0.1, 1],
                } : {}}
                transition={{ duration: 0.3, repeat: Infinity, ease: "easeInOut" }}
                className={cn(
                  "relative inline-flex items-center justify-center rounded-xl bg-primary text-3xl font-bold leading-10 text-primary-foreground dark:text-foreground transition-all duration-300",
                  isMain ? "size-32 py-7 text-5xl" : "size-24 py-7",
                  isSpeaking
                    ? "shadow-[1px_1px_70px_0px_hsl(var(--primary)/0.8)]"
                    : "shadow-lg"
                )}
              >
                {participant.avatar}
              </motion.div>
              {/* Name kept for empty-state accessibility; plate below also shows it */}
              {/* <p className={cn(
                "mt-4 font-bold tracking-wide transition-colors duration-300",
                isSpeaking ? "text-primary scale-110 drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]" : "text-muted-foreground"
              )}>
                {participant.name}
              </p> */}
            </div>
          </div>
        )}

        {/* Emoji reaction for video tile */}
        <AnimatePresence mode="popLayout">
          {participant.reactions?.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={{ scale: 0, y: 0, opacity: 0, x: "-50%" }}
              animate={{
                scale: [0, 1.5, 1],
                y: -400,
                opacity: [0, 1, 0.8, 0],
                x: [0, -10, 10, 0]
              }}
              transition={{
                duration: 3,
                times: [0, 0.1, 0.8, 1],
                ease: "easeOut"
              }}
              className="absolute bottom-4 left-4 z-50 text-2xl pointer-events-none drop-shadow-2xl"
            >
              {reaction.emoji}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Speaking Indicator Animation */}
        {isSpeaking && !compactUI && (
          <div className="absolute left-[17px] top-[17px] z-20">
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-2.5 py-1 text-sm font-medium leading-4 text-primary-foreground dark:text-foreground shadow-sm">
              <span className="relative flex size-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-muted opacity-75" />
                <span className="relative inline-flex size-3 rounded-full bg-background dark:bg-foreground" />
              </span>
              Speaking
            </div>
          </div>
        )}

        {/* Effects Active Indicator */}
        {showEffectsIndicator && !isSpeaking && (
          <div className="absolute left-[17px] top-[17px] z-20">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-warning/30 bg-warning px-2.5 py-1 text-sm font-medium leading-4 text-warning-foreground shadow-sm">
              <Sparkles className="size-3" />
              Effects
            </div>
          </div>
        )}

        {/* Controls Overlay */}
        <AnimatePresence>
          {isHovered && !isMain && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute top-2 right-12 z-30 flex gap-2"
            >
              <Button
                size="sm"
                variant="secondary"
                className="h-8 w-8 bg-card/80 p-0 backdrop-blur-sm hover:bg-muted"
                onClick={onPin}
                title={isPinned ? "Unpin" : "Pin"}
              >
                <Pin size={14} className={isPinned ? "text-primary" : "text-muted-foreground"} />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hand raised indicator */}
        {participant.isHandRaised && (
          <div className="absolute left-[17px] top-[52px] z-20">
            <motion.div
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-2.5 py-1 text-sm font-bold uppercase tracking-wider text-foreground shadow-lg shadow-amber-500/30"
            >
              <Hand size={14} className="fill-current" />
              Hand Raised
            </motion.div>
          </div>
        )}

        {/* Mute indicator */}
        <div
          className={cn(
            "absolute right-[17px] top-[17px] z-20 flex items-center gap-2",
            hasLiveVideo && isPresenting && "pointer-events-none opacity-0"
          )}
        >
          {!participant.isAudioOn && (
            <div className="flex flex-col items-start rounded-sm border border-destructive/20 bg-destructive/80 px-1.5 pb-2 pt-2.5 backdrop-blur-sm">
              <MicOff size={14} className="text-destructive-foreground" />
            </div>
          )}
        </div>

        {/* Name plate */}
        <div
          className={cn(
            "absolute bottom-[17px] left-[17px] z-20 inline-flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-sm px-3 py-1.5 backdrop-blur-sm",
            showActiveOverlay
              ? "border border-border/50 bg-background/80"
              : "bg-primary/90"
          )}
        >
          {showActiveOverlay ? (
            <>
              <p className="truncate text-sm leading-4">
                <span className="font-bold text-primary">{participant.name}</span>
                {isCurrentUser ? (
                  <span className="font-bold text-primary"> (You)</span>
                ) : null}
                <span className="font-light text-muted-foreground">
                  {isPresenting ? " is presenting" : " is talking"}
                </span>
              </p>
              {participant.isScreenShare && (
                <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                  Screen
                </span>
              )}
              <Mic
                size={12}
                className="shrink-0 text-emerald-400 drop-shadow-[1px_1px_5px_rgba(78,222,163,0.25)]"
              />
            </>
          ) : (
            <>
              <p className="truncate text-sm font-bold leading-4 text-primary-foreground dark:text-foreground">
                {participant.name}
                {isCurrentUser ? " (You)" : ""}
              </p>
              {participant.isScreenShare && (
                <span className="shrink-0 rounded-sm bg-primary-foreground/20 px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                  Screen
                </span>
              )}
              {participant.isAudioOn ? (
                <Mic size={14} className="shrink-0 text-primary-foreground dark:text-foreground" />
              ) : (
                <MicOff size={14} className="shrink-0 text-primary-foreground dark:text-foreground" />
              )}
              {participant.isSpeaking ? (
                <AudioLines size={14} className="shrink-0 text-primary-foreground dark:text-foreground" />
              ) : null}
            </>
          )}
        </div>

        {/* Live video corner control — same pin action */}
        {hasLiveVideo && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={!isMain ? onPin : undefined}
            disabled={isMain || !onPin}
            title={isPinned ? "Unpin" : "Pin"}
            className="absolute bottom-[17px] right-[17px] z-20 size-8 rounded-sm border border-border/50 bg-background/80 p-1.5 text-muted-foreground backdrop-blur-sm hover:bg-background hover:text-foreground disabled:opacity-100"
          >
            <Maximize2 size={14} />
          </Button>
        )}
      </Card>
    </TileWrapper>
  );
}, participantTilePropsEqual);

export function VideoGrid({
  participants,
  currentUserId,
  screenShareStream,
  isScreenSharing,
  isLocalScreenSharing,
  sharingParticipantName,
  onStopScreenShare,
  onPinParticipant,
  pinnedParticipantId,
  remoteControl,
  containerRef,
  outputDeviceId,
  allowHeavyVideoEffects = true,
}: VideoGridProps) {
  const compactUI = participants.length > 9;
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [gridLayout, setGridLayout] = useState<GridLayoutMode>('auto');
  const screenShareVideoRef = useRef<HTMLVideoElement>(null);

  const layoutOptions = [
    { mode: 'auto' as GridLayoutMode, label: 'Auto', icon: LayoutGrid, description: 'Automatic layout' },
    { mode: 'square' as GridLayoutMode, label: 'Square', icon: Square, description: 'Square tiles' },
    { mode: 'rectangle' as GridLayoutMode, label: 'Rectangle', icon: RectangleHorizontal, description: 'Wide tiles' },
    { mode: 'focus' as GridLayoutMode, label: 'Focus', icon: Grid3X3, description: 'Large main tile' },
  ];

  useEffect(() => {
    const video = screenShareVideoRef.current;
    if (!video) return;
    if (!screenShareStream) {
      video.srcObject = null;
      return;
    }
    const track = screenShareStream.getVideoTracks()[0];
    if (!track || track.readyState !== "live" || !track.enabled) {
      video.srcObject = null;
      return;
    }
    // Fresh MediaStream forces the video element to rebind after rejoin
    video.srcObject = new MediaStream([track]);
    const play = () => {
      void video.play().catch(() => { });
    };
    play();
    const onEnded = () => {
      video.srcObject = null;
    };
    const onUnmute = () => play();
    const onLoadedData = () => play();
    track.addEventListener("ended", onEnded);
    track.addEventListener("unmute", onUnmute);
    video.addEventListener("loadeddata", onLoadedData);
    const retryTimer = window.setInterval(play, 1000);
    const stopRetry = window.setTimeout(() => window.clearInterval(retryTimer), 5000);
    return () => {
      track.removeEventListener("ended", onEnded);
      track.removeEventListener("unmute", onUnmute);
      video.removeEventListener("loadeddata", onLoadedData);
      window.clearInterval(retryTimer);
      window.clearTimeout(stopRetry);
    };
  }, [screenShareStream]);

  const screenShareLive = hasLiveScreenVideo(screenShareStream);
  const showScreenShareLayout = isScreenSharing && screenShareLive;

  const handleFullScreen = () => {
    if (screenShareVideoRef.current) {
      if (!document.fullscreenElement) {
        screenShareVideoRef.current.requestFullscreen();
        setIsFullScreen(true);
      } else {
        document.exitFullscreen();
        setIsFullScreen(false);
      }
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  // Screen share layout - main screen + participant circles sidebar
  if (showScreenShareLayout) {
    const presenterLabel = isLocalScreenSharing
      ? "You"
      : sharingParticipantName || "Someone";

    return (
      <div className="flex h-full min-h-0 flex-col gap-3">
        <div className="flex w-full shrink-0 items-center gap-2 rounded-[10px] border border-primary/30 bg-primary/20 p-4">
          <Monitor className="size-4 shrink-0 text-primary" aria-hidden />
          <p className="min-w-0 flex-1 truncate text-sm leading-4">
            <span className="font-bold text-foreground">{presenterLabel}</span>
            <span className="font-medium text-muted-foreground">
              {isLocalScreenSharing
                ? " are presenting your screen"
                : " is presenting their screen"}
            </span>
          </p>
          {isLocalScreenSharing && onStopScreenShare ? (
            <button
              type="button"
              onClick={onStopScreenShare}
              className="shrink-0 text-sm font-medium leading-4 text-primary transition-colors hover:text-primary/80"
            >
              Stop sharing
            </button>
          ) : null}
        </div>

        {/* Main Screen Share */}
        <div
          ref={containerRef}
          className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-lg bg-card outline outline-2 outline-offset-[-2px] outline-primary"
        >
          <video
            ref={screenShareVideoRef}
            autoPlay
            playsInline
            muted
            className={cn(
              "h-full w-full bg-background object-contain",
              !isLocalScreenSharing && "pointer-events-none"
            )}
          />

          {/* Remote Control Overlays - Moved here for perfect alignment */}
          {remoteControl && (
            <>
              <RemoteCursorOverlay
                isActive={remoteControl.state.isControlling || remoteControl.state.isBeingControlled}
                cursor={remoteControl.remoteCursor}
                annotations={remoteControl.annotations}
                controllerName={remoteControl.state.controllerName}
                containerRef={containerRef as React.RefObject<HTMLElement>}
              />
              <ControlCapture
                isControlling={remoteControl.state.isControlling}
                onCursorMove={remoteControl.sendCursorPosition}
                onClick={remoteControl.sendClick}
                onScroll={remoteControl.sendScroll}
                onKeyboard={remoteControl.sendKeyboard}
                onRelease={remoteControl.releaseControl}
                containerRef={containerRef as React.RefObject<HTMLElement>}
              />
            </>
          )}

          {/* Screen Share status */}
          {/* <div className="absolute left-4 top-4 z-20 flex items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl bg-primary/90 px-3 py-1.5 text-sm font-medium leading-4 text-primary-foreground shadow-sm backdrop-blur-sm">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-foreground/75 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-primary-foreground" />
              </span>
              {isLocalScreenSharing
                ? "You are sharing your screen"
                : `${sharingParticipantName || "Someone"} is sharing their screen`}
            </div>
          </div> */}

          {/* Presenting name plate */}
          <div className="absolute bottom-[17px] left-[17px] z-20 inline-flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-sm border border-border/50 bg-background/80 px-3 py-1.5 backdrop-blur-sm">
            <p className="truncate text-sm leading-4">
              <span className="font-bold text-foreground">{presenterLabel}</span>
              <span className="font-light text-muted-foreground"> is presenting</span>
            </p>
            <Mic
              size={12}
              className="shrink-0 text-emerald-400 drop-shadow-[1px_1px_5px_rgba(78,222,163,0.25)]"
            />
          </div>

          {/* Fullscreen control */}
          <Button
            size="sm"
            variant="ghost"
            className="absolute bottom-[17px] right-[17px] z-20 size-8 rounded-sm border border-border/50 bg-background/80 p-1.5 text-muted-foreground backdrop-blur-sm hover:bg-background hover:text-foreground"
            onClick={handleFullScreen}
            title={isFullScreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullScreen ? <Minimize2 size={14} /> : <Expand size={14} />}
          </Button>
        </div>

        {/* Keep remote screen-sharer audio even though they are hidden from the strip */}
        {participants
          .filter(
            (participant) =>
              participant.isScreenShare &&
              participant.stream &&
              participant.id !== currentUserId
          )
          .map((participant) => (
            <audio
              key={`screen-share-audio-${participant.id}`}
              data-meet-audio
              autoPlay
              playsInline
              className="hidden"
              ref={(el) => {
                if (!el || !participant.stream) return;
                el.srcObject = participant.stream;
                void applyAudioOutput(outputDeviceId, el);
                el.play().catch(() => { });
              }}
            />
          ))}

        {/* Participant circles — below screen share (exclude active screen sharer) */}
        <div className="flex w-full shrink-0 items-center gap-2 overflow-x-auto rounded-lg border border-border/40 bg-card/50 px-2 py-2 backdrop-blur-sm [-ms-overflow-style:none] [scrollbar-width:none] md:gap-3 md:px-3 md:py-2.5 [&::-webkit-scrollbar]:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <AnimatePresence>
              {participants
                .filter((participant) => !participant.isScreenShare)
                .map((participant) => (
                  <ParticipantCircle
                    key={participant.id}
                    participant={participant}
                    isCurrentUser={participant.id === currentUserId}
                    outputDeviceId={outputDeviceId}
                    compactUI={compactUI}
                  />
                ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    );
  }

  // Pinned participant layout
  if (pinnedParticipantId) {
    const pinnedParticipant = participants.find(p => p.id === pinnedParticipantId);
    const otherParticipants = participants.filter(p => p.id !== pinnedParticipantId);

    if (pinnedParticipant) {
      return (
        <div className="flex h-full flex-col gap-3 lg:flex-row lg:gap-4">
          {/* Main pinned participant */}
          <div className="min-h-[40vh] flex-1 lg:min-h-0">
            <VideoTile
              participant={pinnedParticipant}
              isCurrentUser={pinnedParticipant.id === currentUserId}
              isMain
              onPin={() => onPinParticipant?.(null)}
              isPinned
              outputDeviceId={outputDeviceId}
              compactUI={compactUI}
              allowHeavyVideoEffects={allowHeavyVideoEffects}
            />
          </div>

          {/* Other participants as circles */}
          {otherParticipants.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] lg:w-24 lg:flex-col lg:gap-4 lg:overflow-y-auto lg:overflow-x-hidden lg:rounded-lg lg:bg-card/50 lg:p-3 lg:pb-1 lg:items-center [&::-webkit-scrollbar]:hidden">
              <AnimatePresence>
                {otherParticipants.map((participant) => (
                  <ParticipantCircle
                    key={participant.id}
                    participant={participant}
                    isCurrentUser={participant.id === currentUserId}
                    outputDeviceId={outputDeviceId}
                    compactUI={compactUI}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      );
    }
  }

  // Default grid layout - calculate proper sizing
  const count = participants.length;

  // Get grid class based on layout mode
  const getGridClass = () => {
    let baseClass = "grid gap-3 w-full h-full";

    switch (gridLayout) {
      case 'square':
        // Force square grid
        if (count <= 2) return baseClass + " grid-cols-2 grid-rows-1";
        if (count <= 4) return baseClass + " grid-cols-2 grid-rows-2";
        if (count <= 9) return baseClass + " grid-cols-3 grid-rows-3";
        return baseClass + " grid-cols-4 grid-rows-4";

      case 'rectangle':
        // Wide rectangle tiles
        if (count === 1) return baseClass + " grid-cols-1 grid-rows-1";
        if (count === 2) return baseClass + " grid-cols-1 grid-rows-2";
        if (count <= 4) return baseClass + " grid-cols-2 grid-rows-2";
        if (count <= 6) return baseClass + " grid-cols-2 grid-rows-3";
        return baseClass + " grid-cols-2 grid-rows-4";

      case 'focus':
        // First participant larger, others smaller
        return "flex gap-3 w-full h-full";

      case 'auto':
      default:
        // Auto layout based on count — tighter grids on mobile/tablet (Meet/Zoom pattern)
        if (count === 1) return baseClass + " grid-cols-1 grid-rows-1";
        if (count === 2) return baseClass + " grid-cols-1 grid-rows-2 max-md:grid-cols-2 max-md:grid-rows-1 lg:grid-cols-2 lg:grid-rows-1";
        if (count === 3) return baseClass + " grid-cols-2 grid-rows-2 max-lg:grid-cols-2 max-lg:grid-rows-2 lg:grid-cols-3 lg:grid-rows-1";
        if (count === 4) return baseClass + " grid-cols-2 grid-rows-2";
        if (count <= 6) return baseClass + " grid-cols-2 grid-rows-3 max-lg:grid-cols-2 max-lg:grid-rows-3 lg:grid-cols-3 lg:grid-rows-2";
        if (count <= 9) return baseClass + " grid-cols-2 grid-rows-4 max-lg:grid-cols-2 max-lg:grid-rows-4 lg:grid-cols-3 lg:grid-rows-3";
        return baseClass + " grid-cols-2 grid-rows-4 max-lg:grid-cols-2 max-lg:grid-rows-4 lg:grid-cols-4 lg:grid-rows-3";
    }
  };

  // Focus layout rendering
  if (gridLayout === 'focus' && count > 1) {
    const [mainParticipant, ...others] = participants;
    return (
      <div className="relative w-full h-full">
        {/* Grid Layout Control */}
        <div className="absolute top-3 right-3 z-20">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 w-9 p-0 bg-card/80 backdrop-blur-sm hover:bg-muted border border-border"
              >
                <LayoutGrid size={18} className="text-primary" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-card border-border">
              {layoutOptions.map((option) => (
                <DropdownMenuItem
                  key={option.mode}
                  onClick={() => setGridLayout(option.mode)}
                  className={cn(
                    "flex items-center gap-2 cursor-pointer",
                    gridLayout === option.mode && "bg-primary/20 text-primary"
                  )}
                >
                  <option.icon size={16} />
                  <span>{option.label}</span>
                  <span className="text-sm text-muted-foreground ml-auto">{option.description}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex h-full w-full flex-col gap-2 max-lg:gap-3 lg:flex-row lg:gap-3">
          {/* Main large tile */}
          <div className="min-h-[38vh] flex-1 lg:min-h-0 lg:h-full">
            <VideoTile
              participant={mainParticipant}
              isCurrentUser={mainParticipant.id === currentUserId}
              isMain
              onPin={() => onPinParticipant?.(mainParticipant.id)}
              isPinned={pinnedParticipantId === mainParticipant.id}
              outputDeviceId={outputDeviceId}
              compactUI={compactUI}
              allowHeavyVideoEffects={allowHeavyVideoEffects}
            />
          </div>

          {/* Sidebar with smaller tiles */}
          <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] lg:w-48 lg:flex-col lg:gap-2 lg:overflow-y-auto lg:overflow-x-hidden [&::-webkit-scrollbar]:hidden">
            {others.map((participant) => (
              <div key={participant.id} className="h-24 w-36 shrink-0 flex-shrink-0 lg:h-32 lg:w-auto">
                <VideoTile
                  participant={participant}
                  isCurrentUser={participant.id === currentUserId}
                  onPin={() => onPinParticipant?.(participant.id)}
                  isPinned={pinnedParticipantId === participant.id}
                  outputDeviceId={outputDeviceId}
                  compactUI={compactUI}
                  allowHeavyVideoEffects={allowHeavyVideoEffects}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      {/* Grid Layout Control */}
      <div className="absolute top-3 right-3 z-20">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-9 w-9 p-0 bg-card/80 backdrop-blur-sm hover:bg-muted border border-border"
            >
              <LayoutGrid size={18} className="text-primary" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="bg-card border-border">
            {layoutOptions.map((option) => (
              <DropdownMenuItem
                key={option.mode}
                onClick={() => setGridLayout(option.mode)}
                className={cn(
                  "flex items-center gap-2 cursor-pointer",
                  gridLayout === option.mode && "bg-primary/20 text-primary"
                )}
              >
                <option.icon size={16} />
                <span>{option.label}</span>
                <span className="text-sm text-muted-foreground ml-auto">{option.description}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className={getGridClass()}>
        {compactUI ? (
          participants.map((participant) => (
            <div key={participant.id} className="w-full h-full min-h-0">
              <VideoTile
                participant={participant}
                isCurrentUser={participant.id === currentUserId}
                onPin={() => onPinParticipant?.(participant.id)}
                isPinned={pinnedParticipantId === participant.id}
                outputDeviceId={outputDeviceId}
                compactUI
                allowHeavyVideoEffects={allowHeavyVideoEffects}
              />
            </div>
          ))
        ) : (
          <AnimatePresence>
            {participants.map((participant) => (
              <div key={participant.id} className="w-full h-full min-h-0">
                <VideoTile
                  participant={participant}
                  isCurrentUser={participant.id === currentUserId}
                  onPin={() => onPinParticipant?.(participant.id)}
                  isPinned={pinnedParticipantId === participant.id}
                  outputDeviceId={outputDeviceId}
                  allowHeavyVideoEffects={allowHeavyVideoEffects}
                />
              </div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
