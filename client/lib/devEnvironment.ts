/** True in local Vite dev or when explicitly enabled for testing. */
export function isDevEnvironment(): boolean {
  if (import.meta.env.VITE_ALLOW_ONBOARDING_RESET === "true") return true;
  if (import.meta.env.DEV) return true;
  const appEnv = (import.meta.env.VITE_APP_ENV || "").toLowerCase();
  return appEnv === "development" || appEnv === "dev";
}
