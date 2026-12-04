/**
 * Backfill subscription + usage fields on existing organizations.
 * Run: npx tsx server/scripts/migrate-org-billing.ts
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Organization } from "../models/Organization";
import { ensureOrganizationBilling, syncOrganizationSeatCount } from "../lib/orgSubscription";

async function main() {
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("MONGODB_URI or DATABASE_URL required");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  const orgs = await Organization.find({});
  let updated = 0;

  for (const org of orgs) {
    await ensureOrganizationBilling(org);
    await syncOrganizationSeatCount(org._id);
    updated++;
    console.log(`✓ ${org.name} (${org._id})`);
  }

  console.log(`\nDone. Processed ${updated} organization(s).`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
