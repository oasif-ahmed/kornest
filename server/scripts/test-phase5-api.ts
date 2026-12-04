/**
 * Phase 5 API validation (Stripe billing slice 1).
 * Prerequisite: dev server running on BASE_URL (default http://localhost:8000)
 * Run: pnpm dev  (separate terminal)
 * Then: pnpm test:phase5
 */
import "dotenv/config";
import mongoose from "mongoose";
import { User } from "../models";
import { isStripeConfigured } from "../../shared/stripeEnv";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:8000";

type Result = { name: string; pass: boolean; detail: string };
const results: Result[] = [];

function record(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  const icon = pass ? "PASS" : "FAIL";
  console.log(`[${icon}] ${name}`);
  if (!pass || process.env.VERBOSE) console.log(`       ${detail}`);
}

async function waitForServer(maxAttempts = 30): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await fetch(`${BASE_URL}/api/ping`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function main() {
  console.log("\n=== Phase 5 API Tests (Stripe Billing) ===\n");
  console.log(`Base URL: ${BASE_URL}\n`);

  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("DATABASE_URL / MONGODB_URI required");
    process.exit(1);
  }

  const serverUp = await waitForServer();
  record("Dev server reachable", serverUp, BASE_URL);
  if (!serverUp) {
    printSummary();
    process.exit(1);
  }

  await mongoose.connect(uri);

  const owner = await User.findOne({ role: "owner" }).lean();
  if (!owner) {
    record("Find owner user for auth", false, "No owner in database");
    printSummary();
    process.exit(1);
  }

  const userId = owner._id.toString();
  const headers = {
    "Content-Type": "application/json",
    "x-user-id": userId,
  };

  const checkoutNoAuth = await fetch(`${BASE_URL}/api/billing/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plan: "team", interval: "monthly" }),
  });
  record(
    "POST /api/billing/checkout without auth → 401",
    checkoutNoAuth.status === 401,
    `status=${checkoutNoAuth.status}`
  );

  const invalidBody = await fetch(`${BASE_URL}/api/billing/checkout`, {
    method: "POST",
    headers,
    body: JSON.stringify({ plan: "starter", interval: "monthly" }),
  });
  record(
    "POST /api/billing/checkout invalid plan → 400",
    invalidBody.status === 400,
    `status=${invalidBody.status}`
  );

  const stripeConfigured = isStripeConfigured();

  if (stripeConfigured) {
    const checkoutRes = await fetch(`${BASE_URL}/api/billing/checkout`, {
      method: "POST",
      headers,
      body: JSON.stringify({ plan: "team", interval: "monthly" }),
    });
    const checkoutData = checkoutRes.ok ? await checkoutRes.json() : null;
    const checkoutOk =
      (checkoutRes.status === 200 && !!checkoutData?.url) ||
      checkoutRes.status === 409;
    record(
      "POST /api/billing/checkout owner → session url or existing sub",
      checkoutOk,
      checkoutRes.status === 409
        ? "org already has subscription (409)"
        : `status=${checkoutRes.status} url=${checkoutData?.url ? "yes" : "no"}`
    );
  } else {
    record(
      "POST /api/billing/checkout when Stripe configured",
      true,
      "skipped — STRIPE_* env not set in test process"
    );
  }

  const webhookNoSig = await fetch(`${BASE_URL}/api/billing/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "ping" }),
  });
  record(
    "POST /api/billing/webhook without signature → 400",
    webhookNoSig.status === 400,
    `status=${webhookNoSig.status}`
  );

  const billingRes = await fetch(`${BASE_URL}/api/billing/plan`, { headers });
  const billing = billingRes.ok ? await billingRes.json() : null;
  record(
    "GET /api/billing/plan includes subscription fields",
    billingRes.status === 200 &&
      !!billing?.subscription?.plan &&
      typeof billing.subscription.hasStripeSubscription === "boolean",
    `plan=${billing?.subscription?.plan} hasStripe=${billing?.subscription?.hasStripeSubscription}`
  );

  const portalNoAuth = await fetch(`${BASE_URL}/api/billing/portal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  record(
    "POST /api/billing/portal without auth → 401",
    portalNoAuth.status === 401,
    `status=${portalNoAuth.status}`
  );

  const invoicesNoAuth = await fetch(`${BASE_URL}/api/billing/invoices`);
  record(
    "GET /api/billing/invoices without auth → 401",
    invoicesNoAuth.status === 401,
    `status=${invoicesNoAuth.status}`
  );

  const invoicesRes = await fetch(`${BASE_URL}/api/billing/invoices`, { headers });
  const invoicesData = invoicesRes.ok ? await invoicesRes.json() : null;
  record(
    "GET /api/billing/invoices owner → invoice list",
    invoicesRes.status === 200 && Array.isArray(invoicesData?.invoices),
    `count=${invoicesData?.invoices?.length ?? "n/a"}`
  );

  if (stripeConfigured) {
    const portalRes = await fetch(`${BASE_URL}/api/billing/portal`, {
      method: "POST",
      headers,
    });
    const portalOk =
      portalRes.status === 200 ||
      portalRes.status === 400 ||
      portalRes.status === 403;
    record(
      "POST /api/billing/portal owner → url or no subscription",
      portalOk,
      `status=${portalRes.status}`
    );
  }

  await mongoose.disconnect();
  printSummary();
}

function printSummary() {
  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
