import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { resolveUserId, authFetch } from "@/lib/api";

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  organizationId?: string;
  organizationName?: string;
  role: string;
  avatarUrl?: string;
  emailVerified?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (user: User, token: string) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearAuth = useCallback(() => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
    setToken(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem("token");
    if (!storedToken) return;

    try {
      const res = await authFetch("/api/auth/me");
      if (!res.ok) {
        if (res.status === 401) clearAuth();
        return;
      }
      const me = (await res.json()) as User;
      const id = resolveUserId(me, storedToken);
      if (!id) {
        clearAuth();
        return;
      }
      const freshUser = { ...me, id };
      localStorage.setItem("user", JSON.stringify(freshUser));
      setUser(freshUser);
      setToken(storedToken);
    } catch (error) {
      console.error("Failed to refresh user session:", error);
    }
  }, [clearAuth]);

  useEffect(() => {
    async function bootstrap() {
      const storedUser = localStorage.getItem("user");
      const storedToken = localStorage.getItem("token");

      if (!storedUser || !storedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const parsed = JSON.parse(storedUser) as User & { _id?: string };
        const id = resolveUserId(parsed, storedToken);
        if (!id) {
          clearAuth();
          setIsLoading(false);
          return;
        }
        setUser({ ...parsed, id });
        setToken(storedToken);
        await refreshUser();
      } catch (error) {
        console.error("Failed to parse stored user:", error);
        clearAuth();
      }
      setIsLoading(false);
    }

    bootstrap();
  }, [clearAuth, refreshUser]);

  const login = (newUser: User, newToken: string) => {
    const id = resolveUserId(newUser, newToken);
    if (!id || !newToken) {
      console.error("Login aborted: missing user id or token");
      return;
    }
    const userWithId = { ...newUser, id };
    localStorage.setItem("user", JSON.stringify(userWithId));
    localStorage.setItem("token", newToken);
    setUser(userWithId);
    setToken(newToken);
  };

  const logout = () => {
    clearAuth();
  };

  const isAuthenticated = !!user && !!token;

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
