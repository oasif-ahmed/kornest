/**
 * Phase 1 API validation script.
 * Prerequisite: dev server running on BASE_URL (default http://localhost:8000)
 * Run: pnpm dev  (separate terminal)
 * Then: pnpm test:phase1
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Organization, User, OrganizationFile } from "../models";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:8000";

// 1x1 red PNG
const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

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
  console.log("\n=== Phase 1 API Tests ===\n");
  console.log(`Base URL: ${BASE_URL}\n`);

  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("DATABASE_URL / MONGODB_URI required");
    process.exit(1);
  }

  const serverUp = await waitForServer();
  if (!serverUp) {
    console.error(`Server not reachable at ${BASE_URL}. Start with: pnpm dev`);
    process.exit(1);
  }
  record("Server ping", true, "Dev server is up");

  await mongoose.connect(uri);

  const user = await User.findOne({ organizationId: { $exists: true, $ne: null } })
    .select("_id organizationId email")
    .lean();
  if (!user?.organizationId) {
    console.error("No user with organizationId found in DB");
    process.exit(1);
  }

  const userId = user._id.toString();
  const orgId = user.organizationId.toString();
  record("Test user", true, `${user.email} org=${orgId}`);

  // --- Billing without auth ---
  const billingNoAuth = await fetch(`${BASE_URL}/api/billing/plan`);
  record(
    "GET /api/billing/plan without auth → 401",
    billingNoAuth.status === 401,
    `status=${billingNoAuth.status}`
  );

  // --- Billing with auth ---
  const billingRes = await fetch(`${BASE_URL}/api/billing/plan`, {
    headers: { "x-user-id": userId },
  });
  const billingOk = billingRes.status === 200;
  let billing: any = null;
  if (billingOk) {
    billing = await billingRes.json();
    const valid =
      billing.subscription?.plan === "starter" ||
      billing.subscription?.plan === "team" ||
      billing.subscription?.plan === "business" ||
      billing.subscription?.plan === "enterprise";
    record(
      "GET /api/billing/plan with auth → 200 + plan",
      valid && billing.usage?.storageLimitBytes > 0,
      `plan=${billing.subscription?.plan} storageLimit=${billing.usage?.storageLimitBytes} seats=${billing.usage?.seatCount}`
    );
  } else {
    record("GET /api/billing/plan with auth → 200", false, `status=${billingRes.status}`);
  }

  const storageBefore = billing?.usage?.storageUsedBytes ?? 0;

  // --- Upload without auth ---
  const uploadNoAuth = await fetch(`${BASE_URL}/api/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: "test.png",
      base64Data: TINY_PNG_BASE64,
      mimeType: "image/png",
    }),
  });
  record(
    "POST /api/upload without auth → 401",
    uploadNoAuth.status === 401,
    `status=${uploadNoAuth.status}`
  );

  // --- Upload with auth ---
  const uploadRes = await fetch(`${BASE_URL}/api/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-user-id": userId,
    },
    body: JSON.stringify({
      fileName: "phase1-test.png",
      base64Data: TINY_PNG_BASE64,
      mimeType: "image/png",
      source: "other",
    }),
  });

  let uploadBody: any = null;
  if (uploadRes.ok) {
    uploadBody = await uploadRes.json();
    const keyOk = uploadBody.url?.includes(`orgs/${orgId}/uploads/`);
    const hasMeta = uploadBody.sizeBytes > 0 && uploadBody.fileId;
    record(
      "POST /api/upload with auth → 200 + org path + sizeBytes",
      keyOk && hasMeta,
      `url=${uploadBody.url?.slice(-40)} sizeBytes=${uploadBody.sizeBytes} fileId=${uploadBody.fileId}`
    );
  } else {
    const err = await uploadRes.text();
    record("POST /api/upload with auth → 200", false, `status=${uploadRes.status} ${err.slice(0, 120)}`);
  }

  // --- Ledger + usage increment ---
  if (uploadBody?.fileId) {
    const file = await OrganizationFile.findById(uploadBody.fileId).lean();
    const org = await Organization.findById(orgId).lean();
    const ledgerOk =
      !!file &&
      file.organizationId?.toString() === orgId &&
      file.sizeBytes === uploadBody.sizeBytes;
    const usageOk =
      (org?.usage?.storageUsedBytes ?? 0) === storageBefore + uploadBody.sizeBytes;
    record(
      "OrganizationFile ledger + usage increment",
      ledgerOk && usageOk,
      `ledger=${!!file} used=${org?.usage?.storageUsedBytes} (was ${storageBefore})`
    );
  }

  // --- Storage quota 413 ---
  const orgDoc = await Organization.findById(orgId);
  if (orgDoc) {
    const limit = orgDoc.subscription?.limits?.storageBytes ?? 524_288_000;
    const prevUsed = orgDoc.usage?.storageUsedBytes ?? 0;
    orgDoc.usage.storageUsedBytes = limit - 50;
    await orgDoc.save();

    const quotaRes = await fetch(`${BASE_URL}/api/upload`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-user-id": userId,
      },
      body: JSON.stringify({
        fileName: "over-quota.png",
        base64Data: TINY_PNG_BASE64,
        mimeType: "image/png",
      }),
    });
    const quotaBody = await quotaRes.json().catch(() => ({}));
    record(
      "POST /api/upload over quota → 413",
      quotaRes.status === 413 && quotaBody.error === "Storage quota exceeded",
      `status=${quotaRes.status} error=${quotaBody.error}`
    );

    // Restore usage
    orgDoc.usage.storageUsedBytes = prevUsed;
    await orgDoc.save();
  }

  await mongoose.disconnect();

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
