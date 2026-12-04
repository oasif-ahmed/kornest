export type MeetSessionStats = {
  activeRooms: number;
  activeParticipants: number;
};

type SignalingHandlers = {
  getSessionStats: () => MeetSessionStats;
  shutdown: () => Promise<void>;
};

let handlers: SignalingHandlers | null = null;
let shuttingDown = false;

export const signalingState = {
  register(next: SignalingHandlers) {
    handlers = next;
  },

  getSessionStats(): MeetSessionStats {
    return handlers?.getSessionStats() ?? { activeRooms: 0, activeParticipants: 0 };
  },

  async shutdown() {
    await handlers?.shutdown();
  },

  isShuttingDown() {
    return shuttingDown;
  },

  setShuttingDown(value: boolean) {
    shuttingDown = value;
  },
};
