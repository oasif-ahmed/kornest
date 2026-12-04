const PLATFORM_ADMIN_KEY = "platformAdmin";
const PLATFORM_TOKEN_KEY = "platformToken";

export function getStoredPlatformAdmin(): {
  id?: string;
  _id?: string;
  email?: string;
} | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(PLATFORM_ADMIN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getStoredPlatformToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(PLATFORM_TOKEN_KEY);
}

export function setPlatformSession(
  admin: { id: string; email: string; firstName: string; lastName: string; role?: string },
  token: string
) {
  localStorage.setItem(PLATFORM_ADMIN_KEY, JSON.stringify(admin));
  localStorage.setItem(PLATFORM_TOKEN_KEY, token);
}

export function clearPlatformSession() {
  localStorage.removeItem(PLATFORM_ADMIN_KEY);
  localStorage.removeItem(PLATFORM_TOKEN_KEY);
}

function resolvePlatformAdminId(
  admin?: { id?: string; _id?: string } | null,
  token?: string | null
): string | null {
  if (admin?.id && typeof admin.id === "string") return admin.id;
  if (admin?._id) {
    const raw = admin._id as string | { toString?: () => string };
    return typeof raw === "string" ? raw : raw.toString?.() ?? null;
  }
  if (token) {
    try {
      const decoded = atob(token);
      if (!decoded.startsWith("padmin:")) return null;
      const adminId = decoded.split(":")[1];
      if (adminId && /^[0-9a-fA-F]{24}$/.test(adminId)) return adminId;
    } catch {
      // ignore
    }
  }
  return null;
}

export function getAuthHeaders(init?: HeadersInit, skipJsonContentType = false): Headers {
  const admin = getStoredPlatformAdmin();
  const token = getStoredPlatformToken();
  const adminId = resolvePlatformAdminId(admin, token);
  const headers = new Headers(init);
  if (adminId) headers.set("x-platform-admin-id", adminId);
  if (token) headers.set("x-platform-admin-token", token);
  if (!skipJsonContentType && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

export async function authFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = getAuthHeaders(options.headers, isFormData);
  if (isFormData) {
    headers.delete("Content-Type");
  }
  return fetch(url, { ...options, headers });
}
