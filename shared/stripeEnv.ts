import {
  getRuntimeEnvSuffix,
  isProductionEnv,
  pickRuntimeEnv,
} from "./runtimeEnv";

const REQUIRED_PRICE_KEYS = [
  "STRIPE_PRICE_TEAM_MONTHLY",
  "STRIPE_PRICE_TEAM_ANNUAL",
  "STRIPE_PRICE_BUSINESS_MONTHLY",
  "STRIPE_PRICE_BUSINESS_ANNUAL",
] as const;

export function getStripeSecretKey(): string | undefined {
  return pickRuntimeEnv("STRIPE_SECRET_KEY");
}

export function getStripeWebhookSecret(): string | undefined {
  return pickRuntimeEnv("STRIPE_WEBHOOK_SECRET");
}

export function getStripePublishableKey(): string | undefined {
  return pickRuntimeEnv("VITE_STRIPE_PUBLISHABLE_KEY");
}

export function getStripePriceEnvValue(envKey: string): string | undefined {
  return pickRuntimeEnv(envKey);
}

export function isStripeConfigured(): boolean {
  if (!getStripeSecretKey() || !getStripeWebhookSecret()) return false;
  return REQUIRED_PRICE_KEYS.every((key) => Boolean(getStripePriceEnvValue(key)));
}

/** Human-readable label for logs (test vs live Stripe mode). */
export function getStripeRuntimeMode(): "test" | "live" {
  return isProductionEnv() ? "live" : "test";
}

export function logStripeRuntimeMode(): void {
  if (!isStripeConfigured()) return;
  console.log(
    `[stripe] ${getStripeRuntimeMode()} mode (${getRuntimeEnvSuffix()} keys)`
  );
}
