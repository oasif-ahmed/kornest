/**
 * Production analytics (kornest.com only).
 * Dev/staging on kornest.jetixia.com must never load these scripts.
 */

const DEFAULT_PROD_HOSTS = ["kornest.com", "www.kornest.com"];

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ClarityFn;
  }
}

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] };

function isProdAnalyticsHost(): boolean {
  if (typeof window === "undefined") return false;

  const appEnv = (import.meta.env.VITE_APP_ENV || "").toLowerCase();
  if (appEnv === "development" || appEnv === "staging" || appEnv === "dev") {
    return false;
  }
  if (appEnv === "production" || appEnv === "prod") {
    return true;
  }

  const host = window.location.hostname.toLowerCase();
  const extra = (import.meta.env.VITE_ANALYTICS_HOSTS || import.meta.env.VITE_GA_HOSTS || "")
    .split(",")
    .map((h: string) => h.trim().toLowerCase())
    .filter(Boolean);
  return [...DEFAULT_PROD_HOSTS, ...extra].includes(host);
}

function loadGoogleAnalytics(): void {
  const measurementId = (
    import.meta.env.VITE_GA_MEASUREMENT_ID || "G-HXB38BJQ80"
  ).trim();

  if (!measurementId || document.getElementById("ga-gtag")) {
    return;
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", measurementId);

  const script = document.createElement("script");
  script.id = "ga-gtag";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

function loadMicrosoftClarity(): void {
  const projectId = (
    import.meta.env.VITE_CLARITY_PROJECT_ID || "xldcyvcf9g"
  ).trim();

  if (!projectId || document.getElementById("ms-clarity")) {
    return;
  }

  const clarity: ClarityFn =
    window.clarity ||
    function (...args: unknown[]) {
      (clarity.q = clarity.q || []).push(args);
    };
  window.clarity = clarity;

  const script = document.createElement("script");
  script.id = "ms-clarity";
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
  const first = document.getElementsByTagName("script")[0];
  first?.parentNode?.insertBefore(script, first);
}

/** Load GA + Microsoft Clarity on production hosts only. */
export function initProductionAnalytics(): void {
  if (!isProdAnalyticsHost()) {
    return;
  }
  loadGoogleAnalytics();
  loadMicrosoftClarity();
}
