/**
 * Normalize Task.assignees to user ObjectIds only (email / display name → id).
 * Run: pnpm migrate:task-assignees
 * Dry run: DRY_RUN=1 pnpm migrate:task-assignees
 */
import "dotenv/config";
import mongoose from "mongoose";
import { isUserObjectId } from "../../shared/assignees";
import { Task } from "../models/Task";
import { User } from "../models/User";

type MemberIndex = {
  byId: Set<string>;
  byEmail: Map<string, string>;
  byName: Map<string, string>;
};

function buildMemberIndex(
  users: Array<{ _id: mongoose.Types.ObjectId; email?: string; firstName?: string; lastName?: string }>
): MemberIndex {
  const byId = new Set<string>();
  const byEmail = new Map<string, string>();
  const byName = new Map<string, string>();

  for (const u of users) {
    const id = u._id.toString();
    byId.add(id);
    if (u.email) byEmail.set(u.email.trim().toLowerCase(), id);
    const name = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim().toLowerCase();
    if (name) byName.set(name, id);
  }

  return { byId, byEmail, byName };
}

function resolveOne(raw: string, index: MemberIndex): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (index.byId.has(trimmed)) return trimmed;
  const byEmail = index.byEmail.get(trimmed.toLowerCase());
  if (byEmail) return byEmail;
  const byName = index.byName.get(trimmed.toLowerCase());
  if (byName) return byName;
  if (isUserObjectId(trimmed)) return trimmed; // keep orphan id; write path will reject later
  return null;
}

async function main() {
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) {
    console.error("MONGODB_URI or DATABASE_URL required");
    process.exit(1);
  }

  const dryRun = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB${dryRun ? " (DRY RUN)" : ""}`);

  const tasks = await (Task as any)
    .find({ assignees: { $exists: true, $ne: [] } })
    .select("_id organizationId assignees title")
    .lean();

  console.log(`Found ${tasks.length} task(s) with assignees`);

  const usersByOrg = new Map<string, MemberIndex>();
  let updated = 0;
  let unchanged = 0;
  let droppedValues = 0;

  for (const task of tasks) {
    const orgKey = task.organizationId?.toString() || "__none__";
    if (!usersByOrg.has(orgKey)) {
      const users =
        orgKey === "__none__"
          ? []
          : await (User as any)
              .find({ organizationId: task.organizationId })
              .select("_id email firstName lastName")
              .lean();
      usersByOrg.set(orgKey, buildMemberIndex(users));
    }

    const index = usersByOrg.get(orgKey)!;
    const next: string[] = [];
    let changed = false;

    for (const raw of task.assignees || []) {
      const resolved = resolveOne(String(raw), index);
      if (!resolved) {
        droppedValues++;
        changed = true;
        console.log(`  drop unresolved "${raw}" on task ${task._id} (${task.title})`);
        continue;
      }
      if (resolved !== raw) changed = true;
      if (!next.includes(resolved)) next.push(resolved);
    }

    if (next.length !== (task.assignees || []).length) changed = true;

    if (!changed) {
      unchanged++;
      continue;
    }

    updated++;
    console.log(
      `  ${dryRun ? "would update" : "update"} ${task._id}: [${(task.assignees || []).join(", ")}] → [${next.join(", ")}]`
    );
    if (!dryRun) {
      await (Task as any).updateOne({ _id: task._id }, { $set: { assignees: next } });
    }
  }

  console.log(
    `\nDone. ${dryRun ? "Would update" : "Updated"} ${updated}; unchanged ${unchanged}; dropped values ${droppedValues}.`
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
