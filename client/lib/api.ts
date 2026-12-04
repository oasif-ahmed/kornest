/** Resolve Mongo user id from stored user object and/or auth token. */
export function resolveUserId(
  user?: { id?: string; _id?: string } | null,
  token?: string | null
): string | null {
  if (user?.id && typeof user.id === "string") return user.id;
  if (user?._id) {
    const raw = user._id as string | { toString?: () => string };
    return typeof raw === "string" ? raw : raw.toString?.() ?? null;
  }
  if (token) return userIdFromToken(token);
  return null;
}

function base64urlDecode(str: string): string {
  const padded = str + "=".repeat((4 - (str.length % 4)) % 4);
  return atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
}

function userIdFromToken(token: string): string | null {
  if (token.startsWith("v1.")) {
    try {
      const payloadB64 = token.split(".")[1];
      if (!payloadB64) return null;
      const payload = JSON.parse(base64urlDecode(payloadB64));
      if (payload.sub && /^[0-9a-fA-F]{24}$/.test(payload.sub)) return payload.sub;
    } catch {
      // ignore
    }
    return null;
  }
  try {
    const decoded = atob(token);
    const [userId] = decoded.split(":");
    if (/^[0-9a-fA-F]{24}$/.test(userId)) return userId;
  } catch {
    // ignore legacy parse errors
  }
  return null;
}

/**
 * Auth headers for API requests that require the current user (e.g. /api/auth/*).
 * Sends Bearer token + x-user-id when available.
 */
export function getAuthHeaders(init?: HeadersInit): HeadersInit {
  const userStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  let parsedUser: { id?: string; _id?: string } | null = null;
  if (userStr) {
    try {
      parsedUser = JSON.parse(userStr);
    } catch {
      // ignore
    }
  }
  const userId = resolveUserId(parsedUser, token);
  const headers = new Headers(init);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (userId) headers.set("x-user-id", userId);
  return headers;
}

/**
 * Fetch with auth headers for /api/auth/* and other protected routes.
 */
export async function authFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const headers = getAuthHeaders(options.headers);
  return fetch(url, { ...options, headers });
}

export function getStoredAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}
