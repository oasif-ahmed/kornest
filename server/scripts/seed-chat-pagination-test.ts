/**
 * Seed messages for chat pagination QA + verify API pages.
 *
 * Usage:
 *   pnpm seed:chat-pagination
 *   pnpm seed:chat-pagination -- --org Jetixia --count 80
 *   pnpm seed:chat-pagination -- --channel tesr --count 60
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Channel, Message, Organization, User } from "../models";
import { signAuthToken } from "../lib/authToken";
import { CHAT_MESSAGES_DEFAULT_LIMIT } from "../../shared/chat";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:8000";
const PREFIX = "[PAGINATION-TEST]";

function parseArgs() {
  const args = process.argv.slice(2);
  let orgName = "Jetixia";
  let channelSlug = "general";
  let count = 80;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--org" && args[i + 1]) orgName = args[++i];
    else if (args[i] === "--channel" && args[i + 1]) channelSlug = args[++i];
    else if (args[i] === "--count" && args[i + 1]) count = parseInt(args[++i], 10) || 80;
  }

  return { orgName, channelSlug, count: Math.max(55, count) };
}

async function main() {
  const { orgName, channelSlug, count } = parseArgs();
  const uri =
    process.env.MONGODB_URI ||
    process.env.DATABASE_URL ||
    "mongodb://127.0.0.1:27017/dev-connect";

  await mongoose.connect(uri);
  console.log("✅ Connected to MongoDB");

  const org =
    (await Organization.findOne({ name: new RegExp(orgName, "i") }).lean()) ||
    (await Organization.findOne().sort({ createdAt: 1 }).lean());

  if (!org) {
    console.error("❌ No organization found");
    process.exit(1);
  }

  console.log(`📁 Org: ${org.name} (${org._id})`);

  const channel = await Channel.findOne({
    organizationId: org._id,
    slug: channelSlug,
  }).lean();

  if (!channel) {
    console.error(`❌ Channel #${channelSlug} not found in org ${org.name}`);
    process.exit(1);
  }

  const user = await User.findOne({ organizationId: org._id }).lean();
  if (!user) {
    console.error("❌ No user in org");
    process.exit(1);
  }

  const existing = await Message.countDocuments({
    type: "channel",
    channelId: channel._id,
    content: new RegExp(`^${PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
  });

  const toInsert = Math.max(0, count - existing);
  if (toInsert === 0) {
    console.log(`ℹ️  Already have ${existing} ${PREFIX} messages in #${channelSlug}`);
  } else {
    const baseTime = Date.now() - toInsert * 60_000;
    const docs = Array.from({ length: toInsert }, (_, i) => {
      const n = existing + i + 1;
      const at = new Date(baseTime + i * 60_000);
      return {
        content: `${PREFIX} Message ${n} — scroll-up pagination test`,
        type: "channel" as const,
        channelId: channel._id,
        senderId: user._id.toString(),
        userName: `${(user as any).firstName || "Test"} ${(user as any).lastName || "User"}`,
        userAvatar: "PT",
        reactions: {},
        createdAt: at,
        updatedAt: at,
      };
    });

    await Message.insertMany(docs, { timestamps: false });
    console.log(`✅ Inserted ${toInsert} messages into #${channelSlug} (total ${PREFIX}: ${existing + toInsert})`);
  }

  const total = await Message.countDocuments({ type: "channel", channelId: channel._id });
  console.log(`📊 Total messages in #${channelSlug}: ${total}`);

  // API verification (optional if dev server running)
  try {
    const ping = await fetch(`${BASE_URL}/api/ping`);
    if (!ping.ok) throw new Error("ping failed");

    const token = signAuthToken(user._id.toString());
    const userId = user._id.toString();
    const headers = {
      Authorization: `Bearer ${token}`,
      "x-user-id": userId,
    };

    const page1Url = `${BASE_URL}/api/messages?channelId=${channelSlug}&limit=${CHAT_MESSAGES_DEFAULT_LIMIT}`;
    const page1 = await fetch(page1Url, { headers });
    const data1 = await page1.json();

    console.log("\n--- API page 1 (latest) ---");
    console.log(`Status: ${page1.status}`);
    console.log(`Messages: ${data1.messages?.length ?? 0}`);
    console.log(`hasMore: ${data1.hasMore}`);
    console.log(`oldestMessageId: ${data1.oldestMessageId}`);
    console.log(`newestMessageId: ${data1.newestMessageId}`);

    if (data1.hasMore && data1.oldestMessageId) {
      const page2Url = `${BASE_URL}/api/messages?channelId=${channelSlug}&limit=${CHAT_MESSAGES_DEFAULT_LIMIT}&before=${data1.oldestMessageId}`;
      const page2 = await fetch(page2Url, { headers });
      const data2 = await page2.json();
      console.log("\n--- API page 2 (older) ---");
      console.log(`Status: ${page2.status}`);
      console.log(`Messages: ${data2.messages?.length ?? 0}`);
      console.log(`hasMore: ${data2.hasMore}`);
      console.log(`First content: ${data2.messages?.[0]?.content?.slice(0, 60)}...`);
    }

    const pass =
      page1.ok &&
      data1.messages?.length === CHAT_MESSAGES_DEFAULT_LIMIT &&
      data1.hasMore === true;

    console.log(pass ? "\n✅ Pagination API check PASSED" : "\n⚠️  Pagination API check — review output above");
  } catch (err) {
    console.warn("\n⚠️  Skipped API test (is `pnpm dev` running on", BASE_URL + "?)", err);
    console.log("   Open /chat → #general → scroll up to test in UI");
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
