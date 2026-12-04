/**
 * Customer-facing brand constants — single source of truth for UI, emails, and page titles.
 *
 * Internal only (not customer-facing): npm package `kornest`, repo folder `tasks-sys-V2`.
 */

/** Display name shown in product UI, emails, auth apps, and marketing pages. */
export const BRAND_NAME = "Kornest";

/** Default browser tab suffix and meta description lead-in. */
export const BRAND_TAGLINE = "Your team's workspace, unified";

/** Product module label for video meetings (emails, UI). */
export const BRAND_MEET_NAME = "Kornest Meet";

/** Internal operator dashboard (platform admin SPA). */
export const BRAND_CONSOLE_NAME = "Kornest Console";

export const BRAND_DOMAINS = {
  marketing: "kornest.com",
  app: "app.kornest.com",
  console: "console.kornest.com",
  /** @deprecated Use `console` — kept for DNS migrations */
  admin: "console.kornest.com",
  /** Staging / internal deploy host — not shown in customer copy. */
  staging: "kornest.jetixia.com",
} as const;

export const BRAND_EMAIL = {
  noreply: "noreply@kornest.com",
  support: "support@kornest.com",
  sales: "sales@kornest.com",
} as const;

/** Build a document title: `"Settings — Kornest"`. */
export function brandPageTitle(page: string): string {
  return `${page} — ${BRAND_NAME}`;
}

/** Standard copyright line for footers and transactional emails. */
export function brandCopyright(year = new Date().getFullYear()): string {
  return `© ${year} ${BRAND_NAME}. All rights reserved.`;
}
