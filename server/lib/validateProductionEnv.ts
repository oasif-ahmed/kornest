/**
 * Fail fast on production boot when Meet / core secrets are missing.
 * Env values belong in server .env (not in git) — see .env.example.
 */
import { validateObjectStorageEnv } from "./validateObjectStorageEnv";

export function validateProductionEnv(): void {
  if (process.env.NODE_ENV !== "production") return;

  const missing: string[] = [];

  if (!process.env.AUTH_SECRET?.trim() && !process.env.JWT_SECRET?.trim()) {
    missing.push("AUTH_SECRET or JWT_SECRET");
  }
  if (!process.env.MONGODB_URI?.trim() && !process.env.DATABASE_URL?.trim()) {
    missing.push("MONGODB_URI or DATABASE_URL");
  }

  validateObjectStorageEnv();

  if (process.env.SKIP_MEDIASOUP === "true") {
    if (missing.length > 0) {
      throw new Error(
        `[production] Missing required environment variables: ${missing.join(", ")}. ` +
          "Copy .env.example to .env on the server and set values there (git pull must not overwrite .env)."
      );
    }
    return;
  }

  if (!process.env.MEDIASOUP_ANNOUNCED_IP?.trim()) {
    missing.push("MEDIASOUP_ANNOUNCED_IP");
  }

  if (missing.length > 0) {
    throw new Error(
      `[production] Missing required environment variables: ${missing.join(", ")}. ` +
        "Copy .env.example to .env on the server and set values there (git pull must not overwrite .env)."
    );
  }
}
