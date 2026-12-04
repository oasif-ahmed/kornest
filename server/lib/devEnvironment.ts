import { isProductionEnv } from "../../shared/runtimeEnv";

/** Gate dev-only APIs (e.g. onboarding reset). Never enabled in production unless explicitly flagged. */
export function isDevOnboardingResetAllowed(): boolean {
  if (process.env.ALLOW_ONBOARDING_RESET === "true") return true;
  return !isProductionEnv();
}
