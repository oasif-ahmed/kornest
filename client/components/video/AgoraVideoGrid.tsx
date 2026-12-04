import { useRef, useEffect, useLayoutEffect, useState } from "react";
import { Mic, MicOff, Pin, Hand, X, Maximize2, Minimize2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export interface AgoraParticipant {
  id: string;
  name: string;
  avatar: string;
  isVideoOn: boolean;
  isAudioOn: boolean;
  isSpeaking?: boolean;
  audioLevel?: number;
  videoTrack?: any;
  audioTrack?: any;
  isScreenShare?: boolean;
  isHandRaised?: boolean;
  isLocal?: boolean;
  appUserId?: string;
  reactions?: { emoji: string; timestamp: number; id: string }[];
}

interface AgoraVideoTileProps {
  participant: AgoraParticipant;
  isMain?: boolean;
  onPin?: () => void;
  isPinned?: boolean;
  isMini?: boolean;
  /** Fill grid cell height instead of forcing 16:9 aspect ratio */
  fillContainer?: boolean;
  /** Smaller avatars/overlays when many participants are on screen */
  isCompact?: boolean;
}

function getGalleryGridClass(count: number): string {
  const base = "grid gap-2 sm:gap-3 w-full min-h-0 auto-rows-fr";
  if (count === 1)
    return `${base} h-full max-w-4xl mx-auto grid-cols-1 grid-rows-1`;
  if (count === 2)
    return `${base} h-full grid-cols-1 sm:grid-cols-2 grid-rows-2 sm:grid-rows-1`;
  if (count === 3)
    return `${base} h-full grid-cols-1 sm:grid-cols-3 grid-rows-3 sm:grid-rows-1`;
  if (count === 4) return `${base} h-full grid-cols-2 grid-rows-2`;
  if (count <= 6)
    return `${base} h-full grid-cols-2 sm:grid-cols-3 grid-rows-3 sm:grid-rows-2`;
  if (count <= 9)
    return `${base} h-full grid-cols-2 sm:grid-cols-3 grid-rows-4 sm:grid-rows-3`;
  if (count <= 12)
    return `${base} h-full grid-cols-3 sm:grid-cols-4 grid-rows-4 overflow-y-auto`;
  return `${base} flex-1 grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 overflow-y-auto content-start`;
}

function AgoraVideoTile({
  participant,
  isMain,
  onPin,
  isPinned,
  isMini = false,
  fillContainer = false,
  isCompact = false,
}: AgoraVideoTileProps) {
  const videoRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const trackIdRef = useRef<string | null>(null);
  const intensity = participant.isAudioOn ? (participant.audioLevel ?? 0) : 0;
  const isActiveSpeaker = intensity > 0;

  // Stable Playback Engine
  useEffect(() => {
    const track = participant.videoTrack;
    const el = videoRef.current;

    if (!track || !participant.isVideoOn || participant.isScreenShare || !el) {
      if (trackIdRef.current) {
        if (participant.isLocal) {
          track?.stop();
        } else if (el) {
          el.innerHTML = "";
        }
        trackIdRef.current = null;
      }
      return;
    }

    // Only play if it's a new track or the container was cleared
    if (trackIdRef.current !== track._ID || el.innerHTML === "") {
      const playTrack = () => {
        if (el.clientWidth > 0 && el.clientHeight > 0) {
          try {
            track.play(el);
            trackIdRef.current = track._ID;

            // Mirroring
            if (participant.isLocal) {
              const video = el.querySelector("video");
              if (video) {
                video.style.transform = "scaleX(-1)";
                video.style.objectFit = "cover";
              }
            }
          } catch (e) {
            console.error("Agora Playback Error:", e);
          }
        } else {
          setTimeout(playTrack, 100);
        }
      };
      playTrack();
    }

    return () => {
      // Don't stop local tracks on every re-render, only on actual unmount
      // track.stop() is handled by the effect dependencies
    };
  }, [participant.videoTrack, participant.isVideoOn, participant.isLocal]);

  // Handle actual unmount cleanup — never stop() remote tracks (shared with ScreenSharePlayer)
  useEffect(() => {
    const isLocal = participant.isLocal;
    return () => {
      const track = participant.videoTrack;
      const el = videoRef.current;
      if (!track) return;
      if (isLocal) {
        track.stop();
      } else if (el) {
        el.innerHTML = "";
      }
    };
  }, [participant.isLocal, participant.videoTrack]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className={cn(
        "relative w-full overflow-hidden transition-all duration-100 group shadow-lg max-w-full mx-auto",
        fillContainer ? "h-full min-h-0" : "h-full aspect-video",
        isMini
          ? "rounded-lg"
          : isCompact
            ? "rounded-lg"
            : "rounded-lg",
      )}
      style={
        isActiveSpeaker
          ? {
              outline: `${isMini || isCompact ? 2 : 4}px solid hsl(var(--primary) / ${0.25 + intensity * 0.006})`,
              outlineOffset: isMini || isCompact ? 2 : 4,
              boxShadow: `0 0 ${12 + intensity * 0.5}px hsl(var(--primary) / ${0.08 + intensity * 0.004})`,
            }
          : undefined
      }
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Card className="relative w-full h-full bg-muted border-none overflow-hidden">
        {/* Video Container - Always keep in DOM to avoid ref loss */}
        <div
          ref={videoRef}
          className={cn(
            "absolute inset-0 w-full h-full bg-muted transition-opacity duration-500 [&_video]:object-cover [&_video]:w-full [&_video]:h-full",
            !participant.isVideoOn
              ? "opacity-0 pointer-events-none"
              : "opacity-100",
          )}
        />

        {/* Avatar Placeholder */}
        <AnimatePresence>
          {!participant.isVideoOn && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 w-full h-full bg-gradient-to-br from-muted to-muted flex items-center justify-center text-center z-10"
            >
              <div className="relative z-10">
                <div
                  className={cn(
                    "relative mx-auto flex items-center justify-center transition-all duration-500",
                    isMini ? "mb-2" : isCompact ? "mb-2" : "mb-4",
                  )}
                >
                  {/* Glowing speaking rings — scale with speech intensity */}
                  {isActiveSpeaker && (
                    <>
                      <div
                        className={cn(
                          "absolute rounded-lg bg-primary/25 pointer-events-none transition-transform duration-100 ease-out",
                          isMain
                            ? "w-32 h-32"
                            : isMini
                              ? "w-12 h-12"
                              : isCompact
                                ? "w-14 h-14"
                                : "w-20 h-20",
                        )}
                        style={{
                          transform: `scale(${1.05 + (intensity / 100) * 0.55})`,
                          opacity: 0.15 + (intensity / 100) * 0.85,
                          filter: "blur(3px)",
                        }}
                      />
                      <div
                        className={cn(
                          "absolute rounded-lg bg-primary/15 pointer-events-none transition-transform duration-100 ease-out blur-md",
                          isMain
                            ? "w-32 h-32"
                            : isMini
                              ? "w-12 h-12"
                              : isCompact
                                ? "w-14 h-14"
                                : "w-20 h-20",
                        )}
                        style={{
                          transform: `scale(${1.15 + (intensity / 100) * 0.75})`,
                          opacity: 0.1 + (intensity / 100) * 0.55,
                        }}
                      />
                    </>
                  )}

                  <div
                    className={cn(
                      "relative z-10 rounded-lg bg-primary flex items-center justify-center text-white font-black shadow-2xl transition-all duration-100 ease-out",
                      isMain
                        ? "w-32 h-32 text-5xl"
                        : isMini
                          ? "w-12 h-12 text-xl"
                          : isCompact
                            ? "w-14 h-14 text-2xl"
                            : "w-20 h-20 text-3xl",
                      isActiveSpeaker &&
                        (isMini || isCompact
                          ? "ring-2 ring-primary ring-offset-1 ring-offset-background"
                          : "ring-4 ring-primary ring-offset-2 ring-offset-background"),
                    )}
                    style={
                      isActiveSpeaker
                        ? {
                            transform: `scale(${1 + (intensity / 100) * 0.1})`,
                            boxShadow: `0 0 ${8 + intensity * 0.35}px hsl(var(--primary) / ${0.2 + (intensity / 100) * 0.75})`,
                          }
                        : undefined
                    }
                  >
                    {participant.avatar}
                  </div>
                </div>
                <p
                  className={cn(
                    "font-black text-muted-foreground tracking-[0.2em] uppercase transition-all duration-500",
                    isMini
                      ? "text-[8px]"
                      : isCompact
                        ? "text-[8px]"
                        : "text-[10px]",
                  )}
                >
                  {participant.name}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Overlays */}
        <div
          className={cn(
            "absolute inset-0 z-20 pointer-events-none flex flex-col justify-between transition-all duration-500",
            isMini ? "p-2.5" : isCompact ? "p-2.5" : "p-4",
          )}
        >
          <div className="flex justify-between items-start">
            <div className="flex flex-col gap-1.5">
              <AnimatePresence>
                {isActiveSpeaker && (
                  <motion.div
                    key="speaking-badge"
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: -10, opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    className={cn(
                      "bg-primary text-white rounded-full font-black uppercase tracking-widest flex items-center gap-1 shadow-lg",
                      isMini
                        ? "text-[6px] px-1.5 py-0.5"
                        : "text-[8px] px-2 py-1 gap-1.5",
                    )}
                  >
                    <div className="w-1 h-1 bg-card rounded-lg animate-ping" />
                    Speaking
                  </motion.div>
                )}
              </AnimatePresence>
              {participant.isHandRaised && (
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  className={cn(
                    "bg-amber-500 text-white rounded-full font-black uppercase tracking-widest flex items-center shadow-lg",
                    isMini
                      ? "text-[6px] px-1.5 py-0.5 gap-0.5"
                      : "text-[8px] px-2 py-1 gap-1.5",
                  )}
                >
                  <Hand size={isMini ? 8 : 12} className="fill-current" />
                  Raised
                </motion.div>
              )}
            </div>

            {isHovered && onPin && (
              <Button
                variant="secondary"
                size="icon"
                onClick={onPin}
                className={cn(
                  "rounded-lg bg-card/20 backdrop-blur-xl border border-white/20 text-white pointer-events-auto hover:bg-card/40 transition-all duration-300",
                  isMini ? "w-6 h-6" : "w-8 h-8",
                )}
              >
                <Pin
                  size={isMini ? 10 : 14}
                  className={isPinned ? "text-primary fill-current" : ""}
                />
              </Button>
            )}
          </div>

          <div className="flex items-center justify-between pointer-events-auto">
            <div
              className={cn(
                "bg-black/40 backdrop-blur-xl rounded-lg flex items-center gap-2 border border-border/40 shadow-2xl transition-all duration-500",
                isMini ? "px-2 py-1" : "px-3 py-1.5",
              )}
            >
              <span
                className={cn(
                  "font-black text-white uppercase tracking-wider transition-all duration-500",
                  isMini ? "text-[8px]" : "text-[10px]",
                )}
              >
                {participant.name} {participant.isLocal && "(You)"}
              </span>
              <div
                className={cn(
                  "w-px bg-card/20 transition-all duration-500",
                  isMini ? "h-2" : "h-3",
                )}
              />
              {!participant.isAudioOn ? (
                <MicOff size={isMini ? 10 : 12} className="text-red-500" />
              ) : (
                <Mic size={isMini ? 10 : 12} className="text-emerald-400" />
              )}
            </div>
          </div>
        </div>

        {/* Reactions */}
        <AnimatePresence>
          {participant.reactions?.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={{ scale: 0, y: 0, opacity: 0 }}
              animate={{ scale: [0, 1.5, 1], y: -100, opacity: [0, 1, 0] }}
              transition={{ duration: 2 }}
              className="absolute bottom-12 left-1/2 -translate-x-1/2 z-50 text-4xl"
            >
              {reaction.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}

/** Local screen-share preview: flex layouts often start at 0×0; ResizeObserver replays play when sized */
function ScreenSharePlayer({ track }: { track: any }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const playTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const lastSizeRef = useRef({ w: 0, h: 0 });
  const playingRef = useRef(false);
  const trackIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!track) return;
    const trackId = track._ID ?? track.getTrackId?.() ?? String(track);
    if (trackIdRef.current !== trackId) {
      trackIdRef.current = trackId;
      playingRef.current = false;
      lastSizeRef.current = { w: 0, h: 0 };
    }

    let cancelled = false;
    let ro: ResizeObserver | undefined;

    const play = () => {
      const el = containerRef.current;
      if (cancelled || !el) return;
      if (el.clientWidth < 2 || el.clientHeight < 2) {
        rafRef.current = requestAnimationFrame(play);
        return;
      }

      const w = el.clientWidth;
      const h = el.clientHeight;
      const videoEl = el.querySelector("video") as HTMLVideoElement | null;
      const hasVideo = !!videoEl;
      const videoReady =
        videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0;
      if (
        playingRef.current &&
        hasVideo &&
        videoReady &&
        Math.abs(w - lastSizeRef.current.w) < 2 &&
        Math.abs(h - lastSizeRef.current.h) < 2
      ) {
        return;
      }
      lastSizeRef.current = { w, h };

      try {
        if (hasVideo && !videoReady) {
          el.innerHTML = "";
        }
        track.play(el, { fit: "contain", mirror: false } as {
          fit: string;
          mirror: boolean;
        });
        playingRef.current = true;
      } catch {
        try {
          track.play(el);
          playingRef.current = true;
        } catch (e) {
          console.warn("Screen share play failed", e);
          playingRef.current = false;
        }
      }
      requestAnimationFrame(() => {
        const v = el.querySelector("video");
        if (v) {
          v.style.width = "100%";
          v.style.height = "100%";
          v.style.objectFit = "contain";
          v.style.backgroundColor = "#f1f5f9";
          (
            v.style as CSSStyleDeclaration & { imageRendering?: string }
          ).imageRendering = "high-quality";
        }
      });
    };

    const schedulePlay = () => {
      playingRef.current = false;
      clearTimeout(playTimerRef.current);
      playTimerRef.current = setTimeout(play, 80);
    };

    const onFirstFrame = () => {
      if (!cancelled) schedulePlay();
    };

    play();
    track.on?.("first-frame-decoded", onFirstFrame);

    const el = containerRef.current;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        if (cancelled) return;
        const rect = entries[0]?.contentRect;
        if (!rect || rect.width < 2 || rect.height < 2) return;
        if (
          Math.abs(rect.width - lastSizeRef.current.w) < 2 &&
          Math.abs(rect.height - lastSizeRef.current.h) < 2
        ) {
          return;
        }
        schedulePlay();
      });
      ro.observe(el);
    }

    return () => {
      cancelled = true;
      playingRef.current = false;
      track.off?.("first-frame-decoded", onFirstFrame);
      lastSizeRef.current = { w: 0, h: 0 };
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      clearTimeout(playTimerRef.current);
      ro?.disconnect();
      try {
        const el = containerRef.current;
        if (el) el.innerHTML = "";
      } catch {
        /* ignore */
      }
    };
  }, [track]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 min-h-[160px] w-full bg-muted z-0 [&_video]:max-h-full [&_video]:max-w-full [&_video]:object-contain"
    />
  );
}

export function AgoraVideoGrid({
  participants,
  screenShareTrack,
  isLocalScreenSharing,
  sharingParticipantName,
  onPinParticipant,
  pinnedParticipantId,
}: {
  participants: AgoraParticipant[];
  screenShareTrack?: any;
  isLocalScreenSharing?: boolean;
  sharingParticipantName?: string | null;
  onPinParticipant?: (id: string | null) => void;
  pinnedParticipantId?: string | null;
}) {
  const isScreenSharing = !!screenShareTrack;
  const pinnedParticipant = participants.find(
    (p) => p.id === pinnedParticipantId,
  );
  const otherParticipants = participants.filter(
    (p) => p.id !== pinnedParticipantId,
  );
  /** Visitor cards on the right while presenting — all participants, always visible */
  const screenShareSidebarParticipants = participants;
  /** In-app expanded view (not browser native fullscreen — avoids hall-of-mirrors when share includes this tab) */
  const [isExpanded, setIsExpanded] = useState(false);

  const sharingLabel = isLocalScreenSharing
    ? "Sharing"
    : `${sharingParticipantName} is sharing`;

  const toggleExpanded = () => setIsExpanded((v) => !v);

  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsExpanded(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isExpanded]);

  useEffect(() => {
    if (!isScreenSharing) setIsExpanded(false);
  }, [isScreenSharing]);

  const screenShareStage = (
    <>
      <ScreenSharePlayer
        key={
          screenShareTrack?._ID ?? screenShareTrack?.getTrackId?.() ?? "screen"
        }
        track={screenShareTrack}
      />
      <div className="absolute top-4 left-4 z-10 flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-primary-foreground shadow-2xl pointer-events-none">
        <Maximize2 size={12} />
        {sharingLabel}
      </div>
      <Button
        size="sm"
        className="absolute right-4 top-4 z-10 border-0 bg-foreground/80 text-background backdrop-blur-sm hover:bg-foreground/70"
        onClick={toggleExpanded}
        title={isExpanded ? "Exit expanded view (Esc)" : "Expand screen share"}
      >
        {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </Button>
    </>
  );

  return (
    <div
      className={cn(
        "h-full min-h-0 w-full flex flex-col overflow-hidden relative",
        isScreenSharing ? "bg-muted p-2" : "bg-background p-4",
      )}
    >
      <AnimatePresence mode="wait">
        {isScreenSharing || pinnedParticipant ? (
          <motion.div
            key="stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 flex gap-4 min-h-0 min-w-0"
          >
            <div
              className={cn(
                "relative min-h-0 min-w-0 overflow-hidden shadow-2xl border border-border/40 flex flex-col transition-all duration-300",
                isScreenSharing ? "bg-muted" : "bg-foreground",
                isExpanded
                  ? "absolute inset-0 z-40 flex-1 rounded-none border-0"
                  : isScreenSharing
                    ? "flex-grow flex-1 rounded-lg"
                    : "flex-[3] rounded-lg",
              )}
            >
              {isScreenSharing ? (
                <div className="relative flex-1 min-h-[240px] w-full">
                  {screenShareStage}
                </div>
              ) : (
                pinnedParticipant && (
                  <div className="flex-1 min-h-0 flex items-center justify-center p-2">
                    <AgoraVideoTile
                      participant={pinnedParticipant}
                      isMain
                      onPin={() => onPinParticipant?.(null)}
                      isPinned
                    />
                  </div>
                )
              )}
            </div>

            {/* Right sidebar — visitor cards while presenting (default visible) */}
            {!isExpanded && (isScreenSharing || otherParticipants.length > 0) && (
              <div
                className={cn(
                  "min-h-0 min-w-0 flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar transition-all duration-300",
                  isScreenSharing
                    ? "w-48 sm:w-56 md:w-64 shrink-0"
                    : "flex-1",
                )}
              >
                {(isScreenSharing ? screenShareSidebarParticipants : otherParticipants).map((p) => (
                  <div key={p.id} className="w-full shrink-0">
                    <AgoraVideoTile
                      participant={p}
                      onPin={() => onPinParticipant?.(p.id)}
                      isPinned={pinnedParticipantId === p.id}
                      isMini={isScreenSharing}
                    />
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          /* Gallery View: responsive grid — tiles fill available viewport height */
          <motion.div
            key="gallery"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={cn(
              "flex-1 min-h-0 flex flex-col",
              participants.length === 0 && "opacity-0",
            )}
          >
            <div className={getGalleryGridClass(participants.length)}>
              {participants.map((p) => (
                <div key={p.id} className="w-full h-full min-h-0 min-w-0">
                  <AgoraVideoTile
                    participant={p}
                    onPin={() => onPinParticipant?.(p.id)}
                    isPinned={pinnedParticipantId === p.id}
                    isMain={participants.length === 1}
                    fillContainer={participants.length > 1}
                    isCompact={participants.length > 4}
                  />
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
