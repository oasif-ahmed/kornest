import { Server, Socket } from "socket.io";
import { Server as HttpServer } from "http";
import mongoose from "mongoose";
import { mediasoupService } from "./services/mediasoup";
import { presenceService } from "./services/presence";
import { recordMeetingSessionEnd } from "./services/meetingSession";
import { verifyAuthToken } from "./lib/authToken";
import {
  assertVideoJoinAllowed,
  resolveOrgIdFromRoomId,
} from "./lib/videoUsage";
import { Meeting, User } from "./models";
import { setSocketServer } from "./services/socketEmitter";
import { normalizeMeetRoomId } from "../shared/meet";
import {
  isOrgChatRoomId,
  normalizeOrgChatRoomId,
  parseOrgChatRoomId,
  CHAT_SOCKET_JOIN_EVENT,
  CHAT_SOCKET_LEAVE_EVENT,
} from "../shared/chat";
import {
  requireMeetingMember,
  requireTransportOwner,
  requireConsumerOwner,
  type MeetingSocketUser,
} from "./lib/sfuAuth";
import { meetLogger } from "./lib/meetLogger";
import {
  recordMeetJoinError,
  recordMeetJoinSuccess,
  recordMeetSessionDuration,
  recordMeetSfuError,
} from "./lib/meetMetrics";
import { signalingState } from "./lib/signalingState";

export type SignalingHandle = {
  io: Server;
  close: () => void;
  shutdown: () => Promise<void>;
  getSessionStats: () => { activeRooms: number; activeParticipants: number };
};

function normalizeOrigin(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function getSocketCorsOrigin(): string | string[] | boolean {
  const raw = process.env.CORS_ORIGIN || process.env.APP_URL;
  if (!raw) {
    return process.env.NODE_ENV === "production" ? false : true;
  }
  const origins = raw
    .split(",")
    .map((s) => normalizeOrigin(s))
    .filter(Boolean);
  return origins.length === 1 ? origins[0] : origins;
}

export function setupSignaling(httpServer: HttpServer): SignalingHandle {
  const io = new Server(httpServer, {
    cors: {
      origin: getSocketCorsOrigin(),
      methods: ["GET", "POST"],
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (token) {
      const userId = verifyAuthToken(token);
      if (userId) {
        (socket.data as { authUserId?: string }).authUserId = userId;
      }
    }
    next();
  });

  /** roomId -> userId -> Set of socket ids (tabs/devices) */
  const roomUserSockets = new Map<string, Map<string, Set<string>>>();
  /** Wall-clock ms when the first socket joined this room this session (cleared when room empties). */
  const roomMeetingStartedAt = new Map<string, number>();
  /** App userId of the meeting host for this room session (first joiner unless preferredHostUserId is set). */
  const roomHostUserId = new Map<string, string>();
  /** In-session meeting chat history for late joiners (cleared when room empties). */
  const roomChatHistory = new Map<string, any[]>();
  /** Unique app user ids that joined this room session (for history participant count). */
  const roomParticipantIds = new Map<string, Set<string>>();
  /** Video engine used for this room session (agora | sfu). */
  const roomVideoEngine = new Map<string, string>();
  const MAX_MEETING_CHAT_HISTORY = 200;

  /** Throttle media-state fan-out per user (max ~5/sec). */
  const mediaStateLastEmit = new Map<string, number>();
  const mediaStateLastPayload = new Map<
    string,
    {
      isVideoOn?: boolean;
      isAudioOn?: boolean;
      isScreenSharing?: boolean;
      isHandRaised?: boolean;
      isSpeaking?: boolean;
    }
  >();

  function normalizeRoomId(roomId: string) {
    return normalizeMeetRoomId(roomId);
  }

  function resolveSocketRoomId(roomId: string): string {
    return isOrgChatRoomId(roomId)
      ? normalizeOrgChatRoomId(roomId)
      : normalizeRoomId(roomId);
  }

  function canAccessOrgChatRoom(
    socket: Socket,
    roomId: string,
    fallbackOrgId?: string
  ): boolean {
    if (!isOrgChatRoomId(roomId)) return true;
    const parsed = parseOrgChatRoomId(roomId);
    const socketOrg =
      (socket.data as { organizationId?: string }).organizationId ?? fallbackOrgId;
    if (!parsed || !socketOrg) return false;
    return parsed.organizationId === socketOrg.trim().toUpperCase();
  }

  function getFirstUserInRoom(roomId: string): string | undefined {
    const roomMap = roomUserSockets.get(roomId);
    if (!roomMap) return undefined;
    for (const uid of roomMap.keys()) return uid;
    return undefined;
  }

  function transferRoomHost(roomId: string, leavingUserId: string) {
    if (roomHostUserId.get(roomId) !== leavingUserId) return;
    const nextHost = getFirstUserInRoom(roomId);
    if (nextHost) {
      roomHostUserId.set(roomId, nextHost);
      io.to(roomId).emit("room-host-changed", { hostUserId: nextHost });
    } else {
      roomHostUserId.delete(roomId);
    }
  }

  function getTotalSocketsInRoom(roomId: string): number {
    const roomMap = roomUserSockets.get(roomId);
    if (!roomMap) return 0;
    let n = 0;
    roomMap.forEach((set) => {
      n += set.size;
    });
    return n;
  }

  function addSocketToMeetingRoom(roomId: string, userId: string, socketId: string) {
    if (!roomUserSockets.has(roomId)) roomUserSockets.set(roomId, new Map());
    const roomMap = roomUserSockets.get(roomId)!;
    if (!roomMap.has(userId)) roomMap.set(userId, new Set());
    roomMap.get(userId)!.add(socketId);
  }

  function removeSocketFromMeetingRoom(
    roomId: string,
    userId: string,
    socketId: string
  ): { userFullyLeft: boolean; roomNowEmpty: boolean } {
    const roomMap = roomUserSockets.get(roomId);
    if (!roomMap) return { userFullyLeft: false, roomNowEmpty: false };
    const set = roomMap.get(userId);
    if (!set) return { userFullyLeft: false, roomNowEmpty: false };
    set.delete(socketId);
    let userFullyLeft = false;
    if (set.size === 0) {
      roomMap.delete(userId);
      userFullyLeft = true;
    }
    const roomNowEmpty = roomMap.size === 0;
    if (roomNowEmpty) {
      roomUserSockets.delete(roomId);
    }
    return { userFullyLeft, roomNowEmpty };
  }

  function getSessionStats() {
    let activeParticipants = 0;
    roomUserSockets.forEach((roomMap) => {
      activeParticipants += roomMap.size;
    });
    return {
      activeRooms: roomUserSockets.size,
      activeParticipants,
    };
  }

  function finalizeRoomSession(roomId: string) {
    const startedAtMs = roomMeetingStartedAt.get(roomId);
    const participantIds = roomParticipantIds.get(roomId) ?? new Set<string>();
    const videoEngine = roomVideoEngine.get(roomId);
    const participantCount = participantIds.size;
    const sessionDurationSec =
      startedAtMs != null ? Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000)) : 0;

    roomMeetingStartedAt.delete(roomId);
    roomHostUserId.delete(roomId);
    roomChatHistory.delete(roomId);
    roomParticipantIds.delete(roomId);
    roomVideoEngine.delete(roomId);

    if (startedAtMs == null) return;

    meetLogger.info("meet.room.empty", {
      roomId,
      sessionDurationSec,
      participantCount,
      videoEngine: videoEngine ?? "unknown",
    });

    recordMeetSessionDuration(sessionDurationSec);

    void recordMeetingSessionEnd({
      roomId,
      startedAtMs,
      participantIds,
      videoEngine,
    }).catch((err) => {
      meetLogger.error("meet.session.record_failed", {
        roomId,
        message: err instanceof Error ? err.message : String(err),
      });
    });
  }

  const socketToUser = new Map<string, MeetingSocketUser>();

  type ChatSocketBinding = {
    roomId: string;
    userId: string;
    organizationId?: string;
  };

  /** Team chat room membership — separate from meeting `socketToUser` / billing maps. */
  const chatSocketRooms = new Map<string, ChatSocketBinding>();

  function leaveChatSocket(socket: Socket, reason?: string): boolean {
    const binding = chatSocketRooms.get(socket.id);
    if (!binding) return false;
    socket.leave(binding.roomId);
    chatSocketRooms.delete(socket.id);
    meetLogger.info("chat.leave", {
      socketId: socket.id,
      roomId: binding.roomId,
      userId: binding.userId,
      reason: reason ?? "explicit",
    });
    return true;
  }

  async function handleChatJoinRoom(
    socket: Socket,
    payload: { roomId: string; userId: string; organizationId?: string },
    callback?: (res: { success?: boolean; error?: string; message?: string }) => void
  ) {
    if (signalingState.isShuttingDown()) {
      callback?.({
        error: "server_shutting_down",
        message: "Server is restarting. Please try again in a moment.",
      });
      return;
    }

    const { roomId, userId, organizationId: clientOrgId } = payload;

    if (!isOrgChatRoomId(roomId)) {
      callback?.({ error: "invalid_room", message: "Not a team chat room." });
      return;
    }

    const authUserId = (socket.data as { authUserId?: string }).authUserId;
    if (!authUserId || authUserId !== userId) {
      meetLogger.warn("chat.join.denied", {
        socketId: socket.id,
        roomId,
        userId,
        reason: authUserId ? "session_mismatch" : "missing_auth",
      });
      callback?.({
        error: "unauthorized",
        message: "Sign in required to join chat.",
      });
      return;
    }

    let organizationId = parseOrgChatRoomId(roomId)?.organizationId;
    if (!organizationId && clientOrgId) organizationId = clientOrgId;
    if (!organizationId) {
      organizationId = (socket.data as { organizationId?: string }).organizationId;
    }

    if (!canAccessOrgChatRoom(socket, roomId, organizationId)) {
      meetLogger.warn("chat.join.denied", {
        socketId: socket.id,
        roomId,
        userId,
        reason: "org_mismatch",
      });
      callback?.({
        error: "unauthorized",
        message: "You cannot join this chat room.",
      });
      return;
    }

    const normalizedRoomId = resolveSocketRoomId(roomId);
    leaveChatSocket(socket, "switch");

    socket.join(normalizedRoomId);
    const socketData = socket.data as { organizationId?: string };
    if (organizationId && !socketData.organizationId) {
      socketData.organizationId = organizationId;
    }
    chatSocketRooms.set(socket.id, {
      roomId: normalizedRoomId,
      userId,
      organizationId,
    });

    meetLogger.info("chat.join", {
      socketId: socket.id,
      roomId: normalizedRoomId,
      userId,
      orgId: organizationId ?? null,
    });

    callback?.({ success: true });
  }

  console.log("📡 Signaling server initialized");

  io.on("connection", (socket: Socket) => {
    console.log(`🔌 Socket connected: ${socket.id} (Total: ${io.engine.clientsCount})`);

    socket.on("user:init", async ({ userId }: { userId: string; userName?: string; organizationId?: string }) => {
      const authUserId = (socket.data as { authUserId?: string }).authUserId;
      if (!authUserId || authUserId !== userId) {
        meetLogger.warn("presence.init.denied", {
          socketId: socket.id,
          userId,
          authUserId: authUserId ?? null,
          reason: authUserId ? "session_mismatch" : "missing_auth",
        });
        return;
      }

      const user = await User.findById(userId).select("firstName lastName organizationId").lean();
      if (!user?.organizationId) {
        meetLogger.warn("presence.init.denied", {
          socketId: socket.id,
          userId,
          reason: "user_not_found",
        });
        return;
      }

      const organizationId = user.organizationId.toString();
      const userName =
        `${(user as any).firstName || ""} ${(user as any).lastName || ""}`.trim() || "User";

      (socket.data as { organizationId?: string }).organizationId = organizationId;
      const { isNewTransition } = presenceService.handleUserInit(
        socket.id,
        { userId, userName, organizationId },
        io
      );

      const orgRoom = `org-${organizationId}`;
      socket.join(orgRoom);

      if (isNewTransition) {
        io.to(orgRoom).emit("user:status-changed", { userId, status: "online" });
      }

      const onlineUsers = presenceService.getOnlineUsersInOrg(organizationId);
      socket.emit("presence:initial-state", { onlineUsers });

      console.log(`👤 User initialized: ${userName} (Socket: ${socket.id}, Org: ${organizationId})`);
    });

    socket.on("presence:sync", async () => {
      const authUserId = (socket.data as { authUserId?: string }).authUserId;
      if (!authUserId) return;

      const user = await User.findById(authUserId).select("firstName lastName organizationId").lean();
      if (!user?.organizationId) return;

      const organizationId = user.organizationId.toString();
      const userName =
        `${(user as any).firstName || ""} ${(user as any).lastName || ""}`.trim() || "User";

      (socket.data as { organizationId?: string }).organizationId = organizationId;
      const { isNewTransition } = presenceService.handleUserInit(
        socket.id,
        { userId: authUserId, userName, organizationId },
        io
      );
      const orgRoom = `org-${organizationId}`;
      socket.join(orgRoom);
      if (isNewTransition) {
        io.to(orgRoom).emit("user:status-changed", { userId: authUserId, status: "online" });
      }
      socket.emit("presence:initial-state", {
        onlineUsers: presenceService.getOnlineUsersInOrg(organizationId),
      });
    });

    socket.on("user:logout", () => {
      const { userId, organizationId, isFullDisconnect } = presenceService.handleDisconnect(socket.id);
      if (isFullDisconnect && userId && organizationId) {
        io.to(`org-${organizationId}`).emit("user:status-changed", { userId, status: "offline" });
      }

      // Cleanup meeting state if any
      leaveChatSocket(socket, "logout");

      const userData = socketToUser.get(socket.id);
      if (userData) {
        const { roomId, userId: meetingUserId } = userData;
        socket.leave(roomId);
        const { userFullyLeft, roomNowEmpty } = removeSocketFromMeetingRoom(
          roomId,
          meetingUserId,
          socket.id
        );
        socketToUser.delete(socket.id);
        if (userFullyLeft) {
          mediasoupService.cleanupUser(roomId, meetingUserId);
          transferRoomHost(roomId, meetingUserId);
          socket.to(roomId).emit("user-left", { userId: meetingUserId });
        }
        if (roomNowEmpty) {
          finalizeRoomSession(roomId);
          mediasoupService.cleanupRoom(roomId);
        }
        console.log(`👤 User meeting state cleaned up on logout: ${meetingUserId} in ${roomId}`);
      }

      console.log(`👤 User logged out: (Socket: ${socket.id})`);
    });

    socket.on(CHAT_SOCKET_JOIN_EVENT, (payload, callback) => {
      void handleChatJoinRoom(socket, payload, callback);
    });

    socket.on(
      CHAT_SOCKET_LEAVE_EVENT,
      ({ roomId, userId }: { roomId: string; userId: string }) => {
        const binding = chatSocketRooms.get(socket.id);
        if (!binding) return;
        const normalized = resolveSocketRoomId(roomId);
        if (binding.roomId !== normalized || binding.userId !== userId) return;
        leaveChatSocket(socket, "leave-room");
      }
    );

    socket.on("join-room", async ({ roomId, userId, userName, preferredHostUserId, videoEngine, organizationId: clientOrgId }: { roomId: string; userId: string; userName: string; preferredHostUserId?: string; videoEngine?: string; organizationId?: string }, callback?: (res: { success?: boolean, participants?: any[], meetingStartedAt?: number, hostUserId?: string, chatHistory?: any[], error?: string, message?: string }) => void) => {
      if (signalingState.isShuttingDown()) {
        recordMeetJoinError("server_shutting_down");
        if (typeof callback === "function") {
          callback({
            error: "server_shutting_down",
            message: "Server is restarting. Please try again in a moment.",
          });
        }
        return;
      }

      if (isOrgChatRoomId(roomId)) {
        recordMeetJoinError("chat_use_dedicated_join");
        meetLogger.warn("chat.join.rejected_on_meet_handler", {
          socketId: socket.id,
          roomId,
          userId,
        });
        if (typeof callback === "function") {
          callback({
            error: "invalid_join",
            message: "Team chat rooms must use chat-join-room.",
          });
        }
        return;
      }

      const isGuest = userId.startsWith("guest-");
      const authUserId = (socket.data as { authUserId?: string }).authUserId;
      const isVideoJoin = videoEngine === "agora" || videoEngine === "sfu";

      if (!isGuest && isVideoJoin) {
        if (!authUserId || authUserId !== userId) {
          recordMeetJoinError(authUserId ? "session_mismatch" : "missing_auth");
          meetLogger.warn("meet.join.denied", {
            socketId: socket.id,
            roomId,
            userId,
            reason: authUserId ? "session_mismatch" : "missing_auth",
          });
          if (typeof callback === "function") {
            callback({
              error: "unauthorized",
              message: authUserId
                ? "Session mismatch — sign out and sign in again, then rejoin."
                : "Sign in required to join video.",
            });
          }
          return;
        }
      }

      let organizationId = await resolveOrgIdFromRoomId(roomId);
      if (!organizationId && clientOrgId) organizationId = clientOrgId;
      if (!organizationId) {
        organizationId = (socket.data as { organizationId?: string }).organizationId;
      }

      if (isGuest && !organizationId && mongoose.Types.ObjectId.isValid(roomId.trim())) {
        const meeting = await Meeting.findById(roomId.trim())
          .select("isPublic organizationId accessType")
          .lean();
        if (meeting && (meeting.isPublic || meeting.accessType === "public")) {
          organizationId = meeting.organizationId?.toString();
        }
      }

      const normalizedRoomId = resolveSocketRoomId(roomId);
      const roomMapBefore = roomUserSockets.get(normalizedRoomId);
      const currentUnique = roomMapBefore?.size ?? 0;
      const isNewParticipant = !roomMapBefore?.has(userId);

      if (isVideoJoin && organizationId) {
        const check = await assertVideoJoinAllowed({
          organizationId,
          currentUniqueParticipants: currentUnique,
          isNewParticipant,
        });
        if (!check.allowed) {
          recordMeetJoinError(check.reason ?? "billing_limit");
          if (typeof callback === "function") {
            callback({ error: check.reason, message: check.message });
          }
          return;
        }
      }

      const socketsBeforeRoom = getTotalSocketsInRoom(normalizedRoomId);
      const userHadSocketsAlready =
        (roomMapBefore?.get(userId)?.size ?? 0) > 0;

      socket.join(normalizedRoomId);
      socketToUser.set(socket.id, {
        userId, 
        roomId: normalizedRoomId, 
        userName,
        isVideoOn: false,
        isAudioOn: false,
        isScreenSharing: false,
        isHandRaised: false
      });

      if (socketsBeforeRoom === 0) {
        roomMeetingStartedAt.set(normalizedRoomId, Date.now());
        roomHostUserId.set(normalizedRoomId, preferredHostUserId || userId);
        roomParticipantIds.set(normalizedRoomId, new Set());
        if (videoEngine) roomVideoEngine.set(normalizedRoomId, videoEngine);

        const meetingId = roomId.trim().toLowerCase();
        if (mongoose.Types.ObjectId.isValid(meetingId)) {
          Meeting.updateOne({ _id: meetingId }, { $set: { status: "ongoing" } }).catch(
            (err) => console.warn("Failed to set meeting status ongoing:", err)
          );
        }
      } else if (
        preferredHostUserId &&
        userId === preferredHostUserId &&
        roomHostUserId.get(normalizedRoomId) !== preferredHostUserId
      ) {
        roomHostUserId.set(normalizedRoomId, preferredHostUserId);
        io.to(normalizedRoomId).emit("room-host-changed", { hostUserId: preferredHostUserId });
      }
      addSocketToMeetingRoom(normalizedRoomId, userId, socket.id);
      if (!roomParticipantIds.has(normalizedRoomId)) {
        roomParticipantIds.set(normalizedRoomId, new Set());
      }
      roomParticipantIds.get(normalizedRoomId)!.add(userId);
      if (videoEngine === "agora") {
        roomVideoEngine.set(normalizedRoomId, "agora");
      } else if (!roomVideoEngine.has(normalizedRoomId)) {
        roomVideoEngine.set(normalizedRoomId, videoEngine || "sfu");
      }

      meetLogger.info("meet.join", {
        socketId: socket.id,
        roomId: normalizedRoomId,
        userId,
        userName,
        videoEngine: roomVideoEngine.get(normalizedRoomId) ?? videoEngine ?? "sfu",
        orgId: organizationId ?? null,
        isGuest,
        isNewParticipant,
      });

      if (isVideoJoin) {
        recordMeetJoinSuccess(roomVideoEngine.get(normalizedRoomId) ?? videoEngine ?? "sfu");
      }

      const meetingStartedAt = roomMeetingStartedAt.get(normalizedRoomId);
      const hostUserId = roomHostUserId.get(normalizedRoomId);
      const chatHistory = roomChatHistory.get(normalizedRoomId) || [];

      // Collect existing participants' media states (dedupe by user id)
      const participants: any[] = [];
      const seenUserIds = new Set<string>();
      socketToUser.forEach((data, sid) => {
        if (data.roomId === normalizedRoomId && sid !== socket.id) {
          if (seenUserIds.has(data.userId)) return;
          seenUserIds.add(data.userId);
          participants.push({
            userId: data.userId,
            userName: data.userName,
            isVideoOn: data.isVideoOn,
            isAudioOn: data.isAudioOn,
            isScreenSharing: data.isScreenSharing,
            isHandRaised: data.isHandRaised,
            isSpeaking: (data as any).isSpeaking
          });
        }
      });

      if (typeof callback === "function") {
        callback({
          success: true,
          participants,
          hostUserId,
          chatHistory,
          ...(meetingStartedAt !== undefined ? { meetingStartedAt } : {}),
        });
      }

      // Only notify others when this user was not already present (first tab/socket)
      if (!userHadSocketsAlready) {
        socket.to(normalizedRoomId).emit("user-joined", { userId, userName, socketId: socket.id });
      }
    });

    // --- SFU (Mediasoup) Handlers ---
    
    socket.on("sfu-get-router-rtp-capabilities", async ({ roomId }, callback) => {
      try {
        const { normalizedRoomId } = requireMeetingMember(socket, socketToUser, roomId);
        const router = await mediasoupService.getOrCreateRouter(normalizedRoomId);
        callback({ rtpCapabilities: router.rtpCapabilities });
      } catch (err: any) {
        callback({ error: err.message });
      }
    });

    socket.on("sfu-create-transport", async ({ roomId }, callback) => {
      try {
        const { userData, normalizedRoomId } = requireMeetingMember(socket, socketToUser, roomId);
        const transportData = await mediasoupService.createWebRtcTransport(
          normalizedRoomId,
          userData.userId
        );
        callback(transportData);
      } catch (err: any) {
        recordMeetSfuError("sfu-create-transport");
        meetLogger.error("meet.sfu.error", {
          event: "sfu-create-transport",
          roomId,
          message: err?.message ?? String(err),
        });
        callback({ error: err.message });
      }
    });

    socket.on("sfu-connect-transport", async ({ transportId, dtlsParameters }, callback) => {
      try {
        requireTransportOwner(socket, socketToUser, transportId);
        await mediasoupService.connectTransport(transportId, dtlsParameters);
        callback({ success: true });
      } catch (err: any) {
        callback({ error: err.message });
      }
    });

    socket.on("sfu-produce", async ({ roomId, transportId, kind, rtpParameters, appData }, callback) => {
      try {
        const { userData, normalizedRoomId } = requireMeetingMember(socket, socketToUser, roomId);
        requireTransportOwner(socket, socketToUser, transportId);
        const producerId = await mediasoupService.produce(transportId, kind, rtpParameters, {
          ...(appData || {}),
          roomId: normalizedRoomId,
          userId: userData.userId,
          userName: userData.userName,
        });

        const mediaKind = (appData && appData.kind) || kind;
        socket.to(normalizedRoomId).emit("sfu-new-producer", {
          producerId,
          userId: userData.userId,
          userName: userData.userName,
          kind: mediaKind,
        });

        callback({ id: producerId });
      } catch (err: any) {
        recordMeetSfuError("sfu-produce");
        meetLogger.error("meet.sfu.error", {
          event: "sfu-produce",
          roomId,
          message: err?.message ?? String(err),
        });
        callback({ error: err.message });
      }
    });

    socket.on("sfu-get-producers", async ({ roomId }, callback) => {
      try {
        const { normalizedRoomId } = requireMeetingMember(socket, socketToUser, roomId);
        const producers = mediasoupService.getProducersByRoom(normalizedRoomId);
        callback({ producers });
      } catch (err: any) {
        callback({ error: err.message });
      }
    });

    socket.on("sfu-consume", async ({ transportId, producerId, rtpCapabilities }, callback) => {
      try {
        const userData = socketToUser.get(socket.id);
        if (!userData) throw new Error("Not a member of this room");
        requireTransportOwner(socket, socketToUser, transportId);
        const consumerData = await mediasoupService.consume(
          transportId,
          producerId,
          rtpCapabilities,
          {
            roomId: userData.roomId,
            consumerUserId: userData.userId,
          }
        );
        callback(consumerData);
      } catch (err: any) {
        callback({ error: err.message });
      }
    });

    socket.on("sfu-resume-consumer", async ({ consumerId }, callback) => {
      try {
        requireConsumerOwner(socket, socketToUser, consumerId);
        await mediasoupService.resumeConsumer(consumerId);
        if (callback) callback({ success: true });
      } catch (err: any) {
        if (callback) callback({ error: err.message });
      }
    });

    socket.on("sfu-restart-transport-ice", async ({ transportId }, callback) => {
      try {
        requireTransportOwner(socket, socketToUser, transportId);
        const result = await mediasoupService.restartTransportIce(transportId);
        callback(result);
      } catch (err: any) {
        callback({ error: err.message });
      }
    });

    // --- Legacy / Shared Handlers ---

    socket.on("leave-room", ({ roomId, userId }: { roomId: string; userId: string }) => {
      if (leaveChatSocket(socket, "leave-room")) {
        return;
      }

      const userData = socketToUser.get(socket.id);

      console.log(
        "📨 leave-room received",
        JSON.stringify({
          socketId: socket.id,
          payload: { roomId, userId },
          mapped: userData || null,
        })
      );

      // If this socket is not associated with a user/room anymore, ignore duplicate calls
      if (!userData) {
        console.log(
          "⏭️ leave-room ignored (no mapping for socket)",
          JSON.stringify({ socketId: socket.id })
        );
        return;
      }

      const effectiveRoomId = userData.roomId || roomId;
      const effectiveUserId = userData.userId || userId;

      socket.leave(effectiveRoomId);
      const { userFullyLeft, roomNowEmpty } = removeSocketFromMeetingRoom(
        effectiveRoomId,
        effectiveUserId,
        socket.id
      );
      socketToUser.delete(socket.id);
      if (userFullyLeft) {
        mediasoupService.cleanupUser(effectiveRoomId, effectiveUserId);
        transferRoomHost(effectiveRoomId, effectiveUserId);
        socket.to(effectiveRoomId).emit("user-left", { userId: effectiveUserId });
      }
      if (roomNowEmpty) {
        finalizeRoomSession(effectiveRoomId);
        mediasoupService.cleanupRoom(effectiveRoomId);
      }
      if (userFullyLeft) {
        const startedAt = roomMeetingStartedAt.get(effectiveRoomId);
        meetLogger.info("meet.leave", {
          socketId: socket.id,
          roomId: effectiveRoomId,
          userId: effectiveUserId,
          roomEmpty: roomNowEmpty,
          sessionDurationSec:
            startedAt != null ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : null,
        });
      }
    });

    socket.on("webrtc-offer", ({ roomId, offer, toUserId, fromUserId, fromUserName }) => {
      console.log(`📡 Offer from ${fromUserName || fromUserId} to ${toUserId} in ${roomId}`);
      if (toUserId) {
        socketToUser.forEach((data, sid) => {
          if (data.roomId === roomId && data.userId === toUserId) {
            io.to(sid).emit("webrtc-offer", { offer, fromUserId, fromUserName });
          }
        });
      } else {
        socket.to(roomId).emit("webrtc-offer", { offer, fromUserId, fromUserName });
      }
    });

    socket.on("webrtc-answer", ({ roomId, answer, toUserId, fromUserId, fromUserName }) => {
      console.log(`📡 Answer from ${fromUserName || fromUserId} to ${toUserId} in ${roomId}`);
      if (toUserId) {
        socketToUser.forEach((data, sid) => {
          if (data.roomId === roomId && data.userId === toUserId) {
            io.to(sid).emit("webrtc-answer", { answer, fromUserId, fromUserName });
          }
        });
      } else {
        socket.to(roomId).emit("webrtc-answer", { answer, fromUserId, fromUserName });
      }
    });

    socket.on("ice-candidate", ({ roomId, candidate, toUserId, fromUserId }) => {
      if (toUserId) {
        socketToUser.forEach((data, sid) => {
          if (data.roomId === roomId && data.userId === toUserId) {
            io.to(sid).emit("ice-candidate", { candidate, fromUserId });
          }
        });
      } else {
        socket.to(roomId).emit("ice-candidate", { candidate, fromUserId });
      }
    });

    socket.on("chat-message", ({ roomId, message }) => {
      if (isOrgChatRoomId(roomId)) {
        if (!canAccessOrgChatRoom(socket, roomId)) return;
        const normalizedRoomId = resolveSocketRoomId(roomId);
        io.to(normalizedRoomId).emit("chat-message", message);
        return;
      }

      const normalizedRoomId = normalizeRoomId(roomId);
      const history = roomChatHistory.get(normalizedRoomId) || [];
      history.push(message);
      if (history.length > MAX_MEETING_CHAT_HISTORY) {
        history.splice(0, history.length - MAX_MEETING_CHAT_HISTORY);
      }
      roomChatHistory.set(normalizedRoomId, history);
      io.to(normalizedRoomId).emit("chat-message", message);
    });

    socket.on("send-reaction", ({ roomId, userId, emoji }: { roomId: string, userId: string, emoji: string }) => {
      const normalizedRoomId = normalizeRoomId(roomId);
      socket.to(normalizedRoomId).emit("reaction-received", { userId, emoji });
    });

    socket.on("caption-text", ({ roomId, userId, userName, text, isFinal }: { roomId: string, userId: string, userName: string, text: string, isFinal: boolean }) => {
      const normalizedRoomId = normalizeRoomId(roomId);
      socket.to(normalizedRoomId).emit("caption-received", { userId, userName, text, isFinal });
    });

    socket.on("media-state-changed", ({ roomId, userId, isVideoOn, isAudioOn, isScreenSharing, isHandRaised, isSpeaking }) => {
      const normalizedRoomId = normalizeRoomId(roomId);
      const throttleKey = `${normalizedRoomId}:${userId}`;
      const now = Date.now();
      const last = mediaStateLastEmit.get(throttleKey) ?? 0;
      const prev = mediaStateLastPayload.get(throttleKey);
      const payload = { isVideoOn, isAudioOn, isScreenSharing, isHandRaised, isSpeaking };

      const onlySpeakingChanged =
        !!prev &&
        prev.isVideoOn === isVideoOn &&
        prev.isAudioOn === isAudioOn &&
        prev.isScreenSharing === isScreenSharing &&
        prev.isHandRaised === isHandRaised &&
        prev.isSpeaking !== isSpeaking;

      // Max ~8 events/sec; drop rapid isSpeaking-only flips within the window
      if (now - last < 125) {
        if (onlySpeakingChanged) return;
      }

      mediaStateLastEmit.set(throttleKey, now);
      mediaStateLastPayload.set(throttleKey, payload);

      const userData = socketToUser.get(socket.id);
      if (userData) {
        userData.isVideoOn = isVideoOn;
        userData.isAudioOn = isAudioOn;
        userData.isScreenSharing = isScreenSharing;
        userData.isHandRaised = isHandRaised;
        userData.isSpeaking = isSpeaking;
      }
      socket.to(normalizedRoomId).emit("media-state-changed", { userId, isVideoOn, isAudioOn, isScreenSharing, isHandRaised, isSpeaking });
    });

    socket.on("mute-participant", ({ roomId, targetUserId, type = "audio" }: { roomId: string; targetUserId: string; type?: "audio" | "video" }) => {
      const normalizedRoomId = normalizeRoomId(roomId);
      const initiator = socketToUser.get(socket.id);
      const hostId = roomHostUserId.get(normalizedRoomId);
      if (!initiator || initiator.userId !== hostId) {
        console.log(`🔇 mute-participant denied — ${initiator?.userId} is not host (${hostId})`);
        return;
      }

      console.log(`🔇 Host ${initiator.userId} ${type} control for ${targetUserId} in room ${normalizedRoomId}`);

      const eventName = type === "video" ? "remote-disable-video" : "remote-mute";
      let sent = 0;
      socketToUser.forEach((data, sid) => {
        if (data.roomId === normalizedRoomId && data.userId === targetUserId) {
          io.to(sid).emit(eventName, {
            byUserId: initiator.userId,
            byUserName: initiator.userName,
          });
          sent++;
        }
      });

      if (sent > 0) {
        console.log(`🔇 ${eventName} sent to ${sent} socket(s) for ${targetUserId}`);
      } else {
        console.log(`⚠️ Target user ${targetUserId} not found in room ${normalizedRoomId}`);
      }
    });

    // --- Agora Identity Relays ---
    socket.on("agora:identity", (data) => {
      socket.to(data.roomName).emit("agora:identity", data);
    });

    socket.on("agora:request-identity", (data) => {
      socket.to(data.roomName).emit("agora:request-identity", data);
    });

    socket.on("agora:screen-share", (data) => {
      socket.to(data.roomName).emit("agora:screen-share", data);
    });

    socket.on("agora:request-screen-share", (data) => {
      socket.to(data.roomName).emit("agora:request-screen-share", data);
    });

    // --- Chat Real-Time Events ---

    socket.on("typing:start", ({ roomId, userId, userName }: { roomId: string; userId: string; userName: string }) => {
      if (isOrgChatRoomId(roomId) && !canAccessOrgChatRoom(socket, roomId)) return;
      const normalizedRoomId = resolveSocketRoomId(roomId);
      socket.to(normalizedRoomId).emit("typing:start", { userId, userName });
    });

    socket.on("typing:stop", ({ roomId, userId }: { roomId: string; userId: string }) => {
      if (isOrgChatRoomId(roomId) && !canAccessOrgChatRoom(socket, roomId)) return;
      const normalizedRoomId = resolveSocketRoomId(roomId);
      socket.to(normalizedRoomId).emit("typing:stop", { userId });
    });

    socket.on("message:edit", ({ roomId, message }: { roomId: string; message: any }) => {
      if (isOrgChatRoomId(roomId) && !canAccessOrgChatRoom(socket, roomId)) return;
      const normalizedRoomId = resolveSocketRoomId(roomId);
      io.to(normalizedRoomId).emit("message:edit", { message });
    });

    socket.on("message:reaction", ({ roomId, message }: { roomId: string; message: any }) => {
      if (isOrgChatRoomId(roomId) && !canAccessOrgChatRoom(socket, roomId)) return;
      const normalizedRoomId = resolveSocketRoomId(roomId);
      io.to(normalizedRoomId).emit("message:reaction", { message });
    });

    socket.on("channel:created", ({ orgRoom, channel }: { orgRoom: string; channel: any }) => {
      socket.to(orgRoom).emit("channel:created", { channel });
    });

    socket.on("channel:deleted", ({ orgRoom, channelId }: { orgRoom: string; channelId: string }) => {
      if (!orgRoom?.startsWith("org-") || !channelId) return;
      const socketOrg = (socket.data as { organizationId?: string }).organizationId;
      const expectedOrg = orgRoom.slice(4);
      if (socketOrg && socketOrg !== expectedOrg) return;
      socket.to(orgRoom).emit("channel:deleted", { channelId });
    });

    // Client-authoritative task/sprint broadcasts removed (AGILE-P1-001).
    // Server emits via taskBroadcast after mutations; clients listen on org room from user:init.
    socket.on("remote-control:message", ({ roomId, targetUserId, message }) => {
      const normalizedRoomId = normalizeRoomId(roomId);
      console.log(`🖱️ Remote control message from ${socket.id} to ${targetUserId} in room ${normalizedRoomId}: ${message.type}`);
      let delivered = false;
      socketToUser.forEach((data, sid) => {
        if (data.roomId === normalizedRoomId && data.userId === targetUserId) {
          io.to(sid).emit("remote-control:message", {
            ...message,
            from: socketToUser.get(socket.id)?.userId,
            fromName: socketToUser.get(socket.id)?.userName,
          });
          delivered = true;
        }
      });

      if (delivered) {
        return;
      } else {
        // If target not found by mapping, broadcast to room (fallback)
        socket.to(normalizedRoomId).emit("remote-control:message", {
          ...message,
          from: socketToUser.get(socket.id)?.userId,
          fromName: socketToUser.get(socket.id)?.userName,
        });
      }
    });

    socket.on("disconnect", (reason) => {
      // Handle presence cleanup
      const { userId, organizationId, isFullDisconnect } = presenceService.handleDisconnect(socket.id);
      if (isFullDisconnect && userId && organizationId) {
        io.to(`org-${organizationId}`).emit("user:status-changed", { userId, status: "offline" });
      }

      leaveChatSocket(socket, "disconnect");

      const userData = socketToUser.get(socket.id);
      if (userData) {
        const { userId, roomId, userName } = userData;
        const { userFullyLeft, roomNowEmpty } = removeSocketFromMeetingRoom(
          roomId,
          userId,
          socket.id
        );
        socketToUser.delete(socket.id);
        if (userFullyLeft) {
          mediasoupService.cleanupUser(roomId, userId);
          transferRoomHost(roomId, userId);
          socket.to(roomId).emit("user-left", { userId });
        }
        if (roomNowEmpty) {
          finalizeRoomSession(roomId);
          mediasoupService.cleanupRoom(roomId);
        }
        if (userFullyLeft) {
          const startedAt = roomMeetingStartedAt.get(roomId);
          meetLogger.info("meet.leave", {
            socketId: socket.id,
            roomId,
            userId,
            reason: "disconnect",
            sessionDurationSec:
              startedAt != null ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : null,
          });
        }
      } else {
        console.log(
          "🔌 disconnect without mapping",
          JSON.stringify({
            socketId: socket.id,
            reason,
          })
        );
      }
    });
  });

  async function shutdownSignaling() {
    signalingState.setShuttingDown(true);
    meetLogger.info("meet.signaling.shutdown", {
      activeRooms: getSessionStats().activeRooms,
      activeParticipants: getSessionStats().activeParticipants,
    });
    io.emit("server-shutdown", {
      message: "Server is restarting. You may need to rejoin your meeting shortly.",
    });
    await new Promise((resolve) => setTimeout(resolve, 500));
    io.disconnectSockets(true);
    await new Promise<void>((resolve) => io.close(() => resolve()));
  }

  signalingState.register({
    getSessionStats,
    shutdown: shutdownSignaling,
  });

  setSocketServer(io);
  return {
    io,
    close: () => {
      io.close();
    },
    shutdown: shutdownSignaling,
    getSessionStats,
  };
}
