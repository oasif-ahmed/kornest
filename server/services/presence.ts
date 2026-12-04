import { Server } from "socket.io";
import { User } from "../models";

interface UserInfo {
  userId: string;
  userName: string;
  organizationId: string;
}

export class PresenceService {
  private static instance: PresenceService;
  // socketId -> UserInfo
  private sockets = new Map<string, UserInfo>();
  // userId -> Set of socketIds (to handle multiple tabs)
  private userSockets = new Map<string, Set<string>>();
  // organizationId -> Set of online userIds
  private onlineUsersByOrg = new Map<string, Set<string>>();
  // userId -> last time they went fully offline
  private lastSeenAtByUser = new Map<string, Date>();

  private constructor() {}

  public static getInstance(): PresenceService {
    if (!PresenceService.instance) {
      PresenceService.instance = new PresenceService();
    }
    return PresenceService.instance;
  }

  public handleUserInit(socketId: string, info: UserInfo, _io: Server): { isNewTransition: boolean } {
    const existing = this.sockets.get(socketId);
    if (
      existing &&
      existing.userId === info.userId &&
      existing.organizationId === info.organizationId
    ) {
      return { isNewTransition: false };
    }

    if (existing) {
      this.handleDisconnect(socketId);
    }

    const { userId, organizationId } = info;
    console.log(`Presence: User init - ${info.userName} (${userId}) on socket ${socketId}`);
    
    // 2. Map socket to user
    this.sockets.set(socketId, info);

    // 3. Map user to socket
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(socketId);

    // 4. Update org presence
    if (!this.onlineUsersByOrg.has(organizationId)) {
      this.onlineUsersByOrg.set(organizationId, new Set());
    }
    
    const orgSet = this.onlineUsersByOrg.get(organizationId)!;
    const isNewTransition = !orgSet.has(userId);
    
    if (isNewTransition) {
      orgSet.add(userId);
    }

    return { isNewTransition };
  }

  public handleDisconnect(socketId: string): { userId?: string, organizationId?: string, isFullDisconnect?: boolean } {
    const info = this.sockets.get(socketId);
    if (!info) return {};

    const { userId, organizationId } = info;
    
    // 1. Remove socket mapping
    this.sockets.delete(socketId);

    // 2. Remove socket from user sockets
    const userSet = this.userSockets.get(userId);
    if (userSet) {
      userSet.delete(socketId);
      if (userSet.size === 0) {
        this.userSockets.delete(userId);
        
        // 3. Remove from org presence if no more sockets
        const orgSet = this.onlineUsersByOrg.get(organizationId);
        if (orgSet) {
          orgSet.delete(userId);
          console.log(`Presence: User full disconnect - ${userId} from org ${organizationId}`);
          if (orgSet.size === 0) {
            this.onlineUsersByOrg.delete(organizationId);
          }
        }
        this.recordLastSeen(userId);
        return { userId, organizationId, isFullDisconnect: true };
      }
    }

    return { userId, organizationId, isFullDisconnect: false };
  }

  public getOnlineUsersInOrg(organizationId: string): string[] {
    const orgSet = this.onlineUsersByOrg.get(organizationId);
    return orgSet ? Array.from(orgSet) : [];
  }

  public isUserOnline(userId: string): boolean {
    const isOnline = this.userSockets.has(userId) && this.userSockets.get(userId)!.size > 0;
    return isOnline;
  }

  public getSocketIdsForUser(userId: string): string[] {
    const socketIds = this.userSockets.get(userId);
    return socketIds ? Array.from(socketIds) : [];
  }

  public getLastSeenAt(userId: string): Date | undefined {
    return this.lastSeenAtByUser.get(userId);
  }

  public recordLastSeen(userId: string, at: Date = new Date()) {
    this.lastSeenAtByUser.set(userId, at);
    void (User as any)
      .updateOne({ _id: userId }, { lastSeenAt: at })
      .catch((err: unknown) => {
        console.error("[Presence] Failed to persist lastSeenAt:", err);
      });
  }
}

export const presenceService = PresenceService.getInstance();
