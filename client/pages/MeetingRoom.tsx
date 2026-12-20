import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { VideoGrid, Participant } from "@/components/meetings/VideoGrid";
import { Controls } from "@/components/meetings/Controls";
import { RemoteCursorOverlay } from "@/components/meetings/RemoteCursorOverlay";
import { ControlCapture } from "@/components/meetings/ControlCapture";
import { SettingsDialog } from "@/components/meetings/SettingsDialog";
import { ConnectionBanner } from "@/components/meetings/ConnectionBanner";
import { MeetingRecordingsPanel } from "@/components/meetings/MeetingRecordingsPanel";
import { MeetingRecordingsList } from "@/components/meetings/MeetingRecordingsList";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { usePlanFeatures } from "@/hooks/usePlanFeatures";
import { useMediaStream } from "@/hooks/useMediaStream";
import { useRecording } from "@/hooks/useRecording";
import { useRemoteControl } from "@/hooks/useRemoteControl";
import { useSFU } from "@/hooks/useSFU";
import { useMeetingParticipants, findActiveScreenSharer, hasLiveScreenVideo } from "@/hooks/useMeetingParticipants";
import { getMeetVideoEffectsPolicy, shouldAllowMeetVideoEffects } from "@/lib/meetVideoEffectsPolicy";
import { useVideoEffectsContext } from "@/contexts/VideoEffectsContext";
import { useSocket } from "@/contexts/SocketContext";
import { useCaptions } from "@/hooks/useCaptions";
import { authFetch } from "@/lib/api";
import { uploadOrgBlob } from "@/lib/upload";
import { useQueryClient } from "@tanstack/react-query";
import { playJoinSound } from "@/lib/meetingSounds";
import { startMeetingAudioKeepAlive } from "@/lib/meetingAudioKeepAlive";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  ArrowRight,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Settings,
  Send,
  X,
  Users,
  Clock,
  Shield,
  Globe,
  ShieldCheck,
  Copy,
  Check,
  SendHorizonal,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import AgoraMeetingRoom from "@/components/video/AgoraMeetingRoom";
import { MeetingLobbyHeader } from "@/components/meetings/MeetingLobbyHeader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { normalizeMeetRoomId } from "@shared/meet";
import { meetRecordingLog } from "@/lib/meetRecordingLog";

function formatStorageUsage(usedBytes: number, limitBytes: number) {
  const fmt = (n: number) =>
    n >= 1024 * 1024 * 1024
      ? `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`
      : `${Math.round(n / (1024 * 1024))} MB`;
  return `${fmt(usedBytes)} of ${fmt(limitBytes)} used`;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  message: string;
  timestamp: Date;
}

export default function MeetingRoom() {
  const { id } = useParams();
  const meetingRoomId = id ? normalizeMeetRoomId(id) : "";
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { socket, emit, on, off, isConnected, isReconnecting } = useSocket();
  const { hasModule: hasPlanModule } = usePlanFeatures();
  const canRecordMeetings = hasPlanModule("recording");

  // Media stream hook
  const {
    stream,
    localVideoRef,
    screenStream,
    isAudioEnabled,
    isVideoEnabled,
    isScreenSharing,
    isSpeaking,
    error: mediaError,
    isLoading: isMediaLoading,
    initializeMedia,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare,
    stopAllStreams,
    switchDevice,
  } = useMediaStream();

  // Preview video ref - separate from hook's ref for lobby preview
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  // Sync stream to preview video when it changes
  useEffect(() => {
    if (previewVideoRef.current && stream) {
      previewVideoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Recording hook
  const {
    isRecording,
    isPaused: isRecordingPaused,
    duration: recordingDuration,
    recordedBlob,
    savedRecordings,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    downloadRecording,
    downloadSavedRecording,
    markRecordingSavedToServer,
    uploadToYouTube,
  } = useRecording();

  // Video effects from context
  const { getCSSFilter } = useVideoEffectsContext();

  // Guest states
  const [isGuest, setIsGuest] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestId] = useState(() => `guest-${Math.random().toString(36).substring(2, 11)}`);
  const [hasEnteredGuestName, setHasEnteredGuestName] = useState(false);

  // Identity
  const effectiveUserId = isGuest ? guestId : (user?.id || "current-user");
  const effectiveUserName = isGuest ? (guestName || "Guest") : (user?.firstName || "You");

  // Remote control hook
  const remoteControl = useRemoteControl(
    effectiveUserId,
    effectiveUserName,
    socket,
    id || ""
  );

  // Ref for video grid container (needed for remote control)
  const videoGridRef = useRef<HTMLDivElement>(null);

  const [meeting, setMeeting] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isJoining, setIsJoining] = useState(true);
  const [pinnedParticipantId, setPinnedParticipantId] = useState<string | null>(null);

  // Left meeting state - show rejoin option
  const [hasLeftMeeting, setHasLeftMeeting] = useState(false);

  useEffect(() => {
    if (hasLeftMeeting && isGuest) {
      navigate("/login", { replace: true });
    }
  }, [hasLeftMeeting, isGuest, navigate]);

  // Settings dialog
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [speakerDeviceId, setSpeakerDeviceId] = useState<string | null>(() => {
    try {
      return JSON.parse(localStorage.getItem("meetingSettings") || "{}").speaker ?? null;
    } catch {
      return null;
    }
  });

  // RSVP state
  const [isAcceptingInvite, setIsAcceptingInvite] = useState(false);

  // Track active speaker for auto-focus (effects below use `participants` from useMeetingParticipants)
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);

  // Sidebar panels
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);
  const [isRecordingsOpen, setIsRecordingsOpen] = useState(false);
  const [inviteLinkCopied, setInviteLinkCopied] = useState(false);
  const [savingRecordingId, setSavingRecordingId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    recordingId: string;
    percent: number;
  } | null>(null);
  const [uploadError, setUploadError] = useState<{
    recordingId: string;
    message: string;
  } | null>(null);
  const [recordingsLibraryRefreshKey, setRecordingsLibraryRefreshKey] = useState(0);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [reactions, setReactions] = useState<Record<string, { emoji: string, timestamp: number, id: string }[]>>({});

  // Play notification sound helper
  const playHandRaiseSound = useCallback(() => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5
      oscillator.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.5); // A4

      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
      console.warn("Failed to play notification sound:", e);
    }
  }, []);

  // Track remote participant IDs to play join sound when someone new joins
  const prevRemoteIdsRef = useRef<Set<string> | null>(null);
  const lastEmittedMediaRef = useRef({
    isVideoOn: false,
    isAudioOn: false,
    isScreenSharing: false,
    isHandRaised: false,
    isSpeaking: false,
  });

  useEffect(() => {
    if (isJoining || hasLeftMeeting) return;
    return startMeetingAudioKeepAlive();
  }, [isJoining, hasLeftMeeting]);

  useEffect(() => {
    if (isJoining || hasLeftMeeting) return;

    const payload = {
      roomId: meetingRoomId,
      userId: effectiveUserId,
      isVideoOn: isVideoEnabled,
      isAudioOn: isAudioEnabled,
      isScreenSharing,
      isHandRaised,
      isSpeaking,
    };

    const timer = setTimeout(() => {
      const last = lastEmittedMediaRef.current;
      if (
        last.isVideoOn === payload.isVideoOn &&
        last.isAudioOn === payload.isAudioOn &&
        last.isScreenSharing === payload.isScreenSharing &&
        last.isHandRaised === payload.isHandRaised &&
        last.isSpeaking === payload.isSpeaking
      ) {
        return;
      }
      lastEmittedMediaRef.current = {
        isVideoOn: payload.isVideoOn,
        isAudioOn: payload.isAudioOn,
        isScreenSharing: payload.isScreenSharing,
        isHandRaised: payload.isHandRaised,
        isSpeaking: payload.isSpeaking,
      };
      emit("media-state-changed", payload);
    }, 250);

    return () => clearTimeout(timer);
  }, [
    isHandRaised,
    isVideoEnabled,
    isAudioEnabled,
    isScreenSharing,
    isSpeaking,
    emit,
    meetingRoomId,
    effectiveUserId,
    isJoining,
    hasLeftMeeting,
  ]);

  // Chat
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");

  // Meeting time (derived from server session start via useSFU)
  const [meetingDuration, setMeetingDuration] = useState(0);

  // Captions hook
  const {
    isEnabled: isCaptionsEnabled,
    targetLanguage: captionLanguage,
    setTargetLanguage: onSetCaptionLanguage,
    toggleCaptions: onToggleCaptions,
    captions
  } = useCaptions(id, effectiveUserId, effectiveUserName, socket, isAudioEnabled);

  // Duration timer — synced to server room session start (first participant join)

  // Socket listener for meeting chat
  useEffect(() => {
    if (!id) return;

    const handleMeetingMessage = (message: any) => {
      const receivedMsg = {
        ...message,
        timestamp: new Date(message.timestamp)
      };
      setChatMessages(prev => {
        if (prev.some((m) => m.id === receivedMsg.id)) return prev;
        return [...prev, receivedMsg];
      });
    };

    on("chat-message", handleMeetingMessage);
    return () => off("chat-message", handleMeetingMessage);
  }, [id, on, off]);

  // Socket listener for reactions
  useEffect(() => {
    if (!id) return;

    const handleReaction = ({ userId, emoji }: { userId: string, emoji: string }) => {
      const reactionId = `${userId}-${Date.now()}-${Math.random()}`;
      setReactions(prev => ({
        ...prev,
        [userId]: [...(prev[userId] || []), { emoji, timestamp: Date.now(), id: reactionId }]
      }));
    };

    on("reaction-received", handleReaction);
    return () => off("reaction-received", handleReaction);
  }, [id, on, off]);

  // Socket listener for remote mute (from host)
  useEffect(() => {
    if (!id) return;

    const handleRemoteMute = (data: any) => {
      if (isAudioEnabled) {
        toggleAudio();
        toast({
          title: "Muted by Host",
          description: data.byUserName ? `You have been muted by ${data.byUserName}` : "The host has muted your microphone.",
          variant: "destructive"
        });
      }
    };

    on("remote-mute", handleRemoteMute);
    return () => off("remote-mute", handleRemoteMute);
  }, [id, on, off, isAudioEnabled, toggleAudio, toast]);

  useEffect(() => {
    if (!id) return;

    const handleRemoteDisableVideo = (data: any) => {
      if (isVideoEnabled) {
        toggleVideo();
        toast({
          title: "Camera disabled by host",
          description: data.byUserName
            ? `${data.byUserName} turned off your camera.`
            : "The host turned off your camera.",
          variant: "destructive",
        });
      }
    };

    on("remote-disable-video", handleRemoteDisableVideo);
    return () => off("remote-disable-video", handleRemoteDisableVideo);
  }, [id, on, off, isVideoEnabled, toggleVideo, toast]);

  const handleSendReaction = useCallback((emoji: string) => {
    if (!id) return;

    const reactionId = `${effectiveUserId}-${Date.now()}-${Math.random()}`;
    // Show locally immediately
    setReactions(prev => ({
      ...prev,
      [effectiveUserId]: [...(prev[effectiveUserId] || []), { emoji, timestamp: Date.now(), id: reactionId }]
    }));

    // Emit to others
    emit("send-reaction", { roomId: meetingRoomId, userId: effectiveUserId, emoji });
  }, [meetingRoomId, effectiveUserId, emit]);

  // Clear old reactions from state periodically
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setReactions(prev => {
        const next: Record<string, { emoji: string, timestamp: number, id: string }[]> = {};
        let changed = false;
        Object.keys(prev).forEach(userId => {
          const filtered = prev[userId].filter(r => now - r.timestamp <= 5000);
          if (filtered.length !== prev[userId].length) {
            changed = true;
          }
          if (filtered.length > 0) {
            next[userId] = filtered;
          } else {
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (id) {
      fetchMeeting();
    }
  }, [id]);

  // SFU hook (mediasoup) for 10+ participants
  const meetingOrganizerId =
    typeof meeting?.organizer === "string"
      ? meeting.organizer
      : meeting?.organizer?._id;

  const { participants: remoteParticipants, meetingStartedAtMs, hostUserId, sessionChatHistory, sfuError, sfuReady, connectionStatus } = useSFU(
    id || "",
    effectiveUserId,
    effectiveUserName,
    stream,
    screenStream,
    {
      enabled: !isJoining && !hasLeftMeeting,
      isVideoEnabled: isVideoEnabled,
      isAudioEnabled: isAudioEnabled,
      preferredHostUserId: meetingOrganizerId,
      organizationId: user?.organizationId,
    }
  );

  useEffect(() => {
    if (!sfuError || isJoining || hasLeftMeeting) return;
    toast({
      variant: "destructive",
      title: "Video connection problem",
      description: sfuError,
    });
  }, [sfuError, isJoining, hasLeftMeeting, toast]);

  const isHost = !!hostUserId && effectiveUserId === hostUserId;
  const chatHistoryLoadedRef = useRef(false);

  useEffect(() => {
    if (chatHistoryLoadedRef.current || !sessionChatHistory.length) return;
    chatHistoryLoadedRef.current = true;
    setChatMessages(
      sessionChatHistory.map((m) => ({
        ...m,
        timestamp: new Date(m.timestamp),
      }))
    );
  }, [sessionChatHistory]);

  useEffect(() => {
    if (!isJoining && !hasLeftMeeting && meetingStartedAtMs != null) {
      const tick = () => {
        setMeetingDuration(Math.max(0, Math.floor((Date.now() - meetingStartedAtMs) / 1000)));
      };
      tick();
      const timer = setInterval(tick, 1000);
      return () => clearInterval(timer);
    }
  }, [isJoining, hasLeftMeeting, meetingStartedAtMs]);

  const localParticipant = useMemo<Participant>(
    () => ({
      id: effectiveUserId,
      name: effectiveUserName,
      avatar: isGuest ? (guestName[0] || "G") : (user?.firstName?.[0] || "U"),
      isVideoOn: isVideoEnabled,
      isAudioOn: isAudioEnabled,
      isScreenShare: isScreenSharing,
      isHandRaised: isHandRaised,
      isSpeaking: isSpeaking,
      reactions: reactions[effectiveUserId] || [],
      stream: stream,
      screenStream: screenStream,
      isLocal: true,
    }),
    [
      effectiveUserId,
      effectiveUserName,
      isGuest,
      guestName,
      user?.firstName,
      isVideoEnabled,
      isAudioEnabled,
      isScreenSharing,
      isHandRaised,
      isSpeaking,
      reactions,
      stream,
      screenStream,
    ]
  );

  const skipSpeakerReorder =
    isScreenSharing ||
    remoteParticipants.some(
      (p) => hasLiveScreenVideo(p.screenStream) || (p.isScreenShare && hasLiveScreenVideo(p.screenStream))
    );

  const participants = useMeetingParticipants({
    enabled: !isJoining && !hasLeftMeeting,
    remoteParticipants,
    localParticipant,
    reactions,
    activeSpeakerId,
    pinnedParticipantId,
    skipSpeakerReorder,
  });

  const activeScreenSharer = findActiveScreenSharer(participants);
  const videoEffectsPolicy = useMemo(
    () => getMeetVideoEffectsPolicy(participants.length),
    [participants.length]
  );

  useEffect(() => {
    if (activeScreenSharer && pinnedParticipantId !== activeScreenSharer.id && !isScreenSharing) {
      setPinnedParticipantId(activeScreenSharer.id);
    } else if (!activeScreenSharer && pinnedParticipantId) {
      setPinnedParticipantId(null);
    }
  }, [activeScreenSharer?.id, isScreenSharing, pinnedParticipantId, activeScreenSharer]);

  useEffect(() => {
    const speaker = participants.find((p) => p.isSpeaking && p.isAudioOn);
    if (speaker && !speaker.isLocal && speaker.id !== activeSpeakerId) {
      setActiveSpeakerId(speaker.id);
    }
  }, [participants, activeSpeakerId]);

  useEffect(() => {
    if (isJoining || hasLeftMeeting) return;
    const remoteIds = new Set(participants.filter((p) => !p.isLocal).map((p) => p.id));
    if (prevRemoteIdsRef.current === null) {
      prevRemoteIdsRef.current = remoteIds;
      return;
    }
    remoteIds.forEach((id) => {
      if (!prevRemoteIdsRef.current!.has(id)) {
        playJoinSound();
      }
    });
    prevRemoteIdsRef.current = remoteIds;
  }, [participants, isJoining, hasLeftMeeting]);

  useEffect(() => {
    if (hasLeftMeeting) prevRemoteIdsRef.current = null;
  }, [hasLeftMeeting]);

  const prevHandRaisedRef = useRef<Record<string, boolean>>({});
  useEffect(() => {
    participants.forEach((p) => {
      if (!p.isLocal && p.isHandRaised && !prevHandRaisedRef.current[p.id]) {
        playHandRaiseSound();
      }
      prevHandRaisedRef.current[p.id] = !!p.isHandRaised;
    });
  }, [participants, playHandRaiseSound]);

  const fetchMeeting = async () => {
    try {
      setIsLoading(true);
      const response = await authFetch(`/api/meetings/${id}`);
      if (!response.ok) throw new Error("Failed to fetch meeting");

      const data = await response.json();
      setMeeting(data.meeting ?? data);
      setIsGuest(data.isGuest === true);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load meeting",
      });
      navigate(isGuest ? "/login" : "/meetings", { replace: true });
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinMeeting = async () => {
    try {
      if (!stream) {
        // Start with camera and mic off to match pre-join state (user had them off in lobby)
        await initializeMedia({ startWithVideo: false, startWithAudio: false });
      }

      // Local participant list is built by useMeetingParticipants once SFU connects
      setIsJoining(false);

      toast({
        title: "Joined Meeting",
        description: "You are now in the meeting",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Camera/Mic Error",
        description: mediaError || "Failed to access camera or microphone",
      });
    }
  };

  const handleLeave = useCallback(() => {
    // Stop recording if active
    if (isRecording) {
      stopRecording();
    }
    // Stop all media streams
    stopAllStreams();

    if (isGuest) {
      navigate("/login", { replace: true });
      return;
    }

    // Set left meeting state (don't navigate away)
    setHasLeftMeeting(true);
    setPinnedParticipantId(null);

    toast({
      title: "Left Meeting",
      description: "You have left the meeting. You can rejoin if the meeting is still active.",
    });
  }, [stopAllStreams, toast, isRecording, stopRecording, isGuest, navigate]);

  // Handler to rejoin the meeting
  const handleRejoin = useCallback(async () => {
    try {
      setHasLeftMeeting(false);
      setIsJoining(false);
      setPinnedParticipantId(null);

      // Re-initialize media with camera/mic off by default (user can turn on after rejoining)
      await initializeMedia({ startWithVideo: false, startWithAudio: false });

      toast({
        title: "Rejoined Meeting",
        description: "Welcome back to the meeting!",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to rejoin meeting",
      });
    }
  }, [initializeMedia, user, toast, effectiveUserId, effectiveUserName, isGuest, guestName]);

  // Handler to go back to meetings list
  const handleGoToMeetings = useCallback(() => {
    navigate("/meetings");
  }, [navigate]);

  const handleDeviceChange = useCallback(
    async (type: "video" | "audio" | "speaker", deviceId: string) => {
      if (type === "speaker") {
        setSpeakerDeviceId(deviceId);
        return;
      }
      try {
        await switchDevice(type, deviceId);
      } catch {
        toast({
          variant: "destructive",
          title: "Device error",
          description: `Could not switch ${type === "video" ? "camera" : "microphone"}.`,
        });
      }
    },
    [switchDevice, toast]
  );

  // Recording handlers
  const handleStartRecording = useCallback(async () => {
    if (!canRecordMeetings) {
      meetRecordingLog.warn("start.denied", { reason: "plan_module" });
      toast({
        variant: "destructive",
        title: "Recording unavailable",
        description: "Upgrade to Business to record meetings.",
      });
      return;
    }

    const recordParticipants = participants.map((p) => ({
      stream: p.stream,
      screenStream: p.screenStream,
      isVideoOn: p.isVideoOn,
      isScreenShare: p.isScreenShare,
    }));

    const hasAnyVideo = recordParticipants.some(
      (p) =>
        p.stream?.getVideoTracks().some((t) => t.readyState === "live" && t.enabled) ||
        p.screenStream?.getVideoTracks().some((t) => t.readyState === "live")
    );

    if (!hasAnyVideo) {
      meetRecordingLog.warn("start.denied", { reason: "no_live_video" });
      toast({
        variant: "destructive",
        title: "Recording Error",
        description: "Turn on your camera or start screen share before recording.",
      });
      return;
    }

    const localShare = isScreenSharing && hasLiveScreenVideo(screenStream);
    const remoteSharer =
      participants.find((p) => !p.isLocal && hasLiveScreenVideo(p.screenStream)) ??
      participants.find((p) => !p.isLocal && p.isScreenShare && hasLiveScreenVideo(p.screenStream));
    const remoteShare = !localShare && !!remoteSharer && hasLiveScreenVideo(remoteSharer.screenStream);
    const sharingActive = localShare || remoteShare;

    const sourceVideos = videoGridRef.current
      ? Array.from(videoGridRef.current.querySelectorAll("video")).filter(
        (v) => v.videoWidth > 0 && v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
      )
      : [];

    meetRecordingLog.info("start.requested", {
      meetingId: meetingRoomId,
      participants: recordParticipants.length,
      layout: sharingActive ? "screen-share" : "grid",
      sourceVideos: sourceVideos.length,
    });

    const started = await startRecording({
      participants: recordParticipants,
      screenShareStream: localShare
        ? screenStream
        : remoteShare
          ? remoteSharer?.screenStream ?? null
          : null,
      layout: sharingActive ? "screen-share" : "grid",
      sourceVideos,
      getSourceVideos: () => {
        if (!videoGridRef.current) return [];
        return Array.from(videoGridRef.current.querySelectorAll("video")).filter(
          (v) =>
            v.videoWidth > 0 &&
            v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
        );
      },
    });

    if (started) {
      toast({
        title: "Recording Started",
        description: "Keep camera or screen share on until you stop.",
      });
    } else {
      toast({
        variant: "destructive",
        title: "Could not start recording",
        description: "Turn on camera or screen share and try again.",
      });
    }
  }, [canRecordMeetings, participants, startRecording, toast, isScreenSharing, screenStream, meetingRoomId]);

  const handleStopRecording = useCallback(async () => {
    meetRecordingLog.info("stop.requested", { meetingId: meetingRoomId });
    const recording = await stopRecording();
    if (!recording?.blob.size) {
      meetRecordingLog.warn("stop.empty", { meetingId: meetingRoomId });
      toast({
        variant: "destructive",
        title: "Recording failed",
        description: isVideoEnabled || isScreenSharing
          ? "Record for at least 3–5 seconds with camera or screen share on, then stop."
          : "Turn your camera on (or share your screen) before and during recording.",
      });
      return null;
    }

    if (!isGuest) {
      setIsRecordingsOpen(true);
      setIsChatOpen(false);
      setIsParticipantsOpen(false);
      setSavingRecordingId(recording.id);
      setUploadProgress({ recordingId: recording.id, percent: 0 });
      setUploadError(null);
      meetRecordingLog.info("upload.started", {
        meetingId: meetingRoomId,
        fileName: recording.fileName,
        sizeBytes: recording.blob.size,
      });
      try {
        const result = await uploadOrgBlob(recording.blob, recording.fileName, {
          source: "meeting",
          sourceId: meetingRoomId || undefined,
          queryClient,
          userId: user?.id,
          onProgress: (percent) =>
            setUploadProgress({ recordingId: recording.id, percent }),
        });
        markRecordingSavedToServer(recording.id, {
          fileId: result.fileId,
          url: result.url,
          name: result.name,
          sizeBytes: result.sizeBytes,
        });
        const usage =
          result.storageUsedBytes != null && result.storageLimitBytes != null
            ? formatStorageUsage(result.storageUsedBytes, result.storageLimitBytes)
            : null;
        toast({
          title: "Saved to org storage",
          description: usage
            ? `${result.name} uploaded. Org storage: ${usage}.`
            : `${result.name} uploaded to Hetzner org storage.`,
        });
        setRecordingsLibraryRefreshKey((k) => k + 1);
        setUploadError(null);
        meetRecordingLog.info("upload.success", {
          meetingId: meetingRoomId,
          fileId: result.fileId,
          url: result.url,
          sizeBytes: result.sizeBytes,
          storageUsedBytes: result.storageUsedBytes,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not upload to org storage.";
        setUploadError({ recordingId: recording.id, message });
        meetRecordingLog.error("upload.failed", {
          meetingId: meetingRoomId,
          message,
        });
        toast({
          variant: "destructive",
          title: "Upload failed",
          description: `${message} Use the Recordings panel to retry or save to device.`,
        });
      } finally {
        setSavingRecordingId(null);
        setUploadProgress(null);
      }
    } else {
      toast({
        title: "Recording ready",
        description: "Sign in to save to org storage, or download from the Recordings panel.",
      });
    }

    return recording;
  }, [
    stopRecording,
    toast,
    isGuest,
    meetingRoomId,
    queryClient,
    user?.id,
    markRecordingSavedToServer,
    isVideoEnabled,
    isScreenSharing,
  ]);

  const handleRecordingStopped = useCallback(() => {
    setIsRecordingsOpen(true);
    setIsChatOpen(false);
    setIsParticipantsOpen(false);
  }, []);

  const handleSaveRecordingLocally = useCallback(
    (recordingId: string) => {
      const saved = downloadSavedRecording(recordingId, meeting?.title || "meeting");
      if (saved) {
        toast({
          title: "Download started",
          description: "Check your browser Downloads folder for the .webm file.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Download failed",
          description: "This recording is no longer available in this tab.",
        });
      }
    },
    [downloadSavedRecording, meeting?.title, toast]
  );

  const handleSaveRecordingToServer = useCallback(
    async (recordingId: string) => {
      if (isGuest) {
        toast({
          variant: "destructive",
          title: "Sign in required",
          description: "Only signed-in workspace members can save to org storage.",
        });
        return;
      }

      const entry = savedRecordings.find((r) => r.id === recordingId);
      if (!entry || entry.serverFile) return;

      setSavingRecordingId(recordingId);
      setUploadProgress({ recordingId, percent: 0 });
      setUploadError(null);
      try {
        const result = await uploadOrgBlob(entry.blob, entry.fileName, {
          source: "meeting",
          sourceId: meetingRoomId || undefined,
          queryClient,
          userId: user?.id,
          onProgress: (percent) => setUploadProgress({ recordingId, percent }),
        });
        markRecordingSavedToServer(recordingId, {
          fileId: result.fileId,
          url: result.url,
          name: result.name,
          sizeBytes: result.sizeBytes,
        });
        const usage =
          result.storageUsedBytes != null && result.storageLimitBytes != null
            ? formatStorageUsage(result.storageUsedBytes, result.storageLimitBytes)
            : null;
        toast({
          title: "Saved to org storage",
          description: usage
            ? `${result.name} uploaded. Org storage: ${usage}.`
            : `${result.name} uploaded to Hetzner org storage.`,
        });
        setRecordingsLibraryRefreshKey((k) => k + 1);
        setUploadError(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Could not save recording to storage.";
        setUploadError({ recordingId, message });
        toast({
          variant: "destructive",
          title: "Upload failed",
          description: message,
        });
      } finally {
        setSavingRecordingId(null);
        setUploadProgress(null);
      }
    },
    [isGuest, savedRecordings, meetingRoomId, queryClient, user?.id, markRecordingSavedToServer, toast]
  );

  const handlePauseRecording = useCallback(() => {
    if (isRecordingPaused) {
      resumeRecording();
      toast({
        title: "Recording Resumed",
        description: "Recording has resumed",
      });
    } else {
      pauseRecording();
      toast({
        title: "Recording Paused",
        description: "Recording is paused",
      });
    }
  }, [isRecordingPaused, pauseRecording, resumeRecording, toast]);

  const handleDownloadRecording = useCallback(
    (blobOverride?: Blob | null) => {
      const saved = downloadRecording(meeting?.title || "meeting", blobOverride);
      if (saved) {
        toast({
          title: "Download Started",
          description: "Check your browser Downloads folder for the .webm file.",
        });
      } else {
        toast({
          variant: "destructive",
          title: "Download failed",
          description: "No recording available. Stop recording first, then download.",
        });
      }
    },
    [downloadRecording, meeting?.title, toast]
  );

  const handleUploadToYouTube = useCallback(async () => {
    if (!recordedBlob) {
      toast({
        variant: "destructive",
        title: "Upload Error",
        description: "No recording available to upload",
      });
      return;
    }

    toast({
      title: "Uploading to YouTube",
      description: "This may take a few minutes...",
    });

    const result = await uploadToYouTube(
      meeting?.title || "Meeting Recording",
      `Recording from ${new Date().toLocaleDateString()}`,
      true
    );

    if (result.success) {
      toast({
        title: "Upload Successful",
        description: `Video uploaded! ID: ${result.videoId}`,
      });
    } else {
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description: result.error || "Could not upload to YouTube",
      });
    }
  }, [recordedBlob, uploadToYouTube, meeting?.title, toast]);

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      stopScreenShare();
    } else {
      try {
        await startScreenShare();
        // When we start sharing, signal to others
        toast({
          title: "Screen Sharing",
          description: "You are now sharing your screen",
        });
      } catch (error) {
        toast({
          variant: "destructive",
          title: "Screen Share Error",
          description: "Failed to start screen sharing",
        });
      }
    }
  };

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    const message: ChatMessage = {
      id: Date.now().toString(),
      senderId: effectiveUserId,
      senderName: effectiveUserName,
      message: newMessage,
      timestamp: new Date(),
    };

    // Emit to socket room
    emit("chat-message", { roomId: meetingRoomId, message });

    // Note: The server broadcasts to everyone in the room (including sender)
    // so we don't necessarily need to set it here if we want to wait for echo.
    // But for better UX, we can set it locally or rely on server echo.
    // Our server uses io.to(roomId).emit which includes the sender.
    // However, Chat.tsx (real chat) usually expects to ONLY receive from others.
    // Let's see how signaling.ts handles it.
    // io.to(roomId).emit("chat-message", message) -> includes sender.
    // socket.to(roomId).emit -> excludes sender.
    // If we use io.to, we should NOT set it locally here to avoid duplicates.
    // In signaling.ts line 40: io.to(roomId).emit("chat-message", message);

    // So let's NOT update local state here, just clear input.
    setNewMessage("");
  };

  const handleMuteParticipant = useCallback((targetUserId: string) => {
    if (!id) return;

    emit("mute-participant", { roomId: meetingRoomId, targetUserId, type: "audio" });

    const targetParticipant = participants.find(p => p.id === targetUserId);
    toast({
      title: "Participant Muted",
      description: `You have muted ${targetParticipant?.name || "the participant"}.`,
    });
  }, [id, emit, participants, toast]);

  const meetingInviteLink = useMemo(() => {
    if (typeof window === "undefined") return "";
    const roomId = meetingRoomId || id || "";
    if (!roomId) return "";
    return `${window.location.origin}/meetings/${roomId}`;
  }, [meetingRoomId, id]);

  const meetingInviteLinkLabel = useMemo(() => {
    if (!meetingInviteLink) return "—";
    try {
      const url = new URL(meetingInviteLink);
      const full = `${url.host}${url.pathname}`;
      return full.length > 34 ? `${full.slice(0, 34)}…` : full;
    } catch {
      return meetingInviteLink.length > 34
        ? `${meetingInviteLink.slice(0, 34)}…`
        : meetingInviteLink;
    }
  }, [meetingInviteLink]);

  const handleCopyInviteLink = useCallback(async () => {
    if (!meetingInviteLink) return;
    try {
      await navigator.clipboard.writeText(meetingInviteLink);
      setInviteLinkCopied(true);
      toast({
        title: "Meeting link copied",
        description: "Share it so others can join this meeting.",
      });
      window.setTimeout(() => setInviteLinkCopied(false), 2000);
    } catch {
      toast({
        variant: "destructive",
        title: "Could not copy",
        description: "Clipboard access was denied.",
      });
    }
  }, [meetingInviteLink, toast]);

  const handleDisableParticipantVideo = useCallback((targetUserId: string) => {
    if (!id) return;

    emit("mute-participant", { roomId: meetingRoomId, targetUserId, type: "video" });

    const targetParticipant = participants.find(p => p.id === targetUserId);
    toast({
      title: "Camera disabled",
      description: `You turned off ${targetParticipant?.name || "the participant"}'s camera.`,
    });
  }, [id, emit, participants, toast]);

  // Pre-join screen
  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-background via-card to-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <div className="w-16 h-16 mx-auto mb-4 relative">
            <div className="absolute inset-0 rounded-full border-4 border-t-primary animate-spin"></div>
          </div>
          <p className="text-muted-foreground">Loading meeting...</p>
        </motion.div>
      </div>
    );
  }

  // Check if this is an invite-only meeting and the user hasn't accepted yet
  const isOrganizer = !!meetingOrganizerId && !!user?.id && meetingOrganizerId === user.id;

  const userParticipant = meeting?.participants?.find((p: any) => {
    if (user?.id && p.id === user.id) return true;
    if (user?.email && p.id.toLowerCase().trim() === user.email.toLowerCase().trim()) return true;
    return false;
  });

  const isInviteOnlyNotAccepted =
    meeting?.accessType === "invite-only" &&
    !isOrganizer &&
    (!userParticipant || userParticipant.status !== "accepted");

  const handleAcceptInvite = async () => {
    try {
      setIsAcceptingInvite(true);
      const response = await authFetch(
        `/api/meetings/${id}/respond?status=accepted&email=${encodeURIComponent(user?.email || "")}`,
        {
          headers: {
            "Accept": "application/json"
          }
        }
      );

      if (!response.ok) throw new Error("Failed to accept invitation");

      toast({
        title: "Invitation Accepted",
        description: "You have successfully accepted the invite. Loading lobby...",
      });

      // Reload meeting details to refresh status
      await fetchMeeting();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to accept the invitation. Please try again.",
      });
    } finally {
      setIsAcceptingInvite(false);
    }
  };

  if (isInviteOnlyNotAccepted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-card to-background p-4 md:p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md space-y-6 rounded-lg border border-border bg-card/80 p-5 shadow-2xl backdrop-blur-xl md:p-8"
        >
          <div className="w-16 h-16 bg-amber-500/20 border border-amber-500/40 rounded-lg flex items-center justify-center mx-auto text-amber-400">
            <Shield size={32} />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold">Invite Only Meeting</h1>
            <p className="text-muted-foreground text-sm">
              This meeting is invite-only. You must accept the invitation to join.
            </p>
          </div>

          <div className="bg-foreground/50 rounded-lg p-4 border border-border/50 text-left space-y-2">
            <p className="text-sm text-muted-foreground font-semibold uppercase tracking-wider">Meeting Details</p>
            <p className="font-semibold text-primary-foreground dark:text-foreground">{meeting?.title}</p>
            {meeting?.description && <p className="text-sm text-muted-foreground line-clamp-2">{meeting.description}</p>}
            <p className="text-sm text-muted-foreground">
              Scheduled for: {meeting?.startTime ? new Date(meeting.startTime).toLocaleString() : "Now"}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground dark:text-foreground font-semibold py-6 text-lg rounded-lg shadow-lg shadow-primary/20 transition-all cursor-pointer"
              onClick={handleAcceptInvite}
              disabled={isAcceptingInvite || !user?.email}
            >
              {isAcceptingInvite ? "Accepting..." : "Accept Invite & Join"}
            </Button>
            <Button
              variant="ghost"
              className="w-full text-muted-foreground hover:text-primary-foreground dark:text-foreground"
              onClick={() => navigate("/meetings")}
            >
              <ArrowLeft size={16} className="mr-2" />
              Back to Meetings
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  // Guest name required before any meeting UI (including Agora rooms)
  if (isGuest && !hasEnteredGuestName) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-card to-background p-4 md:p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-2xl md:p-8"
        >
          <div className="w-16 h-16 bg-primary rounded-lg flex items-center justify-center mx-auto mb-6 text-3xl font-bold">
            G
          </div>
          <h1 className="text-2xl font-bold mb-2">Join as Guest</h1>
          <p className="text-muted-foreground mb-6">Enter your name to join the meeting</p>

          <div className="space-y-4">
            <Input
              placeholder="Your Name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="bg-foreground border-border text-primary-foreground dark:text-foreground py-6 text-lg"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && guestName.trim()) {
                  setHasEnteredGuestName(true);
                }
              }}
            />
            <Button
              className="w-full bg-primary hover:bg-primary py-6 text-lg font-semibold"
              disabled={!guestName.trim()}
              onClick={() => setHasEnteredGuestName(true)}
            >
              Continue to Lobby
            </Button>
          </div>

          <p className="mt-6 text-sm text-muted-foreground">
            This is a public meeting. Anyone with the link can join.
          </p>
        </motion.div>
      </div>
    );
  }

  // If it's a room type, use the Agora UI for consistency
  if (meeting?.type === "room") {
    return (
      <AgoraMeetingRoom
        roomName={id || ""}
        onLeave={() => navigate(isGuest ? "/login" : "/meetings", { replace: true })}
        guestJoin={isGuest ? { userId: guestId, displayName: guestName.trim() } : undefined}
      />
    );
  }

  // Pre-join lobby
  if (isJoining && !hasLeftMeeting) {
    return (
      <div className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-background">
        <MeetingLobbyHeader
          title={meeting?.title || "Meeting"}
          participantCount={participants.length}
          meetingDuration={meetingDuration}
          meetingId={meetingRoomId || id || ""}
          isGuest={isGuest}
        />

        <div className="flex min-h-0 flex-1 overflow-y-auto bg-gradient-to-br from-background via-card to-background">
          <div className="flex min-h-full w-full flex-col items-center justify-center py-6 md:py-10 lg:py-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex w-full max-w-[1152px] flex-col items-stretch gap-6 px-4 md:gap-8 md:px-6 lg:gap-12 lg:px-8"
          >
            <div className="flex w-full flex-col items-center gap-1.5 md:gap-2">
              <p className="text-center mt-6 lg:mt-0 text-xl font-bold uppercase leading-tight tracking-[0.12em] text-foreground md:text-2xl md:leading-10 md:tracking-[0.2em] lg:text-3xl">
                Ready to join
              </p>
              {/* Show date & time of the meeting */}
              <p className="text-center text-sm font-normal leading-relaxed text-muted-foreground opacity-70 md:text-base lg:text-xl lg:leading-8 lg:tracking-[2.4px]">
                {meeting?.startTime
                  ? new Date(meeting.startTime).toLocaleString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  })
                  : "Now"}
              </p>
            </div>

            <div className="flex w-full flex-col items-stretch justify-center gap-5 lg:flex-row lg:items-stretch lg:gap-8">
              {/* Preview Card */}
              <Card className="relative flex min-h-[11rem] w-full flex-1 flex-col self-stretch overflow-hidden bg-card/50 shadow-2xl backdrop-blur-[6px] md:min-h-80 lg:min-h-96 lg:h-auto">
                <Badge
                  variant="outline"
                  className="absolute right-2 top-2 z-20 gap-1.5 bg-background/40 px-2 py-0.5 text-xs text-success backdrop-blur-[6px] hover:bg-background/40 md:right-4 md:top-4 md:gap-2 md:px-3 md:py-1 md:text-sm"
                >
                  <span className="size-1.5 rounded-full bg-success md:size-2" />
                  Ready
                </Badge>
                <div className="flex min-h-0 flex-1 flex-col bg-foreground dark:bg-gray-800">
                  {/* Video/Avatar Area */}
                  <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
                    {/* Always render video element, but hide when camera is off */}
                    <video
                      autoPlay
                      playsInline
                      muted
                      ref={previewVideoRef}
                      className={cn(
                        "w-full h-full object-cover transform -scale-x-100 absolute inset-0",
                        (!stream || !isVideoEnabled) && "invisible"
                      )}
                      style={{ filter: getCSSFilter() }}
                    />

                    {/* Show avatar when camera is off */}
                    {(!stream || !isVideoEnabled) && (
                      <div className="text-center z-10">
                        {isMediaLoading ? (
                          <>
                            <div className="mx-auto mb-2 flex size-14 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary md:mb-3 md:size-20">
                              <div className="size-6 animate-spin rounded-full border-3 border-primary-foreground border-t-transparent md:size-8" />
                            </div>
                            <p className="text-xs text-background/70 dark:text-muted-foreground md:text-sm">Accessing camera...</p>
                          </>
                        ) : mediaError ? (
                          <>
                            <div className="mx-auto mb-2 flex size-14 items-center justify-center rounded-lg border-2 border-destructive bg-destructive/20 text-2xl font-bold text-destructive md:mb-3 md:size-20 md:text-3xl">
                              !
                            </div>
                            <p className="max-w-[200px] text-xs text-destructive md:text-sm">{mediaError}</p>
                          </>
                        ) : (
                          <>
                            <div className="mx-auto mb-2 flex size-14 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary text-2xl font-bold text-primary-foreground md:mb-3 md:size-20 md:text-3xl">
                              {isGuest ? guestName[0] : (user?.firstName?.[0] || "U")}
                            </div>
                            <p className="text-xs text-background/70 dark:text-muted-foreground md:text-sm">
                              {!stream ? "Click camera to start" : "Camera is off"}
                            </p>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Preview controls - Fixed at bottom */}
                  <div className="flex justify-center gap-2.5 py-2 md:gap-4 md:py-4">
                    <Button
                      variant={stream && isAudioEnabled ? "secondary" : "destructive"}
                      size="icon"
                      disabled={isMediaLoading || !stream}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (stream) {
                          toggleAudio();
                          toast({
                            title: isAudioEnabled ? "Microphone Off" : "Microphone On",
                          });
                        }
                      }}
                      className="size-8 cursor-pointer rounded-lg md:size-12 md:rounded-xl"
                      title={!stream ? "Enable camera first" : stream && isAudioEnabled ? "Mute microphone" : "Unmute microphone"}
                    >
                      {isMediaLoading ? (
                        <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent md:size-5" />
                      ) : stream && isAudioEnabled ? (
                        <Mic className="size-4 md:size-5" />
                      ) : (
                        <MicOff className="size-4 md:size-5" />
                      )}
                    </Button>
                    <Button
                      variant={stream && isVideoEnabled ? "secondary" : "destructive"}
                      size="icon"
                      disabled={isMediaLoading}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!stream) {
                          toast({
                            title: "Requesting Camera Access...",
                            description: "Please allow camera and microphone permissions",
                          });
                          initializeMedia()
                            .then(() => {
                              toast({
                                title: "Camera Ready!",
                                description: "Camera and microphone are now active",
                              });
                            })
                            .catch((err) => {
                              toast({
                                variant: "destructive",
                                title: "Camera Error",
                                description: err?.message || "Failed to access camera. Check browser permissions.",
                              });
                            });
                        } else {
                          toggleVideo();
                          toast({
                            title: isVideoEnabled ? "Camera Off" : "Camera On",
                          });
                        }
                      }}
                      className="size-8 cursor-pointer rounded-lg md:size-12 md:rounded-xl"
                      title={stream && isVideoEnabled ? "Turn off camera" : "Turn on camera"}
                    >
                      {isMediaLoading ? (
                        <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent md:size-5" />
                      ) : stream && isVideoEnabled ? (
                        <Video className="size-4 md:size-5" />
                      ) : (
                        <VideoOff className="size-4 md:size-5" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsSettingsOpen(true);
                      }}
                      className="size-8 cursor-pointer rounded-lg text-background/70 hover:text-background dark:text-muted-foreground dark:hover:text-primary-foreground dark:text-foreground md:size-12 md:rounded-xl"
                      title="Settings"
                    >
                      <Settings className="size-4 md:size-5" />
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Meeting Info */}
              <div className="flex w-full shrink-0 flex-col items-stretch justify-between gap-3 self-stretch md:gap-4 lg:w-96 lg:min-h-0">
                <div className="flex w-full flex-col items-stretch gap-2.5 md:gap-4">
                  <div className="inline-flex w-full items-center justify-start gap-2.5 rounded-lg border border-y border-r border-border border-l-4 border-l-primary bg-card/80 p-3 backdrop-blur-[6px] md:gap-4 md:p-5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-primary/20 md:size-10">
                      <ShieldCheck className="size-4 text-primary md:size-[18px]" />
                    </div>
                    <div className="inline-flex min-w-0 flex-col items-start justify-start">
                      <p className="text-xs font-bold uppercase leading-4 tracking-wide text-foreground md:text-sm">
                        Secured Meeting
                      </p>
                      <p className="text-[11px] font-normal leading-4 text-muted-foreground md:text-sm">
                        End-to-end encrypted video
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex w-full items-center justify-start gap-2.5 rounded-lg border border-y border-r border-border border-l-4 border-l-emerald-500 bg-card/80 p-3 backdrop-blur-[6px] md:gap-4 md:p-5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-emerald-600/20 md:size-10">
                      <Globe className="size-4 text-emerald-400 md:size-[18px]" />
                    </div>
                    <div className="inline-flex min-w-0 flex-col items-start justify-start">
                      <p className="text-xs font-bold uppercase leading-4 tracking-wide text-foreground md:text-sm">
                        Global Network
                      </p>
                      <p className="text-[11px] font-normal leading-4 text-muted-foreground md:text-sm">
                        Low latency worldwide
                      </p>
                    </div>
                  </div>

                  <div className="flex w-full flex-col items-start justify-start pt-2 md:pt-4">
                    <div className="flex w-full flex-col items-start justify-start gap-1.5 px-1 md:gap-2">
                      <div className="inline-flex w-full items-center justify-start gap-2">
                        <Users className="size-3 shrink-0 text-muted-foreground md:size-3.5" />
                        <p className="text-[11px] font-medium uppercase leading-4 tracking-wide text-muted-foreground md:text-sm">
                          {(meeting?.participants?.length || 0) + 1} participants active
                        </p>
                      </div>
                      <div className="inline-flex w-full items-start justify-start overflow-hidden">
                        {(() => {
                          const roster = [
                            {
                              id: "you",
                              name: isGuest ? guestName || "Guest" : user?.firstName || "You",
                              avatarUrl: isGuest ? undefined : user?.avatarUrl,
                            },
                            ...((meeting?.participants as Array<{
                              _id?: string;
                              id?: string;
                              firstName?: string;
                              name?: string;
                              avatarUrl?: string;
                            }> | undefined) || []).map((p) => ({
                              id: p._id || p.id || p.name || "p",
                              name: p.firstName || p.name || "User",
                              avatarUrl: p.avatarUrl,
                            })),
                          ];
                          const visible = roster.slice(0, 3);
                          const overflow = Math.max(0, roster.length - 3);

                          return (
                            <>
                              {visible.map((person, index) => (
                                <Avatar
                                  key={`${person.id}-${index}`}
                                  className={cn(
                                    "size-7 rounded-full ring-2 ring-background md:size-8",
                                    index > 0 && "-ml-2"
                                  )}
                                >
                                  {person.avatarUrl && (
                                    <AvatarImage src={person.avatarUrl} alt={person.name} />
                                  )}
                                  <AvatarFallback className="rounded-xl bg-muted text-xs font-bold text-foreground md:text-sm">
                                    {(person.name?.[0] || "U").toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                              ))}
                              {overflow > 0 && (
                                <div className="-ml-2 inline-flex size-7 items-center justify-center rounded-xl bg-muted text-xs font-bold text-primary-foreground ring-2 ring-background dark:text-foreground md:size-8 md:text-sm">
                                  +{overflow}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-auto flex w-full flex-col items-stretch gap-1.5 pt-2 md:gap-2 md:pt-4">
                  <Button
                    size="lg"
                    onClick={handleJoinMeeting}
                    disabled={isMediaLoading}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 text-base font-semibold leading-6 text-primary-foreground shadow-[0px_12px_20px_0px_rgba(59,130,246,0.25)] hover:bg-primary/90 dark:text-foreground md:h-14 md:py-3 md:text-xl md:leading-7 lg:mb-2 lg:h-16 lg:text-2xl lg:leading-8"
                  >
                    {isMediaLoading ? "Connecting..." : "Join Meeting"}
                    {!isMediaLoading && <ArrowRight size={16} className="md:size-4" />}
                  </Button>
                  <p className="w-full text-center text-[11px] font-normal leading-4 text-muted-foreground opacity-50 md:text-sm">
                    By joining, you agree to our Terms & Privacy Policy
                  </p>
                </div>
              </div>
            </div>

            {/* Settings Dialog */}
            <SettingsDialog
              open={isSettingsOpen}
              onOpenChange={setIsSettingsOpen}
              currentStream={stream}
              onDeviceChange={handleDeviceChange}
              effectsPerformanceWarning={videoEffectsPolicy.reason}
            />
          </motion.div>
          </div>
        </div>
      </div>
    );
  }

  // Left meeting screen - show rejoin option
  if (hasLeftMeeting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-card to-background p-4 md:p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md"
        >
          <Card className="border-border bg-card/80 p-6 backdrop-blur-xl md:p-8">
            <div className="text-center">
              {/* Meeting ended icon */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="w-20 h-20 mx-auto mb-6 rounded-lg bg-gradient-to-br from-primary/20 to-primary/20 flex items-center justify-center"
              >
                <Video size={40} className="text-primary" />
              </motion.div>

              <h2 className="text-2xl font-bold text-primary-foreground dark:text-foreground mb-2">You left the meeting</h2>
              <p className="text-muted-foreground mb-6">
                {meeting?.title || "Meeting"}
              </p>

              {/* Meeting duration */}
              <div className="flex items-center justify-center gap-2 text-muted-foreground mb-8">
                <Clock size={16} className="text-primary" />
                <span>Duration: {formatDuration(meetingDuration)}</span>
              </div>

              {/* Action buttons */}
              <div className="space-y-3">
                <Button
                  size="lg"
                  onClick={handleRejoin}
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground dark:text-foreground font-semibold py-5 text-lg rounded-lg"
                >
                  <Video size={20} className="mr-2" />
                  Rejoin Meeting
                </Button>

                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleGoToMeetings}
                  className="w-full border-border text-muted-foreground hover:bg-muted hover:text-primary-foreground dark:text-foreground py-5 rounded-lg"
                >
                  <ArrowLeft size={16} className="mr-2" />
                  Back to Meetings
                </Button>
              </div>

              {/* Meeting info */}
              <div className="mt-8 pt-6 border-t border-border">
                <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Users size={14} />
                    <span>{participants.length} were in meeting</span>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  const localShareLive = hasLiveScreenVideo(screenStream);
  const remoteShareLive =
    !localShareLive &&
    !!activeScreenSharer &&
    hasLiveScreenVideo(activeScreenSharer.screenStream);
  const screenShareActive = localShareLive || remoteShareLive;

  const meetConnectionStatus =
    connectionStatus === "failed"
      ? "failed"
      : !isConnected || isReconnecting || connectionStatus === "reconnecting"
        ? "reconnecting"
        : "connected";

  const sidePanelOpen = isChatOpen || isParticipantsOpen || isRecordingsOpen;
  const closeSidePanels = () => {
    setIsChatOpen(false);
    setIsParticipantsOpen(false);
    setIsRecordingsOpen(false);
  };

  const sidePanelContent = (
    <>
              {isRecordingsOpen && (
                <MeetingRecordingsPanel
                  recordings={savedRecordings}
                  onClose={() => setIsRecordingsOpen(false)}
                  onSaveLocal={handleSaveRecordingLocally}
                  onSaveServer={handleSaveRecordingToServer}
                  savingId={savingRecordingId}
                  uploadProgress={uploadProgress}
                  uploadError={uploadError}
                  canSaveToServer={!isGuest}
                  meetingId={meetingRoomId || undefined}
                  showSavedLibrary={!isGuest && canRecordMeetings}
                  libraryRefreshKey={recordingsLibraryRefreshKey}
                />
              )}

              {/* Chat Panel */}
              {isChatOpen && !isRecordingsOpen && (
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-between border-b border-border p-4">
                    <div className="flex items-start gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          setIsParticipantsOpen(true);
                          setIsChatOpen(false);
                        }}
                        className="inline-flex flex-col items-center justify-center pb-1.5 pt-0.5"
                      >
                        <span className="text-center text-sm font-bold leading-4 tracking-wide text-muted-foreground">
                          Participants ({participants.length})
                        </span>
                      </button>
                      <div className="inline-flex flex-col items-center justify-center border-b-2 border-primary pb-1">
                        <span className="text-center text-sm font-bold leading-4 tracking-wide text-primary">
                          Chat
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsChatOpen(false)}
                      className="h-8 w-8 rounded-sm p-0 text-muted-foreground hover:text-primary-foreground dark:text-foreground"
                    >
                      <X size={14} />
                    </Button>
                  </div>

                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-4">
                      {chatMessages.map((msg) => {
                        const isOwnMessage = msg.senderId === effectiveUserId;
                        return (
                          <div
                            key={msg.id}
                            className={cn(
                              "inline-flex w-full flex-col justify-start gap-1",
                              isOwnMessage ? "items-end" : "items-start"
                            )}
                          >
                            <div className="inline-flex items-center gap-2">
                              <span className="text-sm font-normal leading-4 text-muted-foreground">
                                {msg.timestamp.toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                              <span className="text-sm font-medium leading-4 text-muted-foreground">
                                {isOwnMessage ? "You" : msg.senderName}
                              </span>
                            </div>
                            <div
                              className={cn(
                                "flex max-w-[85%] flex-col items-start justify-start p-3",
                                isOwnMessage
                                  ? "rounded-bl-sm rounded-br-sm rounded-tl-sm bg-primary"
                                  : "rounded-bl-sm rounded-br-sm rounded-tr-sm bg-muted"
                              )}
                            >
                              <p
                                className={cn(
                                  "text-sm font-normal leading-4",
                                  isOwnMessage
                                    ? "text-primary-foreground dark:text-foreground"
                                    : "text-primary-foreground dark:text-foreground"
                                )}
                              >
                                {msg.message}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                      {chatMessages.length === 0 && (
                        <p className="text-center text-muted-foreground text-sm py-8">
                          No messages yet. Start the conversation!
                        </p>
                      )}
                    </div>
                  </ScrollArea>

                  <div className="flex w-full flex-col items-start justify-start border-t border-border pt-4 px-4 pb-4">
                    <span className="text-sm h-0.5 bg-border w-full mb-4"></span>
                    <div className="relative inline-flex w-full items-end justify-center">
                      <Input
                        placeholder="Type a message..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                        className="h-auto flex-1 rounded-sm border-border bg-muted py-2.5 pl-4 pr-12 text-sm font-normal text-foreground"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={handleSendMessage}
                        className="absolute right-1.5 top-1/2 h-8 w-8 -translate-y-1/2 rounded-md p-0 text-primary-foreground dark:text-foreground hover:bg-muted hover:text-primary-foreground dark:text-foreground"
                        title="Send message"
                      >
                        <SendHorizonal size={16} />
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Participants Panel */}
              {isParticipantsOpen && !isChatOpen && !isRecordingsOpen && (
                <div className="h-full flex flex-col">
                  <div className="flex items-center justify-between border-b border-border p-4">
                    <div className="flex items-start gap-4">
                      <div className="inline-flex flex-col items-center justify-center border-b-2 border-primary pb-1">
                        <span className="text-center text-sm font-bold leading-4 tracking-wide text-primary">
                          Participants ({participants.length})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsChatOpen(true);
                          setIsParticipantsOpen(false);
                        }}
                        className="inline-flex flex-col items-center justify-center pb-1.5 pt-0.5"
                      >
                        <span className="text-center text-sm font-bold leading-4 tracking-wide text-muted-foreground">
                          Chat
                        </span>
                      </button>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsParticipantsOpen(false)}
                      className="h-8 w-8 rounded-sm p-0 text-muted-foreground hover:text-primary-foreground dark:text-foreground"
                    >
                      <X size={14} />
                    </Button>
                  </div>

                  <ScrollArea className="flex-1 p-4">
                    <div className="space-y-2">
                      {participants.map((participant) => (
                        <div
                          key={participant.id}
                          className="inline-flex w-full items-center justify-between gap-3 py-1"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary py-2 text-sm font-bold leading-4 tracking-wide text-primary-foreground dark:text-foreground">
                              {participant.avatar}
                            </div>
                            <div className="min-w-0 inline-flex flex-col items-start justify-start">
                              <p className="truncate text-sm font-normal leading-5">
                                <span className="text-foreground">{participant.name}</span>
                                {(participant.isLocal || participant.id === hostUserId) && (
                                  <span className="text-muted-foreground">
                                    {" "}
                                    (
                                    {[
                                      participant.isLocal ? "You" : null,
                                      participant.id === hostUserId ? "Host" : null,
                                    ]
                                      .filter(Boolean)
                                      .join(", ")}
                                    )
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-start gap-2">
                            {participant.isAudioOn ? (
                              <Mic size={20} className="text-emerald-400" />
                            ) : (
                              <MicOff size={20} className="text-destructive/70" />
                            )}
                            {participant.isVideoOn ? (
                              <Video size={20} className="text-emerald-400" />
                            ) : (
                              <VideoOff size={20} className="text-muted-foreground" />
                            )}

                            {isHost && !participant.isLocal && (
                              <>
                                {participant.isAudioOn && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleMuteParticipant(participant.id)}
                                    className="h-5 w-5 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                    title={`Mute ${participant.name}`}
                                  >
                                    <MicOff size={14} />
                                  </Button>
                                )}
                                {participant.isVideoOn && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDisableParticipantVideo(participant.id)}
                                    className="h-5 w-5 p-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                    title={`Turn off ${participant.name}'s camera`}
                                  >
                                    <VideoOff size={14} />
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                  <div className="shrink-0 border-t border-border p-4">
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="text-sm font-bold uppercase leading-4 tracking-wide text-foreground">
                        Meeting link
                      </p>
                      <p className="mt-1 pb-2 text-sm font-normal leading-4 text-muted-foreground">
                        Anyone with this link can join the meeting.
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-sm border border-border bg-muted p-2">
                        <p className="min-w-0 truncate text-sm font-medium leading-4 text-muted-foreground">
                          {meetingInviteLinkLabel}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleCopyInviteLink}
                          disabled={!meetingInviteLink}
                          className="h-7 w-7 shrink-0 p-0 text-muted-foreground hover:bg-muted hover:text-primary"
                          title="Copy meeting link"
                        >
                          {inviteLinkCopied ? (
                            <Check size={14} className="text-primary" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </Button>
                      </div>
                      <Button
                        type="button"
                        onClick={handleCopyInviteLink}
                        disabled={!meetingInviteLink}
                        className="mt-3 h-auto w-full rounded-sm bg-primary py-2 text-sm font-medium leading-4 text-primary-foreground dark:text-foreground hover:bg-primary/90"
                      >
                        Invite Others
                      </Button>
                    </div>
                  </div>
                </div>
              )}
    </>
  );

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden bg-background">
      <MeetingLobbyHeader
        title={meeting?.title || "Meeting"}
        participantCount={participants.length}
        meetingDuration={meetingDuration}
        meetingId={meetingRoomId || id || ""}
        isGuest={isGuest}
      />

      {/* Main Content - bottom padding so fixed Controls bar doesn't cover video */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-[88px]">
        {/* Video Grid Area */}
        <motion.div
          ref={videoGridRef as React.RefObject<HTMLDivElement>}
          className="relative z-0 min-h-0 flex-1 overflow-hidden p-1.5 md:p-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          <ConnectionBanner status={meetConnectionStatus} />
          <VideoGrid
            participants={participants}
            currentUserId={effectiveUserId}
            screenShareStream={
              localShareLive
                ? screenStream
                : remoteShareLive
                  ? activeScreenSharer!.screenStream
                  : null
            }
            isScreenSharing={screenShareActive}
            isLocalScreenSharing={localShareLive}
            sharingParticipantName={localShareLive ? "You" : (activeScreenSharer?.name || "Someone")}
            onStopScreenShare={handleToggleScreenShare}
            outputDeviceId={speakerDeviceId}
            onPinParticipant={setPinnedParticipantId}
            pinnedParticipantId={pinnedParticipantId}
            remoteControl={remoteControl}
            allowHeavyVideoEffects={shouldAllowMeetVideoEffects(participants.length)}
          />

          {/* Captions Overlay */}
          <div className="pointer-events-none absolute bottom-2 left-0 right-0 z-20 flex justify-center px-3 md:bottom-4 md:px-4">
            <div className="flex max-w-full flex-col items-center gap-2 sm:max-w-2xl">
              <AnimatePresence mode="popLayout">
                {captions.map((caption) => (
                  <motion.div
                    key={caption.id}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                    layout
                    className="rounded-lg border border-border bg-card/95 px-3 py-1.5 shadow-lg backdrop-blur-md md:px-4 md:py-2"
                  >
                    <p className="text-xs font-medium leading-relaxed text-primary-foreground dark:text-foreground sm:text-sm md:text-base">
                      <span className="mr-2 font-bold text-primary">{caption.userName}:</span>
                      {caption.text}
                    </p>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>

        {/* Side Panels — desktop inline rail */}
        <AnimatePresence>
          {sidePanelOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className="hidden shrink-0 overflow-hidden border-l border-border bg-card lg:block"
            >
              <div className="h-full w-80">{sidePanelContent}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Side Panels — mobile/tablet sheet (Meet/Zoom pattern) */}
      <Sheet
        open={sidePanelOpen && typeof window !== "undefined" && window.innerWidth < 1024}
        onOpenChange={(open) => {
          if (!open) closeSidePanels();
        }}
      >
        <SheetContent
          side="right"
          className="flex h-full w-full max-w-sm flex-col gap-0 border-border bg-card/95 p-0 lg:hidden [&>button]:right-3 [&>button]:top-3"
        >
          {sidePanelContent}
        </SheetContent>
      </Sheet>

      {/* Settings Dialog */}
      <SettingsDialog
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        currentStream={stream}
        onDeviceChange={handleDeviceChange}
        effectsPerformanceWarning={videoEffectsPolicy.reason}
      />
      <Controls
        onLeave={handleLeave}
        onToggleChat={() => {
          setIsChatOpen(!isChatOpen);
          setIsParticipantsOpen(false);
          setIsRecordingsOpen(false);
        }}
        onToggleParticipants={() => {
          setIsParticipantsOpen(!isParticipantsOpen);
          setIsChatOpen(false);
          setIsRecordingsOpen(false);
        }}
        onToggleRecordings={() => {
          setIsRecordingsOpen(!isRecordingsOpen);
          setIsChatOpen(false);
          setIsParticipantsOpen(false);
        }}
        isChatOpen={isChatOpen}
        isParticipantsOpen={isParticipantsOpen}
        isRecordingsOpen={isRecordingsOpen}
        recordingsCount={savedRecordings.length}
        meetingId={id}
        isAudioEnabled={isAudioEnabled}
        isVideoEnabled={isVideoEnabled}
        isScreenSharing={isScreenSharing}
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        isMediaLoading={isMediaLoading}
        // Recording props
        isRecording={isRecording}
        isRecordingPaused={isRecordingPaused}
        recordingDuration={recordingDuration}
        onStartRecording={handleStartRecording}
        onStopRecording={handleStopRecording}
        onRecordingStopped={handleRecordingStopped}
        onPauseRecording={handlePauseRecording}
        onResumeRecording={resumeRecording}
        onDownloadRecording={handleDownloadRecording}
        onUploadToYouTube={handleUploadToYouTube}
        hasRecordedBlob={!!recordedBlob}
        canRecord={canRecordMeetings}
        // Remote control props
        onRequestControl={() => {
          // Send control request to the screen sharer
          if (activeScreenSharer) {
            remoteControl.requestControl(activeScreenSharer.id);
            toast({
              title: "Control Request Sent",
              description: `Waiting for ${activeScreenSharer.name} to approve...`,
            });
          }
        }}
        onReleaseControl={remoteControl.releaseControl}
        isControlling={remoteControl.state.isControlling}
        isBeingControlled={remoteControl.state.isBeingControlled}
        controllerName={remoteControl.state.controllerName}
        hasPendingControlRequest={!!remoteControl.state.pendingRequest}
        onApproveControl={remoteControl.approveControlRequest}
        onDenyControl={remoteControl.denyControlRequest}
        pendingControllerName={remoteControl.state.pendingRequest?.fromName || null}
        // Screen share awareness
        isSomeoneElseScreenSharing={!!activeScreenSharer}
        screenSharerName={activeScreenSharer?.name || null}
        isHandRaised={isHandRaised}
        onToggleHand={() => setIsHandRaised(!isHandRaised)}
        onSendReaction={handleSendReaction}
        onOpenSettings={() => setIsSettingsOpen(true)}
        // Caption props
        isCaptionsEnabled={isCaptionsEnabled}
        onToggleCaptions={onToggleCaptions}
        captionLanguage={captionLanguage}
        onSetCaptionLanguage={onSetCaptionLanguage}
      />
    </div>
  );
}
