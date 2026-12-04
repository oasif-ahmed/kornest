import crypto from "crypto";

const TOKEN_VERSION = "v1";
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function getSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    console.warn("[authToken] AUTH_SECRET not set — using insecure dev fallback");
  }
  return "kornest-dev-auth-secret-change-me";
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payloadB64).digest("base64url");
}

/** HMAC-signed session token returned on login/signup. */
export function signAuthToken(userId: string): string {
  const payload = JSON.stringify({
    sub: userId,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  });
  const payloadB64 = Buffer.from(payload, "utf8").toString("base64url");
  return `${TOKEN_VERSION}.${payloadB64}.${signPayload(payloadB64)}`;
}

/** Verify signed token or legacy base64 `userId:timestamp` tokens. */
export function verifyAuthToken(token: string): string | null {
  if (!token?.trim()) return null;

  if (token.startsWith(`${TOKEN_VERSION}.`)) {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payloadB64 = parts[1];
    const sig = parts[2];
    const expected = signPayload(payloadB64);
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    try {
      const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
      if (typeof payload.exp === "number" && payload.exp < Date.now()) return null;
      if (!payload.sub || !/^[0-9a-fA-F]{24}$/.test(payload.sub)) return null;
      return payload.sub;
    } catch {
      return null;
    }
  }

  try {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    const [userId] = decoded.split(":");
    if (userId && /^[0-9a-fA-F]{24}$/.test(userId)) return userId;
  } catch {
    // ignore legacy parse errors
  }
  return null;
}

export function extractBearerToken(req: {
  headers: Record<string, string | string[] | undefined>;
}): string | null {
  const raw = req.headers.authorization ?? req.headers.Authorization;
  const auth = Array.isArray(raw) ? raw[0] : raw;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}
