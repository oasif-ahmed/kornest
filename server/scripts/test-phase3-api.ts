/**
 * Phase 3 feature gates & trial enforcement tests.
 * Prerequisite: pnpm dev (port 8000)
 * Run: pnpm test:phase3
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Organization, User, Sprint } from "../models";
import { PLANS } from "../constants/plans";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:8000";

type Result = { name: string; pass: boolean; detail: string };
const results: Result[] = [];

function record(name: string, pass: boolean, detail: string) {
  results.push({ name, pass, detail });
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}`);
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
  console.log("\n=== Phase 3 Feature Gate API Tests ===\n");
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

  const starterOrg = await Organization.findOne({ "subscription.plan": "starter" }).lean();
  if (!starterOrg) {
    record("Find starter org", false, "No starter org in DB — run migrate or use existing data");
    process.exit(1);
  }

  const starterUser = await User.findOne({ organizationId: starterOrg._id })
    .select("_id email")
    .lean();
  if (!starterUser) {
    record("Find starter user", false, "No user on starter org");
    process.exit(1);
  }

  const userId = starterUser._id.toString();
  const headers = { "Content-Type": "application/json", "x-user-id": userId };

  // Billing access object
  const billingRes = await fetch(`${BASE_URL}/api/billing/plan`, { headers });
  const billing = billingRes.ok ? await billingRes.json() : null;
  const accessOk =
    billing?.access?.modules?.length > 0 &&
    typeof billing.access.canCompleteSprint === "boolean" &&
    typeof billing.access.isReadOnly === "boolean";
  record(
    "GET /api/billing/plan includes access flags",
    billingRes.status === 200 && accessOk,
    accessOk
      ? `plan=${billing.access.plan} modules=${billing.access.modules.join(",")} canComplete=${billing.access.canCompleteSprint}`
      : `status=${billingRes.status}`
  );

  const starterModules = PLANS.starter.limits.modules;
  record(
    "Starter access includes sprints module",
    billing?.access?.modules?.includes("sprints") === true,
    `modules=${billing?.access?.modules?.join(",")}`
  );
  record(
    "Starter access excludes chat module",
    billing?.access?.modules?.includes("chat") === false,
    `expected starter modules: ${starterModules.join(",")}`
  );
  record(
    "Starter canCompleteSprint is true",
    billing?.access?.canCompleteSprint === true,
    `canCompleteSprint=${billing?.access?.canCompleteSprint}`
  );
  record(
    "Starter maxActiveSprints is 3",
    billing?.access?.maxActiveSprints === 3,
    `maxActiveSprints=${billing?.access?.maxActiveSprints}`
  );

  // Module gate: create chat channel
  const channelRes = await fetch(`${BASE_URL}/api/channels`, {
    method: "POST",
    headers,
    body: JSON.stringify({ name: `phase3-test-${Date.now()}`, type: "public" }),
  });
  const channelBody = await channelRes.json().catch(() => ({}));
  record(
    "POST /api/channels on Starter → upgrade_required",
    channelRes.status === 403 && channelBody.error === "upgrade_required",
    `status=${channelRes.status} error=${channelBody.error}`
  );

  // Sprint complete allowed on Starter (full Scrum loop)
  let activeSprint = await Sprint.findOne({
    organizationId: starterOrg._id.toString(),
    status: "ACTIVE",
  }).lean();

  if (!activeSprint) {
    const created = await Sprint.create({
      name: "Phase3 Gate Test Sprint",
      organizationId: starterOrg._id.toString(),
      status: "ACTIVE",
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
    activeSprint = created.toObject();
  }

  const completeRes = await fetch(
    `${BASE_URL}/api/sprints/${activeSprint!._id}/complete`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({ resolution: "backlog" }),
    }
  );
  const completeBody = await completeRes.json().catch(() => ({}));
  record(
    "PATCH /api/sprints/:id/complete on Starter → allowed",
    completeRes.ok,
    `status=${completeRes.status} error=${completeBody.error}`
  );

  // Read-only when past_due
  const orgDoc = await Organization.findById(starterOrg._id);
  const prevStatus = orgDoc?.subscription?.status ?? "active";
  if (orgDoc) {
    orgDoc.subscription.status = "past_due";
    await orgDoc.save();

    const taskRes = await fetch(`${BASE_URL}/api/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: "Phase3 read-only test",
        status: "todo",
        priority: "medium",
      }),
    });
    const taskBody = await taskRes.json().catch(() => ({}));
    record(
      "POST /api/tasks when past_due → read_only",
      taskRes.status === 403 && taskBody.error === "read_only",
      `status=${taskRes.status} error=${taskBody.error}`
    );

    orgDoc.subscription.status = prevStatus;
    await orgDoc.save();
  } else {
    record("POST /api/tasks when past_due → read_only", false, "org not found");
  }

  // YouTube/Drive routes removed (Vite may return SPA HTML with 200 for unknown paths)
  const ytRes = await fetch(`${BASE_URL}/api/youtube/status`);
  const ytText = await ytRes.text();
  const ytRemoved =
    ytRes.status === 404 ||
    ytText.includes("<!doctype html>") ||
    ytText.includes("<!DOCTYPE html>");
  record(
    "YouTube route removed",
    ytRemoved,
    `status=${ytRes.status} body=${ytText.slice(0, 40)}`
  );

  const driveRes = await fetch(`${BASE_URL}/api/drive/images`);
  const driveText = await driveRes.text();
  const driveRemoved =
    driveRes.status === 404 ||
    driveText.includes("<!doctype html>") ||
    driveText.includes("<!DOCTYPE html>");
  record(
    "Drive route removed",
    driveRemoved,
    `status=${driveRes.status} body=${driveText.slice(0, 40)}`
  );

  await mongoose.disconnect();

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
