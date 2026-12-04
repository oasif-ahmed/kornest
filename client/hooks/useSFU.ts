import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Device } from "mediasoup-client";
import { useSocket } from "@/contexts/SocketContext";
import { Participant } from "@/components/meetings/VideoGrid";
import { normalizeMeetRoomId } from "@shared/meet";
import { MEET_OPUS_PRODUCE_OPTIONS } from "@/lib/meetAudioProfile";

// Use any for complex types to avoid deep import path issues
type Transport = any;
type Producer = any;
type Consumer = any;

export type MeetConnectionStatus = "connected" | "reconnecting" | "failed";

export function useSFU(
  roomId: string,
  userId: string,
  userName: string,
  localStream: MediaStream | null,
  screenStream: MediaStream | null,
  options?: {
    enabled?: boolean;
    isVideoEnabled?: boolean;
    isAudioEnabled?: boolean;
    preferredHostUserId?: string;
    organizationId?: string;
  }
) {
  const { socket, emit, on, off } = useSocket();
  const meetingRoomId = useMemo(() => normalizeMeetRoomId(roomId), [roomId]);
  const enabled = options?.enabled ?? true;
  const isVideoEnabled = options?.isVideoEnabled ?? true;
  const isAudioEnabled = options?.isAudioEnabled ?? true;
  
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [sfuError, setSfuError] = useState<string | null>(null);
  const [sfuReady, setSfuReady] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<MeetConnectionStatus>("connected");
  const iceRestartAttemptsRef = useRef({ send: 0, recv: 0 });
  
  const deviceRef = useRef<Device | null>(null);
  const sendTransportRef = useRef<Transport | null>(null);
  const recvTransportRef = useRef<Transport | null>(null);
  
  const producersRef = useRef<Map<string, Producer>>(new Map()); // kind -> Producer
  const consumersRef = useRef<Map<string, Consumer>>(new Map()); // id -> Consumer
  const pendingConsumesRef = useRef<any[]>([]);
  
  const isInitialized = useRef(false);
  const sfuSessionRef = useRef(0);
  const disconnectRecoverRef = useRef(false);
  const disconnectedTimersRef = useRef<{ send?: ReturnType<typeof setTimeout>; recv?: ReturnType<typeof setTimeout> }>({});
  const localStreamRef = useRef(localStream);
  const screenStreamRef = useRef(screenStream);
  const isVideoEnabledRef = useRef(isVideoEnabled);
  const isAudioEnabledRef = useRef(isAudioEnabled);

  /** Server-authoritative meeting start time for this room session (ms since epoch). */
  const [meetingStartedAtMs, setMeetingStartedAtMs] = useState<number | null>(null);
  const [hostUserId, setHostUserId] = useState<string | null>(null);
  const [sessionChatHistory, setSessionChatHistory] = useState<any[]>([]);
  const preferredHostUserId = options?.preferredHostUserId;
  const organizationId = options?.organizationId;

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    screenStreamRef.current = screenStream;
  }, [screenStream]);

  useEffect(() => {
    isVideoEnabledRef.current = isVideoEnabled;
  }, [isVideoEnabled]);

  useEffect(() => {
    isAudioEnabledRef.current = isAudioEnabled;
  }, [isAudioEnabled]);

  const syncConnectionStatusFromTransports = useCallback(() => {
    const sendState = sendTransportRef.current?.connectionState;
    const recvState = recvTransportRef.current?.connectionState;
    const healthy = (state?: string) =>
      state === "connected" || state === "connecting" || state === "new";
    if (healthy(sendState) && healthy(recvState)) {
      setConnectionStatus("connected");
      setSfuError(null);
    }
  }, []);

  const clearDisconnectedTimer = useCallback((label: "send" | "recv") => {
    const timer = disconnectedTimersRef.current[label];
    if (timer) {
      clearTimeout(timer);
      disconnectedTimersRef.current[label] = undefined;
    }
  }, []);

  const attachTransportDiagnostics = useCallback((transport: Transport, label: "send" | "recv", session: number) => {
    const isCurrentTransport = () => {
      if (session !== sfuSessionRef.current) return false;
      const current = label === "send" ? sendTransportRef.current : recvTransportRef.current;
      return current === transport && !transport.closed;
    };

    const attemptIceRestart = async () => {
      if (!isCurrentTransport()) return;
      if (!socket?.connected) return;

      if (iceRestartAttemptsRef.current[label] >= 3) {
        setConnectionStatus("failed");
        setSfuError("Connection lost. Try rejoining the meeting.");
        return;
      }

      iceRestartAttemptsRef.current[label] += 1;
      setConnectionStatus("reconnecting");

      try {
        const { iceParameters } = await new Promise<any>((resolve, reject) => {
          socket.emit("sfu-restart-transport-ice", { transportId: transport.id }, (res: any) => {
            if (res?.error) reject(new Error(res.error));
            else resolve(res);
          });
        });
        if (!isCurrentTransport()) return;

        await transport.restartIce({ iceParameters });
        iceRestartAttemptsRef.current[label] = 0;
        syncConnectionStatusFromTransports();
        console.log(`📡 SFU ${label} transport ICE restarted`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes("Transport not found") || !isCurrentTransport()) {
          return;
        }
        console.error(`❌ ICE restart failed (${label}):`, err);
        if (iceRestartAttemptsRef.current[label] >= 3) {
          setConnectionStatus("failed");
        }
      }
    };

    transport.on("connectionstatechange", (state: string) => {
      if (!isCurrentTransport()) return;
      console.log(`📡 SFU ${label} transport: ${state}`);

      if (state === "connected") {
        clearDisconnectedTimer(label);
        iceRestartAttemptsRef.current[label] = 0;
        syncConnectionStatusFromTransports();
        return;
      }

      if (state === "failed") {
        clearDisconnectedTimer(label);
        void attemptIceRestart();
        return;
      }

      if (state === "disconnected") {
        clearDisconnectedTimer(label);
        disconnectedTimersRef.current[label] = setTimeout(() => {
          if (!isCurrentTransport()) return;
          if (transport.connectionState === "disconnected" || transport.connectionState === "failed") {
            void attemptIceRestart();
          }
        }, 2500);
      }
    });
  }, [socket, clearDisconnectedTimer, syncConnectionStatusFromTransports]);

  const produceMedia = useCallback(async (kind: "video" | "audio" | "screen", track: MediaStreamTrack | undefined) => {
    if (!track || !sendTransportRef.current) return;
    
    try {
      // Check if we are already producing this exact track
      const existing = producersRef.current.get(kind);
      if (existing) {
        if (existing.track === track && !existing.closed) {
          return;
        }
        existing.close();
        producersRef.current.delete(kind);
      }
      
      const providerKind = kind === "screen" ? "video" : kind;
      
      const producer = await sendTransportRef.current.produce({ 
        track,
        encodings: providerKind === "video" ? [
          { maxBitrate: kind === "screen" ? 1_000_000 : 350_000 },
        ] : undefined,
        codecOptions: kind === "audio" ? MEET_OPUS_PRODUCE_OPTIONS : undefined,
        appData: { kind }
      });
      
      producersRef.current.set(kind, producer);
    } catch (err) {
      console.error(`❌ Failed to produce ${kind}:`, err);
    }
  }, [meetingRoomId, socket]);

  const consumeRemote = useCallback(async ({ producerId, userId: remoteUserId, userName: remoteUserName, kind }: any) => {
    // If device or recv transport are not ready yet (e.g. late joiner while SFU is still initializing),
    // queue this consume request to be processed after init completes.
    if (!deviceRef.current || !recvTransportRef.current) {
      console.warn(
        "📡 Queuing consume request until SFU is ready",
        JSON.stringify({ producerId, remoteUserId, remoteUserName, kind })
      );
      pendingConsumesRef.current.push({ producerId, userId: remoteUserId, userName: remoteUserName, kind });
      return;
    }
    
    try {
      const consumerData = await new Promise<any>((resolve, reject) => {
        socket.emit("sfu-consume", { 
          transportId: recvTransportRef.current!.id, 
          producerId, 
          rtpCapabilities: deviceRef.current!.rtpCapabilities 
        }, (res: any) => {
          if (res.error) reject(new Error(res.error));
          else resolve(res);
        });
      });
      
      const consumer = await recvTransportRef.current.consume(consumerData);
      
      consumer.on("transportclose", () => {
        consumersRef.current.delete(consumer.id);
      });

      consumer.on("producerclose", () => {
        consumersRef.current.delete(consumer.id);
        // Reset the participant's stream state if needed
        setParticipants(prev => prev.map(p => {
          if (p.id !== remoteUserId) return p;
          if (kind === "video") return { ...p, stream: null, isVideoOn: false };
          if (kind === "screen") return { ...p, screenStream: null, isScreenShare: false };
          return p;
        }));
        consumer.close();
      });

      consumersRef.current.set(consumer.id, consumer);
      
      const stream = new MediaStream([consumer.track]);
      
      setParticipants(prev => {
        const existing = prev.find(p => p.id === remoteUserId);
        if (existing) {
          return prev.map(p => {
            if (p.id !== remoteUserId) return p;
            if (kind === "video") {
              const newStream = p.stream || new MediaStream();
              newStream.getVideoTracks().forEach(t => newStream.removeTrack(t));
              newStream.addTrack(consumer.track);
              return {
                ...p,
                stream: newStream,
                isVideoOn: consumer.track.enabled && consumer.track.readyState === "live",
              };
            }
            if (kind === "audio") {
              const newStream = p.stream || new MediaStream();
              // Replace existing audio tracks with new one if any
              newStream.getAudioTracks().forEach(t => newStream.removeTrack(t));
              newStream.addTrack(consumer.track);
              return { ...p, stream: newStream, isAudioOn: true };
            }
            if (kind === "screen") return { ...p, screenStream: stream, isScreenShare: true };
            return p;
          });
        } else {
          return [...prev, {
            id: remoteUserId,
            name: remoteUserName || "Participant",
            avatar: (remoteUserName || "P")[0],
            isVideoOn: kind === "video" && consumer.track.enabled,
            isAudioOn: kind === "audio",
            isScreenShare: kind === "screen",
            isLocal: false,
            stream: kind === "video" ? stream : (kind === "audio" ? new MediaStream([consumer.track]) : null),
            screenStream: kind === "screen" ? stream : null
          }];
        }
      });
      
      socket.emit("sfu-resume-consumer", { consumerId: consumer.id });
    } catch (err) {
      console.error("❌ Failed to consume:", err);
    }
  }, [socket]);

  const initSFU = useCallback(async () => {
    if (isInitialized.current || !socket || !meetingRoomId) return;
    isInitialized.current = true;
    const session = ++sfuSessionRef.current;
    setSfuError(null);
    setSfuReady(false);
    
    console.log("🚀 Initializing SFU (mediasoup)...");
    
    try {
      // 0. Join the room first so server has userId when we create transports
      await new Promise<void>((resolve, reject) => {
        socket.emit(
          "join-room",
          {
            roomId: meetingRoomId,
            userId,
            userName,
            preferredHostUserId,
            videoEngine: "sfu",
            organizationId,
          },
          (res: any) => {
          if (res?.error) {
            reject(new Error(res.message || res.error));
          } else {
            if (typeof res.meetingStartedAt === "number") {
              setMeetingStartedAtMs(res.meetingStartedAt);
            }
            if (res.hostUserId) {
              setHostUserId(res.hostUserId);
            }
            if (Array.isArray(res.chatHistory) && res.chatHistory.length > 0) {
              setSessionChatHistory(res.chatHistory);
            }
            // Replace participant list from server — do not keep stale streams from a prior session
            if (res.participants) {
              console.log(`📡 Syncing ${res.participants.length} initial participant states`);
              setParticipants(
                res.participants.map((p: any) => ({
                  id: p.userId,
                  name: p.userName || "Participant",
                  avatar: (p.userName || "P")[0],
                  isVideoOn: !!p.isVideoOn,
                  isAudioOn: !!p.isAudioOn,
                  isScreenShare: !!p.isScreenSharing,
                  isHandRaised: !!p.isHandRaised,
                  isSpeaking: !!p.isSpeaking,
                  isLocal: false,
                  stream: null,
                  screenStream: null,
                }))
              );
            } else {
              setParticipants([]);
            }
            resolve();
          }
        });
      });
      console.log(
        "📨 join-room acknowledged",
        JSON.stringify({ meetingRoomId, userId, userName, socketId: socket.id })
      );

      // 1. Get Router RTP Capabilities
      const { rtpCapabilities } = await new Promise<any>((resolve, reject) => {
        socket.emit("sfu-get-router-rtp-capabilities", { roomId: meetingRoomId }, (res: any) => {
          if (res.error) reject(new Error(res.error));
          else resolve(res);
        });
      });
      
      // 2. Create Device
      const device = new Device();
      await device.load({ routerRtpCapabilities: rtpCapabilities });
      deviceRef.current = device;
      
      // 3. Create Send Transport
      const sendTransportData = await new Promise<any>((resolve, reject) => {
        socket.emit("sfu-create-transport", { roomId: meetingRoomId }, (res: any) => {
          if (res.error) reject(new Error(res.error));
          else resolve(res);
        });
      });
      
      const sendTransport = device.createSendTransport(sendTransportData);
      sendTransportRef.current = sendTransport;
      attachTransportDiagnostics(sendTransport, "send", session);
      
      sendTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
        socket.emit("sfu-connect-transport", { transportId: sendTransport.id, dtlsParameters }, (res: any) => {
          if (res.error) errback(res.error);
          else callback();
        });
      });
      
      sendTransport.on("produce", ({ kind, rtpParameters, appData }, callback, errback) => {
        socket.emit("sfu-produce", { 
          roomId: meetingRoomId, 
          transportId: sendTransport.id, 
          kind, 
          rtpParameters,
          appData
        }, (res: any) => {
          if (res.error) errback(res.error);
          else callback({ id: res.id });
        });
      });
      
      // 4. Create Receive Transport
      const recvTransportData = await new Promise<any>((resolve, reject) => {
        socket.emit("sfu-create-transport", { roomId: meetingRoomId }, (res: any) => {
          if (res.error) reject(new Error(res.error));
          else resolve(res);
        });
      });
      
      const recvTransport = device.createRecvTransport(recvTransportData);
      recvTransportRef.current = recvTransport;
      attachTransportDiagnostics(recvTransport, "recv", session);
      
      recvTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
        socket.emit("sfu-connect-transport", { transportId: recvTransport.id, dtlsParameters }, (res: any) => {
          if (res.error) errback(res.error);
          else callback();
        });
      });
      
      console.log("✅ SFU Device and Transports ready");
      setSfuReady(true);
      setConnectionStatus("connected");
      
      // Process any consume requests that arrived before the device/recv transport were ready
      if (pendingConsumesRef.current.length > 0) {
        console.log(
          `📡 Processing ${pendingConsumesRef.current.length} queued consume requests after SFU init`
        );
        const queued = [...pendingConsumesRef.current];
        pendingConsumesRef.current = [];
        for (const data of queued) {
          await consumeRemote(data);
        }
      }

      // 5. Get existing producers in the room (we already joined above)
      socket.emit("sfu-get-producers", { roomId: meetingRoomId }, async (res: any) => {
        if (!res.producers) return;
        console.log(`📡 Found ${res.producers.length} existing producers in room`);
        const screenSharerIds = new Set<string>();
        for (const producerData of res.producers) {
          if (producerData.kind === "screen") {
            screenSharerIds.add(producerData.userId);
          }
          await consumeRemote(producerData);
        }
        // Clear stale screen-share flags when server media state says sharing but no producer exists
        setParticipants((prev) =>
          prev.map((p) => {
            if (!p.isScreenShare) return p;
            if (screenSharerIds.has(p.id)) return p;
            return { ...p, isScreenShare: false, screenStream: null };
          })
        );
      });

      // 6. Initial production (respect camera/mic toggles)
      if (localStreamRef.current) {
        const videoTrack = localStreamRef.current.getVideoTracks()[0];
        const audioTrack = localStreamRef.current.getAudioTracks()[0];
        if (isVideoEnabledRef.current && videoTrack?.enabled && videoTrack.readyState === "live") {
          await produceMedia("video", videoTrack);
        }
        if (isAudioEnabledRef.current && audioTrack?.enabled && audioTrack.readyState === "live") {
          await produceMedia("audio", audioTrack);
        }
      }
      if (screenStreamRef.current) {
        await produceMedia("screen", screenStreamRef.current.getVideoTracks()[0]);
      }

    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect video";
      console.error("❌ Failed to initialize SFU:", err);
      setSfuError(message);
      isInitialized.current = false;
      setSfuReady(false);
    }
  }, [socket, meetingRoomId, consumeRemote, produceMedia, userId, userName, preferredHostUserId, organizationId, attachTransportDiagnostics]);

  useEffect(() => {
    if (!enabled) {
      disconnectRecoverRef.current = false;
      setMeetingStartedAtMs(null);
      setParticipants([]);
    }
  }, [enabled]);

  useEffect(() => {
    if (!socket) return;

    const onDisconnect = () => {
      if (!enabled || !meetingRoomId) return;
      disconnectRecoverRef.current = true;
      sfuSessionRef.current += 1;
      clearDisconnectedTimer("send");
      clearDisconnectedTimer("recv");
      producersRef.current.forEach((p) => {
        try {
          p.close();
        } catch (_) {
          /* ignore */
        }
      });
      producersRef.current.clear();
      consumersRef.current.forEach((c) => {
        try {
          c.close();
        } catch (_) {
          /* ignore */
        }
      });
      consumersRef.current.clear();
      pendingConsumesRef.current = [];
      try {
        sendTransportRef.current?.close();
      } catch (_) {
        /* ignore */
      }
      try {
        recvTransportRef.current?.close();
      } catch (_) {
        /* ignore */
      }
      deviceRef.current = null;
      sendTransportRef.current = null;
      recvTransportRef.current = null;
      isInitialized.current = false;
      setParticipants([]);
      setMeetingStartedAtMs(null);
      setSfuReady(false);
      setSfuError(null);
      setConnectionStatus("connected");
      iceRestartAttemptsRef.current = { send: 0, recv: 0 };
    };

    const onConnect = () => {
      if (!disconnectRecoverRef.current || !enabled || !meetingRoomId) return;
      disconnectRecoverRef.current = false;
      initSFU();
    };

    socket.on("disconnect", onDisconnect);
    socket.on("connect", onConnect);
    return () => {
      socket.off("disconnect", onDisconnect);
      socket.off("connect", onConnect);
    };
  }, [socket, enabled, meetingRoomId, initSFU, clearDisconnectedTimer]);

  const initSFURef = useRef(initSFU);
  const consumeRemoteRef = useRef(consumeRemote);
  initSFURef.current = initSFU;
  consumeRemoteRef.current = consumeRemote;

  useEffect(() => {
    if (enabled) {
      initSFURef.current();
    }
    
    const handleNewProducer = (data: any) => {
      consumeRemoteRef.current(data);
    };

    const handleMediaStateChanged = ({ userId: changedUserId, isVideoOn, isAudioOn, isScreenSharing, isHandRaised, isSpeaking }: any) => {
      setParticipants(prev => prev.map(p => {
        if (p.id !== changedUserId) return p;
        return {
          ...p,
          isVideoOn,
          isAudioOn,
          isScreenShare: isScreenSharing,
          isHandRaised,
          isSpeaking,
          screenStream: isScreenSharing ? p.screenStream : null,
        };
      }));
    };

    const handleUserJoined = ({ userId: remoteUserId, userName: remoteUserName }: { userId: string, userName: string }) => {
      console.log(`📡 User joined the SFU room: ${remoteUserName} (${remoteUserId})`);
      setParticipants(prev => {
        if (prev.find(p => p.id === remoteUserId)) return prev;
        return [...prev, {
          id: remoteUserId,
          name: remoteUserName || "Participant",
          avatar: (remoteUserName || "P")[0],
          isVideoOn: false,
          isAudioOn: false,
          isLocal: false,
          stream: null
        }];
      });
    };
    
    const handleUserLeft = ({ userId: leftUserId }: { userId: string }) => {
      console.log(`📡 User left the SFU room: ${leftUserId}`);
      setParticipants(prev => prev.filter(p => p.id !== leftUserId));
      // Cleanup associated consumers? 
      // (Implementation simplified: consumers map is globally cleared on unmount)
    };

    const handleRoomHostChanged = ({ hostUserId: nextHost }: { hostUserId: string }) => {
      if (nextHost) setHostUserId(nextHost);
    };
    
    on("sfu-new-producer", handleNewProducer);
    on("media-state-changed", handleMediaStateChanged);
    on("user-joined", handleUserJoined);
    on("user-left", handleUserLeft);
    on("room-host-changed", handleRoomHostChanged);
    
    return () => {
      console.log(
        "🧹 Cleaning up SFU hook effect",
        JSON.stringify({ meetingRoomId, userId, socketId: socket?.id })
      );
      sfuSessionRef.current += 1;
      clearDisconnectedTimer("send");
      clearDisconnectedTimer("recv");
      if (socket && socket.connected) {
        console.log(
          "📨 Emitting leave-room from useSFU",
          JSON.stringify({ meetingRoomId, userId, socketId: socket.id })
        );
        emit("leave-room", { roomId: meetingRoomId, userId });
      } else {
        console.log(
          "⏭️ Skipping leave-room from useSFU (socket not connected)",
          JSON.stringify({ meetingRoomId, userId, socketId: socket?.id })
        );
      }
      off("sfu-new-producer", handleNewProducer);
      off("media-state-changed", handleMediaStateChanged);
      off("user-joined", handleUserJoined);
      off("user-left", handleUserLeft);
      off("room-host-changed", handleRoomHostChanged);
      
      // Close all producers, consumers, and transports when leaving
      producersRef.current.forEach(p => p.close());
      producersRef.current.clear();
      consumersRef.current.forEach(c => c.close());
      consumersRef.current.clear();
      pendingConsumesRef.current = [];
      try {
        sendTransportRef.current?.close();
      } catch (_) {
        /* ignore */
      }
      try {
        recvTransportRef.current?.close();
      } catch (_) {
        /* ignore */
      }
      
      // Reset initialization state on cleanup
      isInitialized.current = false;
      deviceRef.current = null;
      sendTransportRef.current = null;
      recvTransportRef.current = null;
      setParticipants([]);
      setConnectionStatus("connected");
      iceRestartAttemptsRef.current = { send: 0, recv: 0 };
    };
  }, [enabled, meetingRoomId, userId, socket, on, off, emit, clearDisconnectedTimer]);

  // Sync stream changes: only produce when track is live and enabled; close producer when off
  useEffect(() => {
    if (!localStream) {
      const vExisting = producersRef.current.get("video");
      if (vExisting) {
        vExisting.close();
        producersRef.current.delete("video");
      }
      const aExisting = producersRef.current.get("audio");
      if (aExisting) {
        aExisting.close();
        producersRef.current.delete("audio");
      }
      return;
    }
    const videoTrack = localStream.getVideoTracks()[0];
    const audioTrack = localStream.getAudioTracks()[0];
    const videoLive = videoTrack?.readyState === "live" && videoTrack?.enabled;
    const audioLive = audioTrack?.readyState === "live" && audioTrack?.enabled;

    if (isVideoEnabled && videoLive) {
      produceMedia("video", videoTrack);
    } else {
      const vExisting = producersRef.current.get("video");
      if (vExisting) {
        vExisting.close();
        producersRef.current.delete("video");
      }
    }
    if (isAudioEnabled && audioLive) {
      produceMedia("audio", audioTrack);
    } else {
      const aExisting = producersRef.current.get("audio");
      if (aExisting) {
        aExisting.close();
        producersRef.current.delete("audio");
      }
    }
  }, [localStream, isVideoEnabled, isAudioEnabled, produceMedia]);

  useEffect(() => {
    if (screenStream) {
      produceMedia("screen", screenStream.getVideoTracks()[0]);
    } else if (producersRef.current.has("screen")) {
      producersRef.current.get("screen")?.close();
      producersRef.current.delete("screen");
    }
  }, [screenStream]);

  return {
    participants,
    meetingStartedAtMs,
    hostUserId,
    sessionChatHistory,
    sfuError,
    sfuReady,
    connectionStatus,
  };
}
