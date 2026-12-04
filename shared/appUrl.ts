const DEFAULT_DEV_URL = "http://localhost:8000";

/** True when NODE_ENV is production (deploy). Local `pnpm dev` is never production. */
export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Public app origin for redirects, emails, Stripe checkout, etc.
 * - Development / local: always localhost (ignores APP_URL in .env)
 * - Production: APP_URL or FRONTEND_URL from env
 */
export function getAppBaseUrl(): string {
  if (!isProductionEnv()) {
    const devUrl =
      process.env.DEV_APP_URL || process.env.LOCAL_APP_URL || DEFAULT_DEV_URL;
    return devUrl.replace(/\/$/, "");
  }

  const url = process.env.APP_URL || process.env.FRONTEND_URL;
  if (!url) {
    console.warn(
      "[appUrl] APP_URL / FRONTEND_URL not set in production — falling back to localhost"
    );
    return DEFAULT_DEV_URL;
  }

  return url.replace(/\/$/, "");
}

/** Base URL with trailing slash (for email links and path concatenation). */
export function getAppBaseUrlWithSlash(): string {
  return `${getAppBaseUrl()}/`;
}
