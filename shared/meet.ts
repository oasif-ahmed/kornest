/** Canonical meeting room id for Socket.IO rooms and MediaSoup routers. */
export function normalizeMeetRoomId(roomId: string): string {
  return roomId.trim().toUpperCase();
}
