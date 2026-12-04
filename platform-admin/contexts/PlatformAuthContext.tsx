import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  authFetch,
  setPlatformSession,
  clearPlatformSession,
  getStoredPlatformAdmin,
} from "@/lib/api";

export interface PlatformUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "owner" | "admin" | "viewer";
  isActive?: boolean;
  lastLoginAt?: string | null;
  isPlatformAdmin: boolean;
}

interface PlatformAuthState {
  user: PlatformUser | null;
  isLoading: boolean;
  isAdmin: boolean;
  accessDenied: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const PlatformAuthContext = createContext<PlatformAuthState | null>(null);

export function PlatformAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PlatformUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkPlatformAccess = useCallback(async () => {
    try {
      const res = await authFetch("/api/platform/me");
      if (res.status === 401 || res.status === 403) {
        setAccessDenied(res.status === 403);
        setUser(null);
        if (res.status === 401) clearPlatformSession();
        return;
      }
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data: PlatformUser = await res.json();
      setUser(data);
      setAccessDenied(false);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const stored = getStoredPlatformAdmin();
    if (!stored) {
      setIsLoading(false);
      return;
    }
    checkPlatformAccess().finally(() => setIsLoading(false));
  }, [checkPlatformAccess]);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    setAccessDenied(false);

    const res = await fetch("/api/platform/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || body.message || "Login failed");
    }

    const data = await res.json();
    setPlatformSession(data.admin, data.token);

    const meRes = await authFetch("/api/platform/me");
    if (!meRes.ok) {
      clearPlatformSession();
      throw new Error("Failed to verify platform access");
    }

    const meData: PlatformUser = await meRes.json();
    setUser(meData);
    setAccessDenied(false);
  }, []);

  const logout = useCallback(() => {
    clearPlatformSession();
    setUser(null);
    setAccessDenied(false);
    setError(null);
  }, []);

  return (
    <PlatformAuthContext.Provider
      value={{
        user,
        isLoading,
        isAdmin: !!user?.isPlatformAdmin,
        accessDenied,
        error,
        login,
        logout,
        refreshUser: checkPlatformAccess,
      }}
    >
      {children}
    </PlatformAuthContext.Provider>
  );
}

export function usePlatformAuthContext(): PlatformAuthState {
  const ctx = useContext(PlatformAuthContext);
  if (!ctx) {
    throw new Error(
      "usePlatformAuthContext must be used within PlatformAuthProvider"
    );
  }
  return ctx;
}
