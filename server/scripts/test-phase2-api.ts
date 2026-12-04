/**
 * Phase 2 platform admin API tests.
 * Prerequisite: pnpm dev (port 8000) + pnpm seed:platform-admin
 * Run: pnpm test:phase2
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Organization, User } from "../models";
import { PLANS } from "../constants/plans";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:8000";
const ADMIN_EMAIL = process.env.PLATFORM_ADMIN_EMAIL || "hello.imtiaz@jetixia.com";
const ADMIN_PASSWORD = process.env.PLATFORM_ADMIN_PASSWORD || "Jetixia@2026";

type Result = { name: string; pass: boolean; detail: string };
const results: Result[] = [];

function record(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}`);
  if (!pass || process.env.VERBOSE) console.log(`       ${detail}`);
}

function platformHeaders(adminId: string, token: string) {
  return {
    "Content-Type": "application/json",
    "x-platform-admin-id": adminId,
    "x-platform-admin-token": token,
  };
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
  console.log("\n=== Phase 2 Platform Admin API Tests ===\n");
  console.log(`Base URL: ${BASE_URL}\n`);

  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("DATABASE_URL / MONGODB_URI required");
    process.exit(1);
  }

  if (!(await waitForServer())) {
    console.error(`Server not reachable at ${BASE_URL}. Start with: pnpm dev`);
    process.exit(1);
  }
  record("Server ping", true, "Dev server is up");

  await mongoose.connect(uri);

  // Customer auth must not access platform routes
  const customerUser = await User.findOne({
    organizationId: { $exists: true, $ne: null },
  })
    .select("_id")
    .lean();

  if (customerUser) {
    const blocked = await fetch(`${BASE_URL}/api/platform/overview`, {
      headers: { "x-user-id": customerUser._id.toString() },
    });
    record(
      "Customer x-user-id cannot access platform overview",
      blocked.status === 401,
      `status=${blocked.status}`
    );
  }

  const noAuth = await fetch(`${BASE_URL}/api/platform/overview`);
  record("GET /api/platform/overview without auth → 401", noAuth.status === 401, `status=${noAuth.status}`);

  const badLogin = await fetch(`${BASE_URL}/api/platform/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: "wrong-password-xyz" }),
  });
  record("POST /api/platform/auth/login bad password → 401", badLogin.status === 401, `status=${badLogin.status}`);

  const loginRes = await fetch(`${BASE_URL}/api/platform/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });

  if (!loginRes.ok) {
    record(
      "POST /api/platform/auth/login",
      false,
      `status=${loginRes.status} — run pnpm seed:platform-admin first`
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  const loginBody = await loginRes.json();
  const adminId = loginBody.admin?.id;
  const token = loginBody.token;
  record(
    "POST /api/platform/auth/login",
    !!adminId && !!token,
    `admin=${loginBody.admin?.email}`
  );

  const headers = platformHeaders(adminId, token);

  const meRes = await fetch(`${BASE_URL}/api/platform/me`, { headers });
  const meBody = meRes.ok ? await meRes.json() : null;
  record(
    "GET /api/platform/me",
    meRes.ok && meBody?.isPlatformAdmin === true,
    `status=${meRes.status}`
  );

  const overviewRes = await fetch(`${BASE_URL}/api/platform/overview`, { headers });
  const overview = overviewRes.ok ? await overviewRes.json() : null;
  record(
    "GET /api/platform/overview",
    overviewRes.ok && typeof overview?.totalOrgs === "number",
    `totalOrgs=${overview?.totalOrgs}`
  );

  const orgsRes = await fetch(`${BASE_URL}/api/platform/orgs?limit=5`, { headers });
  const orgsBody = orgsRes.ok ? await orgsRes.json() : null;
  record(
    "GET /api/platform/orgs",
    orgsRes.ok && Array.isArray(orgsBody?.orgs),
    `count=${orgsBody?.orgs?.length} total=${orgsBody?.total}`
  );

  const testOrg = orgsBody?.orgs?.[0];
  if (testOrg?.id) {
    const detailRes = await fetch(`${BASE_URL}/api/platform/orgs/${testOrg.id}`, { headers });
    const detail = detailRes.ok ? await detailRes.json() : null;
    const hasStorageLimit =
      detail?.usage?.storageLimitBytes === detail?.subscription?.limits?.storageBytes;
    record(
      "GET /api/platform/orgs/:id usage includes storageLimitBytes",
      detailRes.ok && hasStorageLimit,
      `storageLimit=${detail?.usage?.storageLimitBytes}`
    );

    const originalPlan = detail?.subscription?.plan || "starter";
    const targetPlan = originalPlan === "team" ? "starter" : "team";

    const planRes = await fetch(`${BASE_URL}/api/platform/orgs/${testOrg.id}/plan`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ plan: targetPlan }),
    });
    const planBody = planRes.ok ? await planRes.json() : null;
    const expectedLimit = PLANS[targetPlan as keyof typeof PLANS]?.limits.storageBytes;
    const updatedLimit = planBody?.organization?.usage?.storageLimitBytes;
    record(
      "PATCH /api/platform/orgs/:id/plan updates limits",
      planRes.ok && updatedLimit === expectedLimit,
      `plan=${targetPlan} limit=${updatedLimit} (expected ${expectedLimit})`
    );

    // Restore original plan
    await fetch(`${BASE_URL}/api/platform/orgs/${testOrg.id}/plan`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ plan: originalPlan }),
    });

    const trialRes = await fetch(`${BASE_URL}/api/platform/orgs/${testOrg.id}/trial`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    });
    if (trialRes.ok) {
      const orgDoc = await Organization.findById(testOrg.id).lean();
      record(
        "PATCH /api/platform/orgs/:id/trial sets status trialing",
        orgDoc?.subscription?.status === "trialing",
        `status=${orgDoc?.subscription?.status}`
      );
      // Restore active
      await fetch(`${BASE_URL}/api/platform/orgs/${testOrg.id}/status`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ status: "active" }),
      });
    } else {
      record("PATCH /api/platform/orgs/:id/trial", false, `status=${trialRes.status}`);
    }
  } else {
    record("Org detail + plan tests", false, "No org in database to test");
  }

  await mongoose.disconnect();

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
