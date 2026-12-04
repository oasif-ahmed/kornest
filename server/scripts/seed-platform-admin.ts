/**
 * Seed the platform_admins collection (system login — separate from customer users).
 * Run: pnpm seed:platform-admin
 */
import "dotenv/config";
import mongoose from "mongoose";
import { PlatformAdmin } from "../models/PlatformAdmin";
import { hashPlatformAdminPassword } from "../lib/platformAuth";

const DEFAULT_EMAIL = "hello.imtiaz@jetixia.com";
const DEFAULT_PASSWORD = "Jetixia@2026";
const DEFAULT_FIRST = "Imtiaz";
const DEFAULT_LAST = "Admin";

async function main() {
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("DATABASE_URL / MONGODB_URI required");
    process.exit(1);
  }

  const email = (process.env.PLATFORM_ADMIN_EMAIL || DEFAULT_EMAIL).toLowerCase().trim();
  const password = process.env.PLATFORM_ADMIN_PASSWORD || DEFAULT_PASSWORD;
  const firstName = process.env.PLATFORM_ADMIN_FIRST_NAME || DEFAULT_FIRST;
  const lastName = process.env.PLATFORM_ADMIN_LAST_NAME || DEFAULT_LAST;

  await mongoose.connect(uri);

  const passwordHash = await hashPlatformAdminPassword(password);
  const existing = await PlatformAdmin.findOne({ email });

  if (existing) {
    existing.password = passwordHash;
    existing.firstName = firstName;
    existing.lastName = lastName;
    existing.role = "owner";
    existing.isActive = true;
    await existing.save();
    console.log(`Updated platform admin: ${email}`);
  } else {
    await PlatformAdmin.create({
      email,
      password: passwordHash,
      firstName,
      lastName,
      role: "owner",
      isActive: true,
    });
    console.log(`Created platform admin: ${email}`);
  }

  // Ensure any legacy platform admins without a role become owners.
  const legacy = await PlatformAdmin.updateMany(
    { $or: [{ role: { $exists: false } }, { role: null }, { role: "" }] },
    { $set: { role: "owner" } }
  );
  if (legacy.modifiedCount) {
    console.log(`Backfilled role=owner on ${legacy.modifiedCount} legacy platform admin(s)`);
  }

  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
