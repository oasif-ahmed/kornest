import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "@/hooks/useAuth";
import { getStoredAuthToken } from "@/lib/api";

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  isReconnecting: boolean;
  emit: (event: string, data: any) => void;
  on: (event: string, callback: (data: any) => void) => void;
  off: (event: string, callback: (data: any) => void) => void;
}

const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const { user, isAuthenticated, token } = useAuth();

  useEffect(() => {
    const authToken = getStoredAuthToken();
    const socketInstance = io(window.location.origin, {
      auth: { token: authToken || undefined },
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketInstance.io.on("reconnect_attempt", () => {
      setIsReconnecting(true);
    });
    socketInstance.io.on("reconnect", () => {
      setIsReconnecting(false);
      setIsConnected(true);
    });
    socketInstance.io.on("reconnect_failed", () => {
      setIsReconnecting(false);
    });

    socketRef.current = socketInstance;
    setSocket(socketInstance);

    socketInstance.on("connect", () => {
      setIsConnected(true);
      setIsReconnecting(false);
      console.log("🔌 Connected to signaling server");
    });

    socketInstance.on("disconnect", () => {
      setIsConnected(false);
      console.log("🔌 Disconnected from signaling server");
    });

    return () => {
      socketInstance.disconnect();
      socketRef.current = null;
      setSocket(null);
      setIsConnected(false);
    };
  }, []);

  // Refresh socket auth when login token changes (re-handshake so join-room auth matches)
  useEffect(() => {
    const s = socketRef.current;
    if (!s) return;
    const nextToken = token || getStoredAuthToken() || undefined;
    const prevToken = (s.auth as { token?: string })?.token;
    if (prevToken === nextToken) return;
    s.auth = { token: nextToken };
    if (s.connected) {
      s.disconnect();
      s.connect();
    } else if (nextToken) {
      s.connect();
    }
  }, [token]);

  const prevAuthRef = useRef(false);

  const emitPresenceInit = useCallback(() => {
    const s = socketRef.current;
    if (!s?.connected || !isAuthenticated || !user?.id || !user.organizationId) return;

    s.emit("user:init", {
      userId: user.id,
      userName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email || "User",
      organizationId: user.organizationId,
    });
    console.log("👤 Emitted user:init for presence", user.id);
  }, [isAuthenticated, user?.id, user?.organizationId, user?.firstName, user?.lastName, user?.email]);

  // Re-register presence on every socket connect/reconnect (transport drops clear server state).
  useEffect(() => {
    const s = socketRef.current;
    if (!s) return;

    const handleConnect = () => {
      emitPresenceInit();
    };

    s.on("connect", handleConnect);
    if (s.connected) emitPresenceInit();

    return () => {
      s.off("connect", handleConnect);
    };
  }, [emitPresenceInit]);

  useEffect(() => {
    if (!isAuthenticated && prevAuthRef.current && socketRef.current) {
      socketRef.current.emit("user:logout");
      console.log("👤 Emitted user:logout for presence");
      prevAuthRef.current = false;
    } else if (isAuthenticated && user?.id) {
      prevAuthRef.current = true;
    }
  }, [isAuthenticated, user?.id]);

  const emit = (event: string, data: any) => {
    socketRef.current?.emit(event, data);
  };

  const on = (event: string, callback: (data: any) => void) => {
    socketRef.current?.on(event, callback);
  };

  const off = (event: string, callback: (data: any) => void) => {
    socketRef.current?.off(event, callback);
  };

  return (
    <SocketContext.Provider value={{ socket, isConnected, isReconnecting, emit, on, off }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error("useSocket must be used within a SocketProvider");
  }
  return context;
}
