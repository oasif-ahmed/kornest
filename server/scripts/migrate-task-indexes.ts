/**
 * Ensure Task compound indexes exist (AGILE-P1-007).
 * Run: pnpm migrate:task-indexes
 */
import "dotenv/config";
import mongoose from "mongoose";
import { Task } from "../models/Task";

const EXPECTED = [
  { organizationId: 1 },
  { organizationId: 1, sprintId: 1 },
  { organizationId: 1, backlogRank: 1 },
  { organizationId: 1, sprintId: 1, status: 1 },
  { organizationId: 1, sprintId: 1, sprintRank: 1 },
];

function keyEqual(a: Record<string, number>, b: Record<string, number>) {
  const ak = Object.keys(a);
  const bk = Object.keys(b);
  if (ak.length !== bk.length) return false;
  return ak.every((k) => a[k] === b[k]);
}

async function main() {
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("MONGODB_URI or DATABASE_URL required");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  await (Task as any).syncIndexes();
  const indexes = await (Task as any).collection.indexes();

  console.log("\nTask indexes:");
  for (const idx of indexes) {
    console.log(`  - ${idx.name}: ${JSON.stringify(idx.key)}`);
  }

  const missing = EXPECTED.filter(
    (want) => !indexes.some((idx: { key: Record<string, number> }) => keyEqual(idx.key, want))
  );

  if (missing.length > 0) {
    console.error("\nMissing expected indexes:");
    for (const m of missing) console.error(`  - ${JSON.stringify(m)}`);
    process.exit(1);
  }

  console.log("\nQuery → index mapping (AGILE-P1-007):");
  console.log("  GET /api/tasks                 → { organizationId: 1 }");
  console.log("  GET /api/tasks/backlog         → { organizationId: 1, sprintId: 1 } + backlogRank");
  console.log("  Board by sprint               → { organizationId: 1, sprintId: 1 }");
  console.log("  Board by sprint+status        → { organizationId: 1, sprintId: 1, status: 1 }");
  console.log("  Board order by sprintRank     → { organizationId: 1, sprintId: 1, sprintRank: 1 }");
  console.log("\nDone. Compound indexes verified.");
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
