import { Server } from "socket.io";
import { isOrgChatRoomId, normalizeOrgChatRoomId } from "../../shared/chat";
import { normalizeMeetRoomId } from "../../shared/meet";
import { presenceService } from "./presence";
const IO_GLOBAL_KEY = "__kornest_socket_io__";

let ioInstance: Server | null = null;

function getIo(): Server | null {
  if (ioInstance) return ioInstance;
  const globalIo = (globalThis as Record<string, Server | undefined>)[IO_GLOBAL_KEY];
  if (globalIo) {
    ioInstance = globalIo;
    return globalIo;
  }
  return null;
}

export function setSocketServer(io: Server) {
  ioInstance = io;
  (globalThis as Record<string, Server>)[IO_GLOBAL_KEY] = io;
}

function normalizeSocketRoomId(roomId: string): string {
  return isOrgChatRoomId(roomId)
    ? normalizeOrgChatRoomId(roomId)
    : normalizeMeetRoomId(roomId);
}

/** Emit to all sockets joined to a room (team chat or meeting). */
export function emitToRoom(roomId: string, event: string, data: unknown) {
  const io = getIo();
  if (!io) {
    console.error("[socketEmitter] Socket.IO not initialized — skipped room emit:", event);
    return;
  }
  io.to(normalizeSocketRoomId(roomId)).emit(event, data);
}

/** Presence/org-wide room — must match `org-${organizationId}` from user:init (case-sensitive). */
export function emitToOrgRoom(organizationId: string, event: string, data: unknown) {
  const io = getIo();
  if (!io) {
    console.error("[socketEmitter] Socket.IO not initialized — skipped org emit:", event);
    return;
  }
  io.to(`org-${organizationId.trim()}`).emit(event, data);
}

export function emitToUser(userId: string, event: string, data: unknown) {
  const io = getIo();
  if (!io) return;
  const socketIds = presenceService.getSocketIdsForUser(userId);
  for (const socketId of socketIds) {
    io.to(socketId).emit(event, data);
  }
}
export function notifyUserOrgRemoved(userId: string) {
  emitToUser(userId, "user:org-removed", {
    message: "You have been removed from the organization.",
  });
}
