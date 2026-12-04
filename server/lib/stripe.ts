import Stripe from "stripe";
import { getAppBaseUrl } from "../../shared/appUrl";
import {
  getStripeSecretKey,
  isStripeConfigured,
  logStripeRuntimeMode,
} from "../../shared/stripeEnv";

export { isStripeConfigured } from "../../shared/stripeEnv";

let stripeClient: Stripe | null = null;
let stripeClientKey: string | null = null;

export function getStripe(): Stripe {
  const key = getStripeSecretKey();
  if (!key) {
    throw new Error(
      "Stripe secret key is not configured (set STRIPE_SECRET_KEY_TEST or STRIPE_SECRET_KEY)"
    );
  }
  if (!stripeClient || stripeClientKey !== key) {
    stripeClient = new Stripe(key);
    stripeClientKey = key;
    logStripeRuntimeMode();
  }
  return stripeClient;
}

export { getAppBaseUrl };
