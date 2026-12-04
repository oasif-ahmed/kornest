/** Hostnames that serve the platform-admin SPA (Kornest Console). */
export function getConsoleHosts(): string[] {
  const fromEnv = process.env.CONSOLE_HOSTS?.trim();
  const defaults = ["console.kornest.com"];
  const hosts = (fromEnv ? fromEnv.split(",") : defaults)
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return hosts.length > 0 ? hosts : defaults;
}

export function isConsoleHost(hostname: string | undefined): boolean {
  if (!hostname) return false;
  const host = hostname.toLowerCase().split(":")[0];
  return getConsoleHosts().some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`)
  );
}
