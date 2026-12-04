import { useEffect, useRef, useState, useCallback } from "react";
import { useSocket } from "@/contexts/SocketContext";
import { Participant } from "@/components/meetings/VideoGrid";

export function useWebRTC(
  roomId: string, 
  userId: string, 
  userName: string, 
  localStream: MediaStream | null,
  screenStream: MediaStream | null,
  options?: {
    onDataChannel?: (pc: RTCPeerConnection) => void;
    enabled?: boolean;
    /** ICE servers from server (includes TURN for cross-network). If not set, uses STUN only. */
    iceServers?: RTCIceServer[];
  }
) {
  const { socket, emit, on, off } = useSocket();
  const enabled = options?.enabled ?? true;
  const onDataChannel = options?.onDataChannel;
  const iceServers = options?.iceServers;
  const [participants, setParticipants] = useState<Participant[]>([]);
  const peerConnections = useRef<Record<string, RTCPeerConnection>>({});
  const remoteStreams = useRef<Record<string, MediaStream>>({});
  const iceQueues = useRef<Record<string, RTCIceCandidateInit[]>>({});

  const defaultIceServers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];

  const setBitrate = useCallback(async (pc: RTCPeerConnection, kind: string, maxBitrate: number) => {
    try {
      const senders = pc.getSenders();
      const sender = senders.find(s => s.track?.kind === kind);
      if (sender) {
        const parameters = sender.getParameters();
        if (!parameters.encodings) {
          parameters.encodings = [{}];
        }
        parameters.encodings[0].maxBitrate = maxBitrate;
        await sender.setParameters(parameters);
        console.log(`📡 Set bitrate for ${kind} to ${maxBitrate / 1000}kbps`);
      }
    } catch (err) {
      console.warn(`📡 Failed to set bitrate for ${kind}:`, err);
    }
  }, []);

  const createPeerConnection = useCallback((remoteUserId: string) => {
    const servers = (iceServers && iceServers.length > 0) ? iceServers : defaultIceServers;
    const pc = new RTCPeerConnection({ iceServers: servers });

    pc.onnegotiationneeded = async () => {
      try {
        console.log(`📡 Negotiation needed for ${remoteUserId}`);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        emit("webrtc-offer", { roomId, offer, toUserId: remoteUserId, fromUserId: userId, fromUserName: userName });
      } catch (err) {
        console.error("❌ Error during negotiation:", err);
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        emit("ice-candidate", { roomId, candidate: event.candidate, toUserId: remoteUserId, fromUserId: userId });
      }
    };

    pc.ontrack = (event) => {
      const label = (event.track.label || "").toLowerCase();
      console.log(`📡 Received remote track from ${remoteUserId}:`, event.track.kind, "label:", event.track.label);
      const stream = event.streams[0];
      if (!stream) return;

      setParticipants(prev => prev.map(p => {
        if (p.id !== remoteUserId) return p;

        // Prefer label to identify screen share (getDisplayMedia usually sets "screen" or "window")
        const isScreenTrack =
          label.includes("screen") ||
          label.includes("window") ||
          label.includes("display") ||
          p.isScreenShare;

        if (event.track.kind === "video" && isScreenTrack) {
          console.log(`📡 Assigned to screenStream for ${remoteUserId}`);
          return { ...p, screenStream: stream };
        }
        // Second video stream from same peer without screen label → treat as screen (e.g. camera + screen)
        if (event.track.kind === "video" && p.stream && p.stream.id !== stream.id && !p.screenStream) {
          console.log(`📡 Assigned to screenStream (second video) for ${remoteUserId}`);
          return { ...p, screenStream: stream };
        }
        // Main camera stream
        if (event.track.kind === "video") {
          console.log(`📡 Assigned to main stream for ${remoteUserId}`);
          return { ...p, stream };
        }
        // Audio: ensure participant has a stream that includes audio
        if (event.track.kind === "audio") {
          const currentHasAudio = p.stream?.getAudioTracks().length;
          if (!p.stream) return { ...p, stream };
          if (!currentHasAudio && stream.getAudioTracks().length) return { ...p, stream };
        }
        return p;
      }));
    };

    if (localStream) {
      console.log(`📡 Adding ${localStream.getTracks().length} tracks to PC for ${remoteUserId}`);
      localStream.getTracks().forEach(track => {
        pc.addTrack(track, localStream);
      });
      // Apply bitrate limits after adding tracks
      setBitrate(pc, "video", 500000); // 500kbps for camera
    } else {
      console.warn(`📡 No local stream available to add tracks for ${remoteUserId}`);
    }

    peerConnections.current[remoteUserId] = pc;
    
    if (onDataChannel) {
      onDataChannel(pc);
    }
    
    return pc;
  }, [roomId, userId, localStream, emit, iceServers]);

  useEffect(() => {
    if (!socket || !roomId || !enabled) return;

    // Register all listeners BEFORE joining so we don't miss offers (e.g. when guest joins after host)
    // 1. Handle other user joining
    const handleUserJoined = async ({ userId: remoteUserId, userName: remoteUserName }: { userId: string, userName: string }) => {
      console.log(`📡 New user joined: ${remoteUserName} (${remoteUserId})`);
      
      // Add record for new participant
      setParticipants(prev => {
        if (prev.find(p => p.id === remoteUserId)) return prev;
        return [...prev, {
          id: remoteUserId,
          name: remoteUserName || "Participant",
          avatar: (remoteUserName || "P")[0],
          isVideoOn: true,
          isAudioOn: true,
          isLocal: false,
          stream: null
        }];
      });

      // Create offer
      const pc = createPeerConnection(remoteUserId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      emit("webrtc-offer", { roomId, offer, toUserId: remoteUserId, fromUserId: userId, fromUserName: userName });
    };

    // 3. Handle incoming offer (initial connection or renegotiation e.g. screen share added)
    const handleOffer = async ({ offer, fromUserId, fromUserName }: { offer: RTCSessionDescriptionInit, fromUserId: string, fromUserName: string }) => {
      console.log(`📡 Received offer from ${fromUserName || fromUserId}`);
      
      setParticipants(prev => {
        if (prev.find(p => p.id === fromUserId)) return prev;
        return [...prev, {
          id: fromUserId,
          name: fromUserName || "Participant",
          avatar: (fromUserName || "P")[0],
          isVideoOn: true,
          isAudioOn: true,
          isLocal: false,
          stream: null
        }];
      });

      let pc = peerConnections.current[fromUserId];
      const isRenegotiation = pc && pc.signalingState !== "closed";

      if (isRenegotiation) {
        // Use existing connection so the new track (e.g. screen) is negotiated on the same PC
        console.log(`📡 Renegotiating existing connection with ${fromUserId}`);
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          emit("webrtc-answer", { roomId, answer, toUserId: fromUserId, fromUserId: userId });
          await processIceQueue(fromUserId, pc);
        } catch (err) {
          console.error("❌ Renegotiation failed, falling back to new connection:", err);
          pc.close();
          delete peerConnections.current[fromUserId];
          pc = createPeerConnection(fromUserId);
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          emit("webrtc-answer", { roomId, answer, toUserId: fromUserId, fromUserId: userId });
          await processIceQueue(fromUserId, pc);
        }
      } else {
        pc = createPeerConnection(fromUserId);
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        emit("webrtc-answer", { roomId, answer, toUserId: fromUserId, fromUserId: userId });
        await processIceQueue(fromUserId, pc);
      }
    };

    // 4. Handle incoming answer
    const handleAnswer = async ({ answer, fromUserId }: { answer: RTCSessionDescriptionInit, fromUserId: string }) => {
      console.log(`📡 Received answer from ${fromUserId}`);
      const pc = peerConnections.current[fromUserId];
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        await processIceQueue(fromUserId, pc);
      }
    };

    // 5. Handle ICE candidates
    const handleIceCandidate = async ({ candidate, fromUserId }: { candidate: RTCIceCandidateInit, fromUserId: string }) => {
      const pc = peerConnections.current[fromUserId];
      if (pc) {
        if (pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.error("❌ Error adding ice candidate:", e);
          }
        } else {
          // Queue candidate
          if (!iceQueues.current[fromUserId]) iceQueues.current[fromUserId] = [];
          iceQueues.current[fromUserId].push(candidate);
        }
      }
    };

    // Helper to process queued candidates
    const processIceQueue = async (userId: string, pc: RTCPeerConnection) => {
      const queue = iceQueues.current[userId];
      if (queue && pc.remoteDescription) {
        console.log(`📡 Processing ${queue.length} queued ICE candidates for ${userId}`);
        for (const candidate of queue) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.error("❌ Error adding queued ice candidate:", e);
          }
        }
        delete iceQueues.current[userId];
      }
    };

    // 6. Handle user leaving
    const handleUserLeft = ({ userId: leftUserId }: { userId: string }) => {
      console.log(`📡 User left: ${leftUserId}`);
      
      // Close peer connection
      const pc = peerConnections.current[leftUserId];
      if (pc) {
        pc.close();
        delete peerConnections.current[leftUserId];
      }
      delete iceQueues.current[leftUserId];
      
      // Remove from participants
      setParticipants(prev => prev.filter(p => p.id !== leftUserId));
      
      // Remove remote stream
      delete remoteStreams.current[leftUserId];
    };

    // 7. Handle media state changes
    const handleMediaStateChanged = ({ userId: remoteUserId, isVideoOn, isAudioOn, isScreenSharing, isHandRaised, isSpeaking }: { userId: string, isVideoOn: boolean, isAudioOn: boolean, isScreenSharing?: boolean, isHandRaised?: boolean, isSpeaking?: boolean }) => {
      console.log(`📡 Media state changed for ${remoteUserId}: Video=${isVideoOn}, Audio=${isAudioOn}, Screen=${isScreenSharing}, Speaking=${isSpeaking}`);
      setParticipants(prev => prev.map(p => 
        p.id === remoteUserId ? { 
          ...p, 
          isVideoOn, 
          isAudioOn, 
          isScreenShare: !!isScreenSharing,
          isHandRaised: !!isHandRaised,
          isSpeaking: !!isSpeaking,
          screenStream: isScreenSharing ? p.screenStream : null 
        } : p
      ));
    };

    on("user-joined", handleUserJoined);
    on("webrtc-offer", handleOffer);
    on("webrtc-answer", handleAnswer);
    on("ice-candidate", handleIceCandidate);
    on("user-left", handleUserLeft);
    on("media-state-changed", handleMediaStateChanged);

    // 2. Join the room only after listeners are registered
    if (socket && socket.connected) {
      console.log(
        "📨 Emitting join-room from useWebRTC",
        JSON.stringify({ roomId, userId, userName, socketId: socket.id })
      );
      emit("join-room", { roomId, userId, userName });
    } else {
      console.log(
        "⏭️ Skipping join-room from useWebRTC (socket not connected)",
        JSON.stringify({ roomId, userId, userName, socketId: socket?.id })
      );
    }

    return () => {
      console.log(
        "🧹 Cleaning up useWebRTC",
        JSON.stringify({ roomId, userId, socketId: socket.id })
      );
      if (socket && socket.connected) {
        console.log(
          "📨 Emitting leave-room from useWebRTC",
          JSON.stringify({ roomId, userId, socketId: socket.id })
        );
        emit("leave-room", { roomId, userId });
      } else {
        console.log(
          "⏭️ Skipping leave-room from useWebRTC (socket not connected)",
          JSON.stringify({ roomId, userId, socketId: socket.id })
        );
      }
      off("user-joined", handleUserJoined);
      off("webrtc-offer", handleOffer);
      off("webrtc-answer", handleAnswer);
      off("ice-candidate", handleIceCandidate);
      off("user-left", handleUserLeft);
      off("media-state-changed", handleMediaStateChanged);
      
      // Cleanup peer connections
      Object.values(peerConnections.current).forEach(pc => pc.close());
      peerConnections.current = {};
      setParticipants([]);
    };
  }, [socket, roomId, userId, emit, on, off, createPeerConnection, enabled]);

  // 8. Handle local stream changes - Sync tracks to all active peer connections
  useEffect(() => {
    if (!localStream) return;
    
    Object.entries(peerConnections.current).forEach(([remoteUserId, pc]) => {
      if (pc.signalingState !== "closed") {
        const senders = pc.getSenders();
        localStream.getTracks().forEach(track => {
          const sender = senders.find(s => s.track?.kind === track.kind);
          if (sender) {
            console.log(`📡 Replacing ${track.kind} track for ${remoteUserId}`);
            sender.replaceTrack(track);
          } else {
            console.log(`📡 Adding ${track.kind} track for ${remoteUserId}`);
            pc.addTrack(track, localStream);
          }
        });
        // Reinforce bitrate limit after sync
        setBitrate(pc, "video", 500000);
      }
    });
  }, [localStream]);
  // 9. Handle screen stream changes
  useEffect(() => {
    Object.entries(peerConnections.current).forEach(([remoteUserId, pc]) => {
      if (pc.signalingState !== "closed") {
        const senders = pc.getSenders();
        
        if (screenStream) {
          console.log(`📡 Syncing screen stream tracks for ${remoteUserId}`);
          screenStream.getTracks().forEach(track => {
            const sender = senders.find(s => s.track?.id === track.id);
            if (!sender) {
              console.log(`📡 Adding new screen track: ${track.kind}`);
              pc.addTrack(track, screenStream);
            }
          });
          // Higher bitrate for screen share to keep it sharp
          setBitrate(pc, "video", 4000000); // 4 Mbps for sharp screen share
        } else {
          // Remove screen tracks if screen sharing stopped
          senders.forEach(sender => {
            // How to identify screen tracks? Usually they are not in localStream
            const isLocalTrack = localStream?.getTracks().some(t => t.id === sender.track?.id);
            if (sender.track && !isLocalTrack) {
              console.log(`📡 Removing non-local track (screen share?) for ${remoteUserId}`);
              pc.removeTrack(sender);
            }
          });
        }
      }
    });
  }, [screenStream, localStream]);

  return { participants, setParticipants };
}
