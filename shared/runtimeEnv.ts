/** True when NODE_ENV is production (deploy). Local `pnpm dev` is never production. */
export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

export type RuntimeEnvSuffix = "TEST" | "LIVE";

/** TEST in development, LIVE in production. */
export function getRuntimeEnvSuffix(): RuntimeEnvSuffix {
  return isProductionEnv() ? "LIVE" : "TEST";
}

/**
 * Pick env var for current runtime:
 * 1. `{NAME}_TEST` or `{NAME}_LIVE` (by NODE_ENV)
 * 2. fallback to `{NAME}` (same name on hosting / single .env)
 */
export function pickRuntimeEnv(name: string): string | undefined {
  const scoped = process.env[`${name}_${getRuntimeEnvSuffix()}`];
  if (scoped) return scoped;
  return process.env[name];
}

export function requireRuntimeEnv(name: string): string {
  const suffix = getRuntimeEnvSuffix();
  const value = pickRuntimeEnv(name);
  if (!value) {
    throw new Error(`${name}_${suffix} (or ${name}) is not configured`);
  }
  return value;
}
