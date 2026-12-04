/**
 * Backfill TeamMember records from legacy Team.members[] arrays.
 * Run: pnpm migrate:team-members
 * Dry run: DRY_RUN=1 pnpm migrate:team-members
 */
import "dotenv/config";
import mongoose from "mongoose";
import { migrateLegacyTeamMembers } from "../services/teamMembers";

async function main() {
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("MONGODB_URI or DATABASE_URL required");
    process.exit(1);
  }

  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB${dryRun ? " (DRY RUN)" : ""}`);

  if (dryRun) {
    const { Team, TeamMember } = await import("../models");
    const teams = await Team.find({}).select("_id members").lean();
    const withMembers = teams.filter((team) => (team.members?.length ?? 0) > 0);
    const existing = await TeamMember.countDocuments({});
    console.log(
      JSON.stringify(
        {
          teams: teams.length,
          teamsWithLegacyMembers: withMembers.length,
          existingTeamMemberRecords: existing,
        },
        null,
        2
      )
    );
  } else {
    const result = await migrateLegacyTeamMembers();
    console.log("Migration complete:", result);
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
