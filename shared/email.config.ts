/** Base URL for links in emails (invite, verify, reset). Set FRONTEND_URL in production. */
import { getAppBaseUrlWithSlash } from "./appUrl";
import { BRAND_EMAIL, BRAND_NAME } from "./brand";

/** Override with SMTP_HOST. Dev default: Mailcow host; prod default: localhost. */
function defaultSmtpHost(): string {
  if (process.env.SMTP_HOST) return process.env.SMTP_HOST;
  return process.env.NODE_ENV === "production"
    ? "localhost"
    : "mail.jetixia.com";
}

export const emailConfig = {
  // Frontend URL for absolute links (dev → localhost, prod → APP_URL / FRONTEND_URL)
  get frontendUrl(): string {
    return getAppBaseUrlWithSlash();
  },

  // SMTP Configuration
  get smtp() {
    return {
      host: defaultSmtpHost(),
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: process.env.SMTP_SECURE === "true",
      user: process.env.SMTP_USER || BRAND_EMAIL.noreply,
      pass: process.env.SMTP_PASS || "",
      fromEmail: process.env.SMTP_FROM_EMAIL || BRAND_EMAIL.noreply,
      fromName: process.env.SMTP_FROM_NAME || BRAND_NAME,
    };
  },

  // Timeout configurations
  timeouts: {
    connectionTimeout: 10000, // 10 seconds
    greetingTimeout: 10000, // 10 seconds
    socketTimeout: 30000, // 30 seconds
    commandTimeout: 30000, // 30 seconds
  },

  // TLS configuration
  tls: {
    rejectUnauthorized: false,
  },

  family: 4, // Force IPv4
};
