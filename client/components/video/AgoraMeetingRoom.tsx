import { useEffect, useState, useRef, useCallback, type MutableRefObject } from "react";
import AgoraRTC, { IAgoraRTCClient, ICameraVideoTrack, IMicrophoneAudioTrack, IAgoraRTCRemoteUser } from "agora-rtc-sdk-ng";
import { 
  ArrowLeft, Users, Shield, Clock, Video, VideoOff, Mic, MicOff, 
  Settings, Send, X, Phone, Monitor, MonitorOff, Hand, Smile,
  MessageSquare
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { authFetch } from "@/lib/api";
import { AgoraVideoGrid, AgoraParticipant } from "./AgoraVideoGrid";
import { Controls } from "@/components/meetings/Controls";
import { useSocket } from "@/contexts/SocketContext";
import { playJoinSound } from "@/lib/meetingSounds";

interface AgoraMeetingRoomProps {
  roomName: string;
  onLeave: () => void;
  /** Guest identity already collected by MeetingRoom lobby */
  guestJoin?: { userId: string; displayName: string };
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  message: string;
  timestamp: Date;
}

/** Agora may use number or string uids — strict === caused duplicate tiles for the same user */
function uidKey(uid: string | number) {
  return String(uid);
}

function dedupeRemoteUsers(users: IAgoraRTCRemoteUser[]): IAgoraRTCRemoteUser[] {
  const m = new Map<string, IAgoraRTCRemoteUser>();
  for (const u of users) {
    const k = uidKey(u.uid);
    const cur = m.get(k);
    if (!cur) {
      m.set(k, u);
      continue;
    }
    const curScore = (cur.hasVideo ? 2 : 0) + (cur.hasAudio ? 1 : 0);
    const nextScore = (u.hasVideo ? 2 : 0) + (u.hasAudio ? 1 : 0);
    m.set(k, nextScore >= curScore ? u : cur);
  }
  return [...m.values()];
}

function remoteScore(u: IAgoraRTCRemoteUser) {
  return (u.hasVideo ? 4 : 0) + (u.videoTrack ? 2 : 0) + (u.hasAudio ? 1 : 0);
}

/** One tile per logged-in app user (handles two Agora uids = two tabs / reconnect) */
function collapseRemotesByAppUserId(
  users: IAgoraRTCRemoteUser[],
  identities: Record<string, { userId?: string }>
): IAgoraRTCRemoteUser[] {
  const byApp = new Map<string, IAgoraRTCRemoteUser>();

  for (const u of dedupeRemoteUsers(users)) {
    const appId = identities[uidKey(u.uid)]?.userId;
    if (!appId) continue;
    const cur = byApp.get(appId);
    if (!cur || remoteScore(u) >= remoteScore(cur)) {
      byApp.set(appId, u);
    }
  }
  return [...byApp.values()];
}

/** Drop ghost Agora uids — socket room is source of truth for who is actually present */
function filterVisibleRemoteUsers(
  users: IAgoraRTCRemoteUser[],
  identities: Record<string, { userId?: string; name?: string; avatar?: string }>,
  activeAppUserIds: Set<string>,
): IAgoraRTCRemoteUser[] {
  const visible = users.filter((u) => {
    const appId = identities[uidKey(u.uid)]?.userId;
    if (appId) return activeAppUserIds.has(appId);
    // Identity not synced yet — only show if actively publishing
    return !!(u.hasAudio || u.hasVideo || u.audioTrack || u.videoTrack);
  });
  return collapseRemotesByAppUserId(visible, identities);
}

function canonicalRoom(name: string) {
  return name.trim().toUpperCase();
}

/** Full HD screen share — detail mode keeps text/UI sharp */
const SCREEN_SHARE_ENCODER = {
  width: 1920,
  height: 1080,
  frameRate: 30,
  bitrateMin: 2500,
  bitrateMax: 6000,
} as const;

/** Screen-share tracks from getDisplayMedia often include these in the MediaStreamTrack label */
function isLikelyScreenTrack(track: any): boolean {
  if (!track) return false;
  try {
    const label = (
      track.getMediaStreamTrack?.()?.label ||
      track.getTrackLabel?.() ||
      ""
    ).toLowerCase();
    return (
      label.includes("screen") ||
      label.includes("window") ||
      label.includes("display") ||
      label.includes("web-contents") ||
      label.includes("desktop")
    );
  } catch {
    return false;
  }
}

/** Agora volume-indicator level is 0–100 (ambient noise often 30–40; speech usually > 50) */
const VOLUME_INDICATOR_START = 52;
const VOLUME_INDICATOR_STOP = 38;
const VOLUME_INDICATOR_MAX = 100;

/** Local mic track getVolumeLevel() returns 0–1; Agora suggests > 0.6 for speech */
const LOCAL_LEVEL_START = 0.52;
const LOCAL_LEVEL_STOP = 0.38;

function getRemoteSpeakingState(
  key: string,
  rawLevel: number,
  isMicOn: boolean,
  speakingActiveRef: MutableRefObject<Record<string, boolean>>,
) {
  if (!isMicOn) {
    speakingActiveRef.current[key] = false;
    return { isSpeaking: false, audioLevel: 0 };
  }
  const wasSpeaking = speakingActiveRef.current[key] ?? false;
  const threshold = wasSpeaking ? VOLUME_INDICATOR_STOP : VOLUME_INDICATOR_START;
  const isSpeaking = rawLevel > threshold;
  speakingActiveRef.current[key] = isSpeaking;
  if (!isSpeaking) return { isSpeaking: false, audioLevel: 0 };
  const audioLevel = Math.min(
    100,
    ((rawLevel - VOLUME_INDICATOR_START) / (VOLUME_INDICATOR_MAX - VOLUME_INDICATOR_START)) * 100,
  );
  return { isSpeaking: true, audioLevel: Math.max(0, audioLevel) };
}

export default function AgoraMeetingRoom({ roomName, onLeave, guestJoin }: AgoraMeetingRoomProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { socket, emit, on, off } = useSocket();

  const [isGuestSession, setIsGuestSession] = useState(!!guestJoin);
  const [guestName, setGuestName] = useState(guestJoin?.displayName ?? "");
  const [guestId] = useState(() => guestJoin?.userId ?? `guest-${Math.random().toString(36).substring(2, 11)}`);
  const [hasEnteredGuestName, setHasEnteredGuestName] = useState(!!guestJoin);
  const [meetingAccessLoaded, setMeetingAccessLoaded] = useState(!!guestJoin || !!user?.id);

  const effectiveUserId = guestJoin?.userId ?? (isGuestSession ? guestId : user?.id ?? "");
  const effectiveDisplayName =
    guestJoin?.displayName ??
    (isGuestSession
      ? guestName.trim() || "Guest"
      : [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "You");
  const effectiveAvatar =
    effectiveDisplayName.trim()[0]?.toUpperCase() || "U";

  // Agora State
  const [client, setClient] = useState<IAgoraRTCClient | null>(null);
  const [localTracks, setLocalTracks] = useState<[IMicrophoneAudioTrack, ICameraVideoTrack] | null>(null);
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);
  const [screenTrack, setScreenTrack] = useState<any>(null);
  const [speakers, setSpeakers] = useState<Record<string, number>>({});
  const [localAudioLevel, setLocalAudioLevel] = useState(0);
  const speakingActiveRef = useRef<Record<string, boolean>>({});

  // UI State
  const [isJoining, setIsJoining] = useState(true);
  const [hasLeftMeeting, setHasLeftMeeting] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [floatingReactions, setFloatingReactions] = useState<{
    id: string;
    emoji: string;
    senderName: string;
    left: number;
  }[]>([]);

  const triggerReaction = useCallback((emoji: string, senderName: string) => {
    setFloatingReactions(prev => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        emoji,
        senderName,
        left: Math.random() * 70 + 15,
      }
    ]);
  }, []);
  const [pinnedParticipantId, setPinnedParticipantId] = useState<string | null>(null);
  const [meetingDuration, setMeetingDuration] = useState(0);
  const [startTime] = useState(Date.now());
  const [remoteIdentities, setRemoteIdentities] = useState<
    Record<string, { name: string; avatar: string; userId?: string }>
  >({});
  /** Agora uid of the remote user currently sharing their screen (socket + label fallback) */
  const [remoteScreenShareUid, setRemoteScreenShareUid] = useState<string | null>(null);
  /** App userId → media flags synced over socket (hand raise, etc.) */
  const [remoteMediaState, setRemoteMediaState] = useState<
    Record<string, { isHandRaised?: boolean; isVideoOn?: boolean; isAudioOn?: boolean; isScreenSharing?: boolean }>
  >({});
  /** App user ids currently in the socket room (authoritative presence) */
  const [activeAppUserIds, setActiveAppUserIds] = useState<Set<string>>(() => new Set());
  /** Session host — synced from server (first joiner or room organizer) */
  const [hostUserId, setHostUserId] = useState<string | null>(null);
  const [preferredHostUserId, setPreferredHostUserId] = useState<string | undefined>(undefined);

  const localVideoRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<any>(null);
  const localAgoraUidRef = useRef<string | null>(null);
  const identitiesRef = useRef<Record<string, { name: string; avatar: string; userId?: string }>>({});
  const joinStartedRef = useRef(false);
  const clientRef = useRef<IAgoraRTCClient | null>(null);
  const screenTrackRef = useRef<any>(null);
  const localTracksRef = useRef<[IMicrophoneAudioTrack, ICameraVideoTrack] | null>(null);
  const activeAppUserIdsRef = useRef<Set<string>>(new Set());
  /** Camera on/off before screen share — restored when sharing stops */
  const videoEnabledBeforeScreenShareRef = useRef(false);

  const roomIdCanonical = canonicalRoom(roomName);

  /** Public meeting link without login — same guest gate as Meet */
  useEffect(() => {
    if (guestJoin || user?.id) {
      setMeetingAccessLoaded(true);
      if (user?.id) setIsGuestSession(false);
      return;
    }
    let cancelled = false;
    authFetch(`/api/meetings/${encodeURIComponent(roomName)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Meeting not found");
        return r.json();
      })
      .then((data) => {
        if (cancelled) return;
        setIsGuestSession(data.isGuest === true);
      })
      .catch(() => {
        if (cancelled) return;
        toast({
          variant: "destructive",
          title: "Meeting unavailable",
          description: "Sign in or use a valid public meeting link.",
        });
        onLeave();
      })
      .finally(() => {
        if (!cancelled) setMeetingAccessLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [guestJoin, user?.id, roomName, toast, onLeave]);

  /** Load room organizer as preferred host when this is a scheduled room */
  useEffect(() => {
    let cancelled = false;
    authFetch(`/api/meetings/${encodeURIComponent(roomName)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((meeting) => {
        if (cancelled || !meeting?.organizer) return;
        const orgId =
          typeof meeting.organizer === "string"
            ? meeting.organizer
            : meeting.organizer._id || meeting.organizer.id;
        if (orgId) setPreferredHostUserId(String(orgId));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [roomName]);

  /** Single source of truth — avoids Controls showing "sharing" while grid has no track */
  const isScreenShareActive = !!screenTrack;

  useEffect(() => {
    screenTrackRef.current = screenTrack;
  }, [screenTrack]);

  useEffect(() => {
    localTracksRef.current = localTracks;
  }, [localTracks]);

  /** Local mic: poll getVolumeLevel every frame — volume-indicator is 2s and too noisy */
  useEffect(() => {
    if (!isAudioEnabled || !localTracks?.[0]) {
      setLocalAudioLevel(0);
      speakingActiveRef.current["local"] = false;
      return;
    }

    let raf = 0;
    let cancelled = false;
    const audioTrack = localTracks[0];

    const tick = () => {
      if (cancelled) return;

      let raw = 0;
      try {
        raw = audioTrack.getVolumeLevel();
      } catch {
        raw = 0;
      }

      const wasSpeaking = speakingActiveRef.current["local"] ?? false;
      const threshold = wasSpeaking ? LOCAL_LEVEL_STOP : LOCAL_LEVEL_START;
      const isSpeaking = raw > threshold;
      speakingActiveRef.current["local"] = isSpeaking;

      setLocalAudioLevel((prev) => {
        const next = isSpeaking
          ? Math.min(
              100,
              Math.max(0, ((raw - LOCAL_LEVEL_START) / (1 - LOCAL_LEVEL_START)) * 100),
            )
          : 0;
        if (prev === 0 && next === 0) return prev;
        if (prev > 0 && next > 0 && Math.abs(prev - next) < 3) return prev;
        return next;
      });

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      setLocalAudioLevel(0);
      speakingActiveRef.current["local"] = false;
    };
  }, [isAudioEnabled, localTracks]);

  const refreshRemoteUsersList = useCallback(() => {
    const agoraClient = clientRef.current;
    const local = localAgoraUidRef.current;
    if (!agoraClient || !local) return;
    const fromSdk = agoraClient.remoteUsers.filter((u) => uidKey(u.uid) !== local);
    const remoteUidSet = new Set(fromSdk.map((u) => uidKey(u.uid)));

    const prunedIdentities = { ...identitiesRef.current };
    let identitiesChanged = false;
    for (const k of Object.keys(prunedIdentities)) {
      if (!remoteUidSet.has(k)) {
        delete prunedIdentities[k];
        identitiesChanged = true;
      }
    }
    if (identitiesChanged) {
      identitiesRef.current = prunedIdentities;
      setRemoteIdentities(prunedIdentities);
    }

    setRemoteUsers(
      filterVisibleRemoteUsers(fromSdk, prunedIdentities, activeAppUserIdsRef.current),
    );
  }, []);

  /** Late joiners must subscribe to users already publishing (screen share, etc.) */
  const subscribeExistingRemoteUsers = useCallback(async (agoraClient: IAgoraRTCClient) => {
    const local = localAgoraUidRef.current;
    if (!local) return;
    for (const remoteUser of agoraClient.remoteUsers) {
      if (uidKey(remoteUser.uid) === local) continue;
      try {
        if (remoteUser.hasAudio && !remoteUser.audioTrack) {
          await agoraClient.subscribe(remoteUser, "audio");
          remoteUser.audioTrack?.play();
        }
        if (remoteUser.hasVideo && !remoteUser.videoTrack) {
          await agoraClient.subscribe(remoteUser, "video");
        }
        if (remoteUser.videoTrack && isLikelyScreenTrack(remoteUser.videoTrack)) {
          const k = uidKey(remoteUser.uid);
          setRemoteScreenShareUid(k);
          try {
            await agoraClient.setRemoteVideoStreamType(remoteUser.uid, 0);
          } catch {
            /* optional API */
          }
        }
      } catch (e) {
        console.warn("Subscribe to existing remote user failed:", remoteUser.uid, e);
      }
    }
    refreshRemoteUsersList();
  }, [refreshRemoteUsersList]);

  const resolveRemoteScreenShareUid = useCallback(() => {
    const identities = identitiesRef.current;
    const fromSocket = remoteScreenShareUid;
    if (fromSocket) {
      const u = clientRef.current?.remoteUsers.find((r) => uidKey(r.uid) === fromSocket);
      if (u?.videoTrack) return fromSocket;
    }

    const sharingAppUserId = Object.entries(remoteMediaState).find(([, s]) => s.isScreenSharing)?.[0];
    if (sharingAppUserId) {
      for (const [agoraUid, identity] of Object.entries(identities)) {
        if (identity.userId === sharingAppUserId) {
          const u = clientRef.current?.remoteUsers.find((r) => uidKey(r.uid) === agoraUid);
          if (u?.videoTrack) return agoraUid;
        }
      }
    }

    for (const u of clientRef.current?.remoteUsers ?? []) {
      if (u.videoTrack && isLikelyScreenTrack(u.videoTrack)) return uidKey(u.uid);
    }
    return null;
  }, [remoteMediaState, remoteScreenShareUid]);

  useEffect(() => {
    identitiesRef.current = remoteIdentities;
  }, [remoteIdentities]);

  useEffect(() => {
    activeAppUserIdsRef.current = activeAppUserIds;
    refreshRemoteUsersList();
  }, [activeAppUserIds, refreshRemoteUsersList]);

  // Re-collapse when identities arrive (same user may have had two Agora uids)
  useEffect(() => {
    refreshRemoteUsersList();
  }, [client, remoteIdentities, refreshRemoteUsersList]);

  // Map socket/media state → Agora uid once identities + tracks are available (late join screen share)
  useEffect(() => {
    const resolved = resolveRemoteScreenShareUid();
    if (resolved) {
      setRemoteScreenShareUid((prev) => (prev === resolved ? prev : resolved));
    }
  }, [remoteUsers, remoteIdentities, remoteMediaState, resolveRemoteScreenShareUid]);

  // Re-request screen-share state after identities sync (handles race on late join)
  useEffect(() => {
    if (isJoining || hasLeftMeeting || screenTrack) return;
    emit("agora:request-screen-share", { roomName: roomIdCanonical });
  }, [remoteIdentities, isJoining, hasLeftMeeting, screenTrack, emit, roomIdCanonical]);

  // Initialize Agora
  const initializeAgora = async () => {
    if (joinStartedRef.current) return;
    joinStartedRef.current = true;
    try {
      const uid = Math.floor(Math.random() * 1000000);
      localAgoraUidRef.current = uidKey(uid);
      const response = await authFetch(`/api/agora/token?channelName=${encodeURIComponent(roomIdCanonical)}&uid=${uid}`);
      const { token, appId } = await response.json();

      const agoraClient = AgoraRTC.createClient({ mode: "rtc", codec: "h264" });
      clientRef.current = agoraClient;
      setClient(agoraClient);

      // Enable real-time audio volume strength indicators
      agoraClient.enableAudioVolumeIndicator();
      agoraClient.on("volume-indicator", (volumes) => {
        const nextSpeakers: Record<string, number> = {};
        volumes.forEach((volume) => {
          const k = uidKey(volume.uid);
          const isLocal = k === "0" || k === localAgoraUidRef.current;
          if (isLocal) return;
          nextSpeakers[k] = volume.level;
        });
        setSpeakers(nextSpeakers);
      });

      // Prefer high-quality remote video (important for screen share spectators)
      try {
        await agoraClient.setRemoteDefaultVideoStreamType(0);
      } catch {
        /* older SDK builds may omit this API */
      }

      agoraClient.on("user-published", async (user, mediaType) => {
        if (uidKey(user.uid) === localAgoraUidRef.current) return;
        await agoraClient.subscribe(user, mediaType);
        refreshRemoteUsersList();

        if (mediaType === "audio") {
          user.audioTrack?.play();
        }
        if (mediaType === "video") {
          const k = uidKey(user.uid);
          if (isLikelyScreenTrack(user.videoTrack)) {
            setRemoteScreenShareUid(k);
            try {
              await agoraClient.setRemoteVideoStreamType(user.uid, 0);
            } catch {
              /* optional API */
            }
          }
        }
      });

      agoraClient.on("user-unpublished", () => {
        refreshRemoteUsersList();
      });

      agoraClient.on("user-joined", (user) => {
        console.log(`👤 User joined Agora channel: ${user.uid}`);
        refreshRemoteUsersList();
      });

      agoraClient.on("user-left", (user) => {
        const k = uidKey(user.uid);
        console.log(`👤 User left Agora: ${k}`);
        setRemoteScreenShareUid((prev) => (prev === k ? null : prev));
        setRemoteIdentities((prev) => {
          const newMap = { ...prev };
          delete newMap[k];
          identitiesRef.current = newMap;
          return newMap;
        });
        queueMicrotask(() => refreshRemoteUsersList());
      });

      await agoraClient.join(appId, roomIdCanonical, token, uid);

      // Late join: subscribe to users already sharing screen / publishing video
      await subscribeExistingRemoteUsers(agoraClient);

      const tracks = await AgoraRTC.createMicrophoneAndCameraTracks(
        { encoderConfig: "high_quality" },
        { encoderConfig: "720p_1" } // 720p for maximum stability and clarity
      );
      tracks[0].setEnabled(isAudioEnabled);
      tracks[1].setEnabled(isVideoEnabled);
      setLocalTracks(tracks);
      await agoraClient.publish(tracks);

      // Join the socket room for messaging/identity sync
      socket?.emit(
        "join-room",
        {
          roomId: roomIdCanonical,
          userId: effectiveUserId || "unknown",
          userName: effectiveDisplayName,
          preferredHostUserId,
          videoEngine: "agora",
          organizationId: user?.organizationId,
        },
        (res: {
          hostUserId?: string;
          chatHistory?: ChatMessage[];
          participants?: Array<{
            userId: string;
            isHandRaised?: boolean;
            isVideoOn?: boolean;
            isAudioOn?: boolean;
            isScreenSharing?: boolean;
          }>;
        }) => {
          if (res?.hostUserId) setHostUserId(res.hostUserId);
          if (res?.chatHistory?.length) {
            setChatMessages(
              res.chatHistory.map((m) => ({
                ...m,
                timestamp: new Date(m.timestamp),
              }))
            );
          }
          const activeIds = new Set<string>();
          if (effectiveUserId) activeIds.add(effectiveUserId);
          for (const p of res?.participants ?? []) {
            if (p.userId) activeIds.add(p.userId);
          }
          activeAppUserIdsRef.current = activeIds;
          setActiveAppUserIds(activeIds);

          if (!res?.participants?.length) return;
          const seeded: typeof remoteMediaState = {};
          for (const p of res.participants) {
            seeded[p.userId] = {
              isHandRaised: !!p.isHandRaised,
              isVideoOn: p.isVideoOn,
              isAudioOn: p.isAudioOn,
              isScreenSharing: p.isScreenSharing,
            };
          }
          setRemoteMediaState((prev) => ({ ...prev, ...seeded }));
        }
      );

      setIsJoining(false);
      
      // 5. Broadcast Identity to the room
      if (effectiveUserId) {
        emit("agora:identity", {
          roomName: roomIdCanonical,
          uid,
          userId: effectiveUserId,
          userName: effectiveDisplayName,
          avatar: effectiveAvatar,
        });
      }

      // 6. Request identities of those already in the room
      emit("agora:request-identity", { roomName: roomIdCanonical });
      emit("agora:request-screen-share", { roomName: roomIdCanonical });

      // Start duration timer
      timerRef.current = setInterval(() => {
        setMeetingDuration(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);

    } catch (error) {
      joinStartedRef.current = false;
      localAgoraUidRef.current = null;
      const c = clientRef.current;
      if (c) {
        try {
          c.removeAllListeners();
          await c.leave();
        } catch {
          /* ignore */
        }
      }
      clientRef.current = null;
      setClient(null);
      console.error("Agora Init Error:", error);
      toast({ variant: "destructive", title: "Connection Error", description: "Failed to join meeting" });
      onLeave();
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      handleLeaveInternal();
    };
  }, []);

  const handleLeaveInternal = async () => {
    joinStartedRef.current = false;
    if (effectiveUserId) {
      emit("leave-room", { roomId: roomIdCanonical, userId: effectiveUserId });
    }
    localAgoraUidRef.current = null;
    if (localTracks) {
      localTracks[0].stop();
      localTracks[0].close();
      localTracks[1].stop();
      localTracks[1].close();
    }
    if (screenTrackRef.current) {
      try {
        screenTrackRef.current.stop();
        screenTrackRef.current.close();
      } catch {
        /* ignore */
      }
      setScreenTrack(null);
    }
    if (client) {
      client.removeAllListeners();
      await client.leave();
    }
    clientRef.current = null;
  };

  const handleLeave = () => {
    handleLeaveInternal();
    if (timerRef.current) clearInterval(timerRef.current);
    if (isGuestSession) {
      onLeave();
      return;
    }
    setHasLeftMeeting(true);
  };

  const toggleAudio = () => {
    if (localTracks) {
      localTracks[0].setEnabled(!isAudioEnabled);
      setIsAudioEnabled(!isAudioEnabled);
    }
  };

  const toggleVideo = async () => {
    const tracks = localTracksRef.current;
    const agoraClient = clientRef.current;
    if (!tracks || screenTrackRef.current) return;

    const next = !isVideoEnabled;
    if (next) {
      tracks[1].setEnabled(true);
      if (agoraClient) {
        try {
          await agoraClient.publish(tracks[1]);
        } catch (e) {
          console.warn("publish camera:", e);
          tracks[1].setEnabled(false);
          toast({
            variant: "destructive",
            title: "Camera",
            description: "Could not turn on the camera.",
          });
          return;
        }
      }
    } else {
      tracks[1].setEnabled(false);
    }
    setIsVideoEnabled(next);
  };

  const forceMuteAudio = useCallback(() => {
    const tracks = localTracksRef.current;
    if (!tracks) return;
    tracks[0].setEnabled(false);
    setIsAudioEnabled(false);
  }, []);

  const forceDisableVideo = useCallback(() => {
    const tracks = localTracksRef.current;
    if (!tracks) return;
    tracks[1].setEnabled(false);
    setIsVideoEnabled(false);
  }, []);

  const handleHostMuteParticipant = useCallback(
    (targetUserId: string, participantName: string) => {
      emit("mute-participant", { roomId: roomIdCanonical, targetUserId, type: "audio" });
      toast({ title: "Participant muted", description: `${participantName} has been muted.` });
    },
    [emit, roomIdCanonical, toast]
  );

  const handleHostDisableVideo = useCallback(
    (targetUserId: string, participantName: string) => {
      emit("mute-participant", { roomId: roomIdCanonical, targetUserId, type: "video" });
      toast({ title: "Camera disabled", description: `${participantName}'s camera has been turned off.` });
    },
    [emit, roomIdCanonical, toast]
  );

  const isHost = !!user?.id && user.id === hostUserId;

  const handleToggleScreenShare = async () => {
    const agoraClient = clientRef.current;
    const cam = localTracksRef.current;
    if (!agoraClient || !cam) return;

    if (!screenTrackRef.current) {
      let screenVideoTrack: any = null;
      videoEnabledBeforeScreenShareRef.current = isVideoEnabled;
      try {
        const raw = await AgoraRTC.createScreenVideoTrack(
          {
            encoderConfig: { ...SCREEN_SHARE_ENCODER },
            optimizationMode: "detail",
          } as Parameters<typeof AgoraRTC.createScreenVideoTrack>[0],
          "disable"
        );
        screenVideoTrack = Array.isArray(raw) ? raw[0] : raw;

        try {
          await screenVideoTrack.setEncoderConfiguration?.({ ...SCREEN_SHARE_ENCODER });
        } catch {
          /* optional — createScreenVideoTrack config is primary */
        }

        try {
          await agoraClient.unpublish(cam[1]);
        } catch {
          /* camera may already be unpublished */
        }
        await agoraClient.publish(screenVideoTrack);

        await new Promise<void>((r) => requestAnimationFrame(() => r()));
        setScreenTrack(screenVideoTrack);
        screenTrackRef.current = screenVideoTrack;
        setIsVideoEnabled(false);

        if (localAgoraUidRef.current) {
          emit("agora:screen-share", {
            roomName: roomIdCanonical,
            uid: localAgoraUidRef.current,
            sharing: true,
          });
        }

        screenVideoTrack.on("track-ended", () => {
          void stopScreenShare(screenVideoTrack);
        });
      } catch (error) {
        const restoreVideo = videoEnabledBeforeScreenShareRef.current;
        try {
          if (restoreVideo) {
            cam[1].setEnabled(true);
          }
          await agoraClient.publish(cam[1]);
        } catch {
          /* ignore */
        }
        try {
          screenVideoTrack?.stop?.();
          screenVideoTrack?.close?.();
        } catch {
          /* ignore */
        }
        setScreenTrack(null);
        screenTrackRef.current = null;
        setIsVideoEnabled(restoreVideo);
      }
    } else {
      await stopScreenShare(screenTrackRef.current);
    }
  };

  const stopScreenShare = async (trackToStop?: any) => {
    const agoraClient = clientRef.current;
    const cam = localTracksRef.current;
    const track = trackToStop ?? screenTrackRef.current;

    if (track && agoraClient) {
      try {
        await agoraClient.unpublish(track);
      } catch (e) {
        console.warn("unpublish screen:", e);
      }
      try {
        track.stop?.();
        track.close?.();
      } catch {
        /* ignore */
      }
    }

    setScreenTrack(null);
    screenTrackRef.current = null;

    const restoreVideo = videoEnabledBeforeScreenShareRef.current;
    setIsVideoEnabled(restoreVideo);

    if (localAgoraUidRef.current) {
      emit("agora:screen-share", {
        roomName: roomIdCanonical,
        uid: localAgoraUidRef.current,
        sharing: false,
      });
    }

    if (agoraClient && cam?.[1]) {
      if (restoreVideo) {
        try {
          cam[1].setEnabled(true);
          await agoraClient.publish(cam[1]);
        } catch (e) {
          console.warn("republish camera:", e);
          toast({
            variant: "destructive",
            title: "Camera",
            description: "Could not restore camera to the channel.",
          });
        }
      } else {
        cam[1].setEnabled(false);
      }
    }
  };

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;
    const msg = {
      id: `${effectiveUserId || "local"}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      senderId: effectiveUserId || "local",
      senderName: effectiveDisplayName,
      message: newMessage.trim(),
      timestamp: new Date()
    };
    emit("chat-message", { roomId: roomIdCanonical, message: msg });
    setNewMessage("");
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  /** Broadcast local hand raise / media flags to other participants */
  useEffect(() => {
    if (isJoining || hasLeftMeeting || !effectiveUserId) return;
    emit("media-state-changed", {
      roomId: roomIdCanonical,
      userId: effectiveUserId,
      isVideoOn: isVideoEnabled,
      isAudioOn: isAudioEnabled,
      isScreenSharing: isScreenShareActive,
      isHandRaised,
      isSpeaking: false,
    });
  }, [
    isHandRaised,
    isVideoEnabled,
    isAudioEnabled,
    isScreenShareActive,
    emit,
    roomIdCanonical,
    user?.id,
    effectiveUserId,
    isJoining,
    hasLeftMeeting,
  ]);

  // Meeting chat — receive broadcasts from server (includes sender echo)
  useEffect(() => {
    const handleChatMessage = (message: ChatMessage) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, { ...message, timestamp: new Date(message.timestamp) }];
      });
    };
    on("chat-message", handleChatMessage);
    return () => off("chat-message", handleChatMessage);
  }, [on, off]);

  // Ping when someone new joins the room (socket event — not fired for self)
  useEffect(() => {
    if (hasLeftMeeting) return;

    const handleUserJoined = ({ userId }: { userId: string; userName: string }) => {
      if (userId === effectiveUserId) return;
      setActiveAppUserIds((prev) => {
        if (prev.has(userId)) return prev;
        const next = new Set(prev);
        next.add(userId);
        return next;
      });
      playJoinSound();
    };

    const handleUserLeft = ({ userId }: { userId: string }) => {
      setActiveAppUserIds((prev) => {
        if (!prev.has(userId)) return prev;
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
      setRemoteIdentities((prev) => {
        const next = { ...prev };
        for (const [agoraUid, identity] of Object.entries(next)) {
          if (identity.userId === userId) delete next[agoraUid];
        }
        identitiesRef.current = next;
        return next;
      });
      setRemoteMediaState((prev) => {
        if (!(userId in prev)) return prev;
        const { [userId]: _, ...rest } = prev;
        return rest;
      });
      queueMicrotask(() => refreshRemoteUsersList());
    };

    on("user-joined", handleUserJoined);
    on("user-left", handleUserLeft);
    return () => {
      off("user-joined", handleUserJoined);
      off("user-left", handleUserLeft);
    };
  }, [on, off, hasLeftMeeting, effectiveUserId, refreshRemoteUsersList]);

  // Socket Listeners for Reactions
  useEffect(() => {
    const handleRemoteReaction = ({ userId, emoji }: any) => {
      // Find the sender's name corresponding to the userId
      let senderName = "User";
      for (const [uid, identity] of Object.entries(identitiesRef.current || {})) {
        if (identity.userId === userId) {
          senderName = identity.name;
          break;
        }
      }
      triggerReaction(emoji, senderName);
    };

    const handleMediaStateChanged = ({
      userId,
      isVideoOn,
      isAudioOn,
      isScreenSharing,
      isHandRaised: remoteHandRaised,
    }: {
      userId: string;
      isVideoOn?: boolean;
      isAudioOn?: boolean;
      isScreenSharing?: boolean;
      isHandRaised?: boolean;
    }) => {
      if (!userId || userId === effectiveUserId) return;
      setRemoteMediaState((prev) => ({
        ...prev,
        [userId]: {
          isVideoOn,
          isAudioOn,
          isScreenSharing,
          isHandRaised: !!remoteHandRaised,
        },
      }));
    };

    on("reaction-received", handleRemoteReaction);

    // Identity Sync Listeners
    const handleIdentitySync = (data: any) => {
      if (data.uid == null) return;
      if (canonicalRoom(String(data.roomName ?? "")) !== roomIdCanonical) return;
      const agoraUid = uidKey(data.uid);
      const appUserId = data.userId != null ? String(data.userId) : undefined;

      if (appUserId) {
        setActiveAppUserIds((prev) => {
          if (prev.has(appUserId)) return prev;
          const next = new Set(prev);
          next.add(appUserId);
          return next;
        });
      }

      setRemoteIdentities((prev) => {
        const next = { ...prev };
        if (appUserId) {
          for (const [existingUid, identity] of Object.entries(next)) {
            if (existingUid !== agoraUid && identity.userId === appUserId) {
              delete next[existingUid];
            }
          }
        }
        next[agoraUid] = {
          name: data.userName,
          avatar: data.avatar || data.userName?.[0] || "U",
          userId: appUserId,
        };
        identitiesRef.current = next;
        return next;
      });
      queueMicrotask(() => refreshRemoteUsersList());
    };

    const handleIdentityRequest = (data: any) => {
      if (canonicalRoom(String(data.roomName ?? "")) !== roomIdCanonical) return;
      const activeUid = clientRef.current?.uid;
      if (activeUid && effectiveUserId) {
        emit("agora:identity", {
          roomName: roomIdCanonical,
          uid: activeUid,
          userId: effectiveUserId,
          userName: effectiveDisplayName,
          avatar: effectiveAvatar,
        });
      }
    };

    const handleScreenShareSync = async (data: { roomName?: string; uid?: string | number; sharing?: boolean }) => {
      if (data.uid == null) return;
      if (canonicalRoom(String(data.roomName ?? "")) !== roomIdCanonical) return;
      const agoraUid = uidKey(data.uid);
      setRemoteScreenShareUid((prev) => {
        if (data.sharing) return agoraUid;
        return prev === agoraUid ? null : prev;
      });
      if (!data.sharing) return;
      const agoraClient = clientRef.current;
      const remoteUser = agoraClient?.remoteUsers.find((u) => uidKey(u.uid) === agoraUid);
      if (agoraClient && remoteUser?.hasVideo && !remoteUser.videoTrack) {
        try {
          await agoraClient.subscribe(remoteUser, "video");
          try {
            await agoraClient.setRemoteVideoStreamType(remoteUser.uid, 0);
          } catch {
            /* optional */
          }
          refreshRemoteUsersList();
        } catch (e) {
          console.warn("Late screen-share subscribe failed:", e);
        }
      }
    };

    const handleScreenShareRequest = (data: { roomName?: string }) => {
      if (canonicalRoom(String(data.roomName ?? "")) !== roomIdCanonical) return;
      if (screenTrackRef.current && localAgoraUidRef.current) {
        emit("agora:screen-share", {
          roomName: roomIdCanonical,
          uid: localAgoraUidRef.current,
          sharing: true,
        });
      }
    };

    const handleRoomHostChanged = ({ hostUserId: nextHost }: { hostUserId: string }) => {
      if (nextHost) setHostUserId(nextHost);
    };

    const handleRemoteMute = (data: { byUserName?: string }) => {
      forceMuteAudio();
      toast({
        variant: "destructive",
        title: "Muted by host",
        description: data.byUserName
          ? `${data.byUserName} muted your microphone.`
          : "The host muted your microphone.",
      });
    };

    const handleRemoteDisableVideo = (data: { byUserName?: string }) => {
      forceDisableVideo();
      toast({
        variant: "destructive",
        title: "Camera disabled by host",
        description: data.byUserName
          ? `${data.byUserName} turned off your camera.`
          : "The host turned off your camera.",
      });
    };

    on("agora:identity", handleIdentitySync);
    on("agora:request-identity", handleIdentityRequest);
    on("agora:screen-share", handleScreenShareSync);
    on("agora:request-screen-share", handleScreenShareRequest);
    on("media-state-changed", handleMediaStateChanged);
    on("room-host-changed", handleRoomHostChanged);
    on("remote-mute", handleRemoteMute);
    on("remote-disable-video", handleRemoteDisableVideo);

    return () => {
      off("reaction-received", handleRemoteReaction);
      off("agora:identity", handleIdentitySync);
      off("agora:request-identity", handleIdentityRequest);
      off("agora:screen-share", handleScreenShareSync);
      off("agora:request-screen-share", handleScreenShareRequest);
      off("media-state-changed", handleMediaStateChanged);
      off("room-host-changed", handleRoomHostChanged);
      off("remote-mute", handleRemoteMute);
      off("remote-disable-video", handleRemoteDisableVideo);
    };
  }, [on, off, roomIdCanonical, user, refreshRemoteUsersList, emit, toast, forceMuteAudio, forceDisableVideo]);

  // Resolve remote screen share: socket uid first, then track-label heuristic
  const remoteScreenSharerUser =
    (remoteScreenShareUid
      ? remoteUsers.find((u) => uidKey(u.uid) === remoteScreenShareUid)
      : null) ??
    remoteUsers.find((u) => u.hasVideo && u.videoTrack && isLikelyScreenTrack(u.videoTrack));

  const remoteScreenShareTrack = remoteScreenSharerUser?.videoTrack ?? null;
  const activeScreenShareTrack = screenTrack ?? remoteScreenShareTrack;
  const isLocalScreenSharing = !!screenTrack;
  const remoteSharerUid = remoteScreenSharerUser ? uidKey(remoteScreenSharerUser.uid) : null;
  const remoteSharerName = remoteScreenSharerUser
    ? remoteIdentities[remoteSharerUid!]?.name || `User ${remoteSharerUid}`
    : null;

  // Map Agora state to Participant interface
  const participants: AgoraParticipant[] = [
    {
      id: "local",
      name: effectiveDisplayName,
      avatar: effectiveAvatar,
      isVideoOn: isVideoEnabled && !isLocalScreenSharing,
      isAudioOn: isAudioEnabled,
      isLocal: true,
      appUserId: effectiveUserId,
      videoTrack: isLocalScreenSharing ? undefined : localTracks?.[1],
      isSpeaking: localAudioLevel > 0,
      audioLevel: localAudioLevel,
      isHandRaised: isHandRaised,
      reactions: []
    },
    ...remoteUsers.map((u) => {
      const k = uidKey(u.uid);
      const identity = remoteIdentities[k];
      const appUserId = identity?.userId;
      const media = appUserId ? remoteMediaState[appUserId] : undefined;
      const isRemoteScreenSharing = !!remoteScreenShareTrack && k === remoteSharerUid;
      return {
        id: k,
        name: identity?.name || `User ${k}`,
        avatar: identity?.avatar || "U",
        appUserId,
        isVideoOn: u.hasVideo && !isRemoteScreenSharing,
        isAudioOn: u.hasAudio,
        videoTrack: isRemoteScreenSharing ? undefined : u.videoTrack,
        ...getRemoteSpeakingState(k, speakers[k] ?? 0, u.hasAudio, speakingActiveRef),
        isHandRaised: !!media?.isHandRaised,
        reactions: [],
      };
    }),
  ];

  if (!meetingAccessLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-10 animate-spin rounded-full border-4 border-border border-t-primary" />
      </div>
    );
  }

  if (isGuestSession && !hasEnteredGuestName) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-foreground p-6 text-center text-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md rounded-lg border border-border/40 bg-card p-8 text-foreground shadow-2xl"
        >
          <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-primary text-3xl font-bold text-primary-foreground">
            G
          </div>
          <h1 className="mb-2 text-2xl font-bold">Join as Guest</h1>
          <p className="mb-6 text-muted-foreground">Enter your name to join the meeting</p>
          <div className="space-y-4">
            <Input
              placeholder="Your Name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="border-border/40 bg-muted/30 py-6 text-lg"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter" && guestName.trim()) {
                  setHasEnteredGuestName(true);
                }
              }}
            />
            <Button
              className="w-full bg-primary py-6 text-lg font-semibold text-primary-foreground hover:bg-primary/95"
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

  if (isJoining && !hasLeftMeeting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6 relative overflow-hidden">
        {/* Animated background elements (Light Mode) */}
        <div className="pointer-events-none absolute right-0 top-0 size-[600px] rounded-lg bg-primary/10 blur-[150px]" />
        
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-4xl relative z-10">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-black text-foreground mb-4 uppercase tracking-widest">{roomName}</h1>
            <p className="text-muted-foreground font-bold tracking-widest uppercase text-[10px]">Ready to join the professional video session?</p>
          </div>
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <Card className="bg-card border-border/40 overflow-hidden aspect-video relative flex items-center justify-center rounded-lg shadow-2xl">
              <div className="flex size-24 items-center justify-center rounded-full bg-primary text-4xl font-black text-primary-foreground shadow-xl">
                {effectiveAvatar}
              </div>
              <div className="absolute bottom-6 flex gap-4">
                <Button variant={isAudioEnabled ? "secondary" : "destructive"} className="rounded-lg w-12 h-12 shadow-md" onClick={() => setIsAudioEnabled(!isAudioEnabled)}>
                  {isAudioEnabled ? <Mic size={20} /> : <MicOff size={20} />}
                </Button>
                <Button variant={isVideoEnabled ? "secondary" : "destructive"} className="rounded-lg w-12 h-12 shadow-md" onClick={() => setIsVideoEnabled(!isVideoEnabled)}>
                  {isVideoEnabled ? <Video size={20} /> : <VideoOff size={20} />}
                </Button>
              </div>
            </Card>
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="flex items-center gap-4 text-muted-foreground">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary shadow-inner"><Shield size={20} /></div>
                  <div><p className="font-black text-sm uppercase tracking-widest text-foreground">Agora Secure</p><p className="text-[10px] text-muted-foreground font-bold tracking-widest uppercase">End-to-end encrypted video</p></div>
                </div>
                <div className="flex items-center gap-4 text-muted-foreground">
                  <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 shadow-inner"><Users size={20} /></div>
                  <div><p className="font-black text-sm uppercase tracking-widest text-foreground">Global Network</p><p className="text-[10px] text-muted-foreground font-bold tracking-widest uppercase">Low latency worldwide</p></div>
                </div>
              </div>
              <Button size="lg" className="h-16 w-full rounded-lg bg-primary py-4 text-lg font-black tracking-widest text-primary-foreground shadow-xl hover:bg-primary/95" onClick={initializeAgora}>
                ENTER ROOM
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (hasLeftMeeting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-red-500/5 blur-[120px] rounded-lg pointer-events-none" />
        
        <Card className="bg-card border-border/40 p-12 text-center max-w-md w-full mx-4 shadow-2xl relative z-10 rounded-lg">
          <div className="mx-auto mb-8 flex size-24 items-center justify-center rounded-lg bg-primary/10">
            <Video size={48} className="text-primary" />
          </div>
          <h2 className="mb-2 text-3xl font-black uppercase tracking-tight text-foreground">You left the room</h2>
          <p className="mb-8 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Session duration: {formatDuration(meetingDuration)}</p>
          <Button size="lg" className="mb-4 h-14 w-full rounded-lg bg-primary font-black tracking-widest text-primary-foreground hover:bg-primary/95" onClick={() => window.location.reload()}>Rejoin Session</Button>
          <Button variant="ghost" className="w-full text-[10px] font-bold uppercase tracking-widest text-muted-foreground" onClick={onLeave}>Back to Dashboard</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-background">
      <header className="z-50 flex items-center justify-between border-b border-border/40 bg-card/80 px-6 py-4 backdrop-blur-xl">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 bg-red-50 px-3 py-1 rounded-full border border-red-100">
            <div className="w-2 h-2 bg-red-500 rounded-lg animate-pulse" />
            <span className="text-red-500 font-mono text-sm font-black">{formatDuration(meetingDuration)}</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-foreground font-black tracking-tight uppercase text-sm">ROOM: {roomName}</h1>
              <span className="rounded border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-tighter text-primary">Agora Node</span>
            </div>
            <p className="text-muted-foreground text-[10px] uppercase font-black tracking-widest">{participants.length} PARTICIPANTS ONLINE</p>
          </div>
        </div>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={handleLeave} 
          className="text-muted-foreground hover:text-foreground hover:bg-background border border-border/40 rounded-lg px-4 font-black text-[10px] uppercase tracking-widest"
        >
          <ArrowLeft size={16} className="mr-2" />
          Exit Room
        </Button>
      </header>

      {/* Reserve space for fixed Controls bar (z-[9999]) + safe area */}
      {/* Side panel (right) — closed by default; open via Members button or control bar */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative pb-32 max-sm:pb-36">
        <div className="flex-1 relative min-h-0 min-w-0">
          <AgoraVideoGrid 
            participants={participants}
            screenShareTrack={activeScreenShareTrack}
            isLocalScreenSharing={isLocalScreenSharing}
            sharingParticipantName={isLocalScreenSharing ? "You" : remoteSharerName}
            onPinParticipant={setPinnedParticipantId}
            pinnedParticipantId={pinnedParticipantId}
          />
        </div>

        {/* Side Panels */}
        <AnimatePresence>
          {(isChatOpen || isParticipantsOpen) && (
            <motion.div 
              initial={{ width: 0, opacity: 0 }} 
              animate={{ width: 320, opacity: 1 }} 
              exit={{ width: 0, opacity: 0 }} 
              className="border-l border-border/40 bg-card/95 backdrop-blur-3xl overflow-hidden flex flex-col shadow-2xl z-50 shrink-0"
            >
              {isChatOpen && (
                <div className="h-full flex flex-col p-6">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h2 className="text-foreground font-black uppercase tracking-widest text-sm">Room Chat</h2>
                      <p className="text-[10px] text-muted-foreground uppercase font-bold mt-1 tracking-tighter">Secured Session</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setIsChatOpen(false)} className="text-muted-foreground hover:text-foreground hover:bg-background rounded-lg">
                      <X size={18} />
                    </Button>
                  </div>
                  
                  <ScrollArea className="flex-1 pr-4 mb-4">
                    <div className="space-y-6">
                      {chatMessages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center opacity-10 py-20">
                          <MessageSquare size={48} className="mb-4" />
                          <p className="text-sm font-black uppercase tracking-widest">No messages</p>
                        </div>
                      ) : (
                        chatMessages.map(msg => (
                          <div key={msg.id} className={cn("space-y-1.5", msg.senderId === effectiveUserId ? "items-end text-right" : "")}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black text-primary uppercase tracking-tighter">{msg.senderName}</span>
                              <span className="text-[9px] text-muted-foreground font-bold">{msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <div className={cn(
                              "inline-block px-4 py-2.5 rounded-lg text-sm font-medium",
                              msg.senderId === effectiveUserId 
                                ? "rounded-tr-none bg-primary text-primary-foreground"
                                : "rounded-tl-none border border-border/40 bg-muted text-foreground"
                            )}>
                              {msg.message}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>

                  <div className="mt-auto pt-4 border-t border-border/40 flex gap-2">
                    <Input 
                      placeholder="Type a message..." 
                      value={newMessage} 
                      onChange={(e) => setNewMessage(e.target.value)} 
                      onKeyDown={(e) => e.key === "Enter" && handleSendMessage()} 
                      className="h-12 rounded-lg border-border/40 bg-muted/30 px-4 text-foreground shadow-inner placeholder:text-muted-foreground focus-visible:ring-primary/20" 
                    />
                    <Button 
                      size="icon" 
                      onClick={handleSendMessage} 
                      className="size-12 rounded-lg bg-primary text-primary-foreground shadow-lg hover:bg-primary/95"
                    >
                      <Send size={18} />
                    </Button>
                  </div>
                </div>
              )}

              {isParticipantsOpen && !isChatOpen && (
                <div className="h-full flex flex-col p-6">
                  <div className="flex items-center justify-between mb-8">
                    <div>
                      <h2 className="text-foreground font-black uppercase tracking-widest text-sm">Members</h2>
                      <p className="text-[10px] text-muted-foreground uppercase font-bold mt-1 tracking-tighter">{participants.length} Active</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setIsParticipantsOpen(false)} className="text-muted-foreground hover:text-foreground hover:bg-background rounded-lg">
                      <X size={18} />
                    </Button>
                  </div>
                  
                  <ScrollArea className="flex-1">
                    <div className="space-y-3">
                      {participants.map(p => {
                        const pAppId = p.appUserId;
                        const pIsHost = !!pAppId && pAppId === hostUserId;
                        return (
                        <div key={p.id} className="group flex items-center gap-4 p-4 rounded-lg bg-background border border-border/40 hover:border-primary/30 hover:bg-card transition-all cursor-default shadow-sm hover:shadow-md">
                          <div className="flex size-12 items-center justify-center rounded-full bg-primary text-lg font-black text-primary-foreground shadow-lg transition-transform group-hover:scale-105">
                            {p.avatar}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-foreground text-sm font-black truncate">
                              {p.name}
                              {p.isLocal && (
                                <span className="text-primary ml-2 text-[10px] uppercase tracking-tighter">(You)</span>
                              )}
                              {pIsHost && (
                                <span className="text-amber-600 ml-2 text-[10px] uppercase tracking-tighter">(Host)</span>
                              )}
                            </p>
                            <div className="flex gap-3 mt-1.5 opacity-60">
                              {p.isAudioOn ? <Mic size={12} className="text-emerald-600" /> : <MicOff size={12} className="text-red-500" />}
                              {p.isVideoOn ? <Video size={12} className="text-emerald-600" /> : <VideoOff size={12} className="text-red-500" />}
                              {p.isHandRaised && <Hand size={12} className="text-amber-500" />}
                            </div>
                          </div>
                          {isHost && !p.isLocal && pAppId && (
                            <div className="flex gap-1 shrink-0">
                              {p.isAudioOn && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-50"
                                  title={`Mute ${p.name}`}
                                  onClick={() => handleHostMuteParticipant(pAppId, p.name)}
                                >
                                  <MicOff size={14} />
                                </Button>
                              )}
                              {p.isVideoOn && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-50"
                                  title={`Turn off ${p.name}'s camera`}
                                  onClick={() => handleHostDisableVideo(pAppId, p.name)}
                                >
                                  <VideoOff size={14} />
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Official Meeting Controls Integration */}
      <Controls 
        onLeave={handleLeave}
        onToggleChat={() => {
          setIsChatOpen(!isChatOpen);
          setIsParticipantsOpen(false);
        }}
        onToggleParticipants={() => {
          setIsParticipantsOpen(!isParticipantsOpen);
          setIsChatOpen(false);
        }}
        isChatOpen={isChatOpen}
        isParticipantsOpen={isParticipantsOpen}
        meetingId={roomName}
        isAudioEnabled={isAudioEnabled}
        isVideoEnabled={isVideoEnabled}
        isScreenSharing={isScreenShareActive}
        onToggleAudio={toggleAudio}
        onToggleVideo={toggleVideo}
        onToggleScreenShare={handleToggleScreenShare}
        isHandRaised={isHandRaised}
        onToggleHand={() => setIsHandRaised(!isHandRaised)}
        onSendReaction={(emoji) => {
          // Local visual feedback
          const senderName = effectiveDisplayName;
          triggerReaction(emoji, senderName);
          
          // Socket.io sync for remote users
          emit("send-reaction", { roomId: roomIdCanonical, userId: effectiveUserId, emoji });
        }}
        onOpenSettings={() => toast({ title: "Settings", description: "Agora audio/video settings coming soon" })}
      />

      {/* Floating reactions — render above the control bar so emojis stay fully visible */}
      <div className="fixed inset-x-0 top-16 bottom-40 pointer-events-none z-[100000] overflow-visible">
        <AnimatePresence>
          {floatingReactions.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={{ y: 0, scale: 0.5, opacity: 0 }}
              animate={{
                y: -320,
                scale: [0.5, 1.45, 1.2, 1],
                opacity: [0, 1, 1, 0],
              }}
              exit={{ opacity: 0 }}
              transition={{
                duration: 3.5,
                ease: "easeOut",
              }}
              onAnimationComplete={() => {
                setFloatingReactions(prev => prev.filter(r => r.id !== reaction.id));
              }}
              style={{
                position: "absolute",
                left: `${reaction.left}%`,
                bottom: 24,
              }}
              className="flex flex-col items-center gap-2 -translate-x-1/2 will-change-transform"
            >
              <span className="text-7xl leading-none select-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
                {reaction.emoji}
              </span>
              <span className="px-3 py-1.5 bg-black/75 backdrop-blur-md text-white font-bold text-[10px] uppercase tracking-wider rounded-lg border border-white/20 shadow-xl whitespace-nowrap">
                {reaction.senderName}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
