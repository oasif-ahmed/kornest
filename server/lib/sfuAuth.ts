import type { Socket } from "socket.io";
import { normalizeMeetRoomId } from "../../shared/meet";
import { mediasoupService } from "../services/mediasoup";

export type MeetingSocketUser = {
  userId: string;
  roomId: string;
  userName: string;
  isVideoOn?: boolean;
  isAudioOn?: boolean;
  isScreenSharing?: boolean;
  isHandRaised?: boolean;
  isSpeaking?: boolean;
};

export function requireMeetingMember(
  socket: Socket,
  socketToUser: Map<string, MeetingSocketUser>,
  roomId: string
): { userData: MeetingSocketUser; normalizedRoomId: string } {
  const normalizedRoomId = normalizeMeetRoomId(roomId);
  const userData = socketToUser.get(socket.id);
  if (!userData || userData.roomId !== normalizedRoomId) {
    throw new Error("Not a member of this room");
  }
  return { userData, normalizedRoomId };
}

export function requireTransportOwner(
  socket: Socket,
  socketToUser: Map<string, MeetingSocketUser>,
  transportId: string
) {
  const userData = socketToUser.get(socket.id);
  if (!userData) throw new Error("Not authenticated for this meeting");

  const transport = mediasoupService.getTransport(transportId);
  if (!transport) throw new Error("Transport not found");

  const ownerId = (transport as { appData?: { userId?: string } }).appData?.userId;
  if (ownerId !== userData.userId) {
    throw new Error("Transport not owned by this user");
  }
  return { userData, transport };
}

export function requireConsumerOwner(
  socket: Socket,
  socketToUser: Map<string, MeetingSocketUser>,
  consumerId: string
) {
  const userData = socketToUser.get(socket.id);
  if (!userData) throw new Error("Not authenticated for this meeting");

  const consumer = mediasoupService.getConsumer(consumerId);
  if (!consumer) throw new Error("Consumer not found");

  const ownerId = (consumer as { appData?: { userId?: string } }).appData?.userId;
  if (ownerId !== userData.userId) {
    throw new Error("Consumer not owned by this user");
  }
  return { userData, consumer };
}
