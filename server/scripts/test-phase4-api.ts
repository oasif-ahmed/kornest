/**
 * Phase 4 video metering & auth tests.
 * Prerequisite: pnpm dev (port 8000)
 * Run: pnpm test:phase4
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Organization, User } from "../models";
import { signAuthToken, verifyAuthToken } from "../lib/authToken";
import {
  calculateBillableMinutes,
} from "../lib/videoUsage";
import { recordMeetingSessionEnd } from "../services/meetingSession";
import { getPlanConfig, PlanId } from "../constants/plans";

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
  console.log("\n=== Phase 4 Video & Auth API Tests ===\n");

  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("DATABASE_URL / MONGODB_URI required");
    process.exit(1);
  }

  // Unit: auth token
  const testUserId = new mongoose.Types.ObjectId().toString();
  const signed = signAuthToken(testUserId);
  record(
    "signAuthToken / verifyAuthToken round-trip",
    verifyAuthToken(signed) === testUserId,
    `token prefix=${signed.slice(0, 10)}...`
  );

  // Unit: billable minutes
  const agoraMins = calculateBillableMinutes(600, 3, "agora");
  record(
    "Agora: participant-minutes (10 min × 3 = 30)",
    agoraMins === 30,
    `got ${agoraMins}`
  );

  const sfuMins = calculateBillableMinutes(600, 3, "sfu");
  record(
    "SFU: duration-only (10 min, ignores participants = 10)",
    sfuMins === 10,
    `got ${sfuMins}`
  );

  if (!(await waitForServer())) {
    console.error(`Server not reachable at ${BASE_URL}. Start with: pnpm dev`);
    process.exit(1);
  }
  record("Server ping", true, "Dev server is up");

  await mongoose.connect(uri);

  const teamOrg = await Organization.findOne({
    "subscription.plan": { $in: ["team", "business", "enterprise"] },
  });
  if (!teamOrg) {
    record("Find team+ org", false, "No team/business org in DB");
    process.exit(1);
  }

  const teamUser = await User.findOne({ organizationId: teamOrg._id }).select("_id email").lean();
  if (!teamUser) {
    record("Find team user", false, "No user on team org");
    process.exit(1);
  }

  const userId = teamUser._id.toString();
  const token = signAuthToken(userId);
  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    "x-user-id": userId,
  };

  const billingRes = await fetch(`${BASE_URL}/api/billing/plan`, { headers: authHeaders });
  const billing = billingRes.ok ? await billingRes.json() : null;
  record(
    "Bearer token accepted on billing API",
    billingRes.status === 200 && !!billing?.subscription,
    `status=${billingRes.status} plan=${billing?.subscription?.plan}`
  );

  // Ensure org is active with video access for Agora tests
  await Organization.updateOne(
    { _id: teamOrg._id },
    {
      $set: {
        "subscription.status": "active",
        "usage.videoMinutesUsed": 0,
      },
    }
  );

  const agoraOk = await fetch(
    `${BASE_URL}/api/agora/token?channelName=test-phase4&uid=1`,
    { headers: authHeaders }
  );
  const agoraOkBody = await agoraOk.json().catch(() => ({}));
  record(
    "GET /api/agora/token with valid plan → 200",
    agoraOk.status === 200,
    `status=${agoraOk.status} error=${agoraOkBody.error ?? "none"}`
  );

  // Block when at video limit
  const orgForLimit = await Organization.findById(teamOrg._id).lean();
  const planId = (orgForLimit?.subscription?.plan ?? "team") as PlanId;
  const limit = getPlanConfig(planId).limits.videoMinutesPerMonth;
  await Organization.updateOne(
    { _id: teamOrg._id },
    { $set: { "usage.videoMinutesUsed": limit, "subscription.status": "active" } }
  );

  const agoraBlocked = await fetch(
    `${BASE_URL}/api/agora/token?channelName=test-phase4&uid=1`,
    { headers: authHeaders }
  );
  const agoraBlockedBody = await agoraBlocked.json().catch(() => ({}));
  record(
    "GET /api/agora/token at minute limit → video_limit",
    agoraBlocked.status === 403 && agoraBlockedBody.error === "video_limit",
    `status=${agoraBlocked.status} error=${agoraBlockedBody.error}`
  );

  // Restore usage
  await Organization.updateOne(
    { _id: teamOrg._id },
    { $set: { "usage.videoMinutesUsed": 0 } }
  );

  // SFU session rollup (direct service call)
  const beforeUsed = (
    await Organization.findById(teamOrg._id).select("usage.videoMinutesUsed").lean()
  )?.usage?.videoMinutesUsed ?? 0;

  const fakeMeetingId = new mongoose.Types.ObjectId();
  await mongoose.connection.collection("meetings").insertOne({
    _id: fakeMeetingId,
    title: "Phase4 SFU Test",
    organizationId: teamOrg._id,
    type: "meeting",
    status: "ongoing",
    startTime: new Date(),
    endTime: new Date(Date.now() + 3600000),
    participants: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await recordMeetingSessionEnd({
    roomId: fakeMeetingId.toString(),
    startedAtMs: Date.now() - 5 * 60 * 1000,
    participantIds: new Set([userId, "user2", "user3"]),
    videoEngine: "sfu",
  });

  const afterUsed = (
    await Organization.findById(teamOrg._id).select("usage.videoMinutesUsed").lean()
  )?.usage?.videoMinutesUsed ?? 0;

  const sfuBilled = afterUsed - beforeUsed;
  record(
    "SFU session end increments videoMinutesUsed (duration-only)",
    sfuBilled === 5,
    `before=${beforeUsed} after=${afterUsed} billed=${sfuBilled} (expected 5 min for 5min session)`
  );

  await mongoose.connection.collection("meetings").deleteOne({ _id: fakeMeetingId });

  await mongoose.disconnect();

  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n=== ${results.length - failed}/${results.length} passed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
