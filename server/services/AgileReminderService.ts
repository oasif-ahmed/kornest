import cron from "node-cron";
import mongoose from "mongoose";
import { Organization, Sprint, Task, User } from "../models";
import { createNotificationsForUsers } from "./notificationService";

/**
 * Daily agile reminders: sprint ending soon, overdue tasks (AGILE-P2-009).
 */
export class AgileReminderService {
  static init() {
    console.log("⏰ AgileReminderService: scheduling daily delivery reminders...");
    cron.schedule("30 8 * * *", async () => {
      try {
        await AgileReminderService.runDaily();
      } catch (err) {
        console.error("[AgileReminderService] runDaily error:", err);
      }
    });
  }

  static async runDaily() {
    const orgs = await (Organization as any).find({}).select("_id").lean();
    let notified = 0;
    for (const org of orgs) {
      notified += await AgileReminderService.runForOrg(org._id.toString());
    }
    if (notified > 0) {
      console.log(`[AgileReminderService] Sent ${notified} reminder notification(s)`);
    }
  }

  static async runForOrg(organizationId: string): Promise<number> {
    const orgOid = new mongoose.Types.ObjectId(organizationId);
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const inTwoDays = new Date(startOfDay);
    inTwoDays.setDate(inTwoDays.getDate() + 2);
    const endTwoDays = new Date(inTwoDays);
    endTwoDays.setHours(23, 59, 59, 999);

    const members = await (User as any)
      .find({ organizationId: orgOid })
      .select("_id")
      .lean();
    const memberIds = members.map((m: any) => m._id.toString());
    if (memberIds.length === 0) return 0;

    let count = 0;

    const endingSoon = await (Sprint as any)
      .find({
        organizationId: orgOid,
        status: "ACTIVE",
        endDate: { $gte: startOfDay, $lte: endTwoDays },
      })
      .lean();

    for (const sprint of endingSoon) {
      const end = new Date(sprint.endDate);
      const days = Math.ceil((end.getTime() - startOfDay.getTime()) / (24 * 3600 * 1000));
      const label = days <= 0 ? "ends today" : `ends in ${days} day(s)`;
      await createNotificationsForUsers(memberIds, {
        organizationId,
        type: "system",
        title: `Sprint ${label}`,
        body: `"${sprint.name}" ${label}. Wrap up remaining work.`,
        href: "/tasks",
        entityType: "task",
        entityId: sprint._id.toString(),
        metadata: { kind: "sprint_end_reminder" },
      });
      count += memberIds.length;
    }

    const todayIso = startOfDay.toISOString().slice(0, 10);
    const overdue = await (Task as any)
      .find({
        organizationId: orgOid,
        status: { $ne: "done" },
        dueDate: { $exists: true, $nin: [null, ""], $lt: todayIso },
      })
      .select("_id title assignees dueDate")
      .limit(50)
      .lean();

    if (overdue.length > 0) {
      const assigneeSet = new Set<string>();
      for (const t of overdue) {
        for (const a of t.assignees || []) assigneeSet.add(String(a));
      }
      const targets = [...assigneeSet].filter((id) => memberIds.includes(id));
      if (targets.length > 0) {
        await createNotificationsForUsers(targets, {
          organizationId,
          type: "task_updated",
          title: "Overdue tasks",
          body: `You have overdue work (${overdue.length} open with past due dates).`,
          href: "/tasks",
          metadata: { kind: "overdue_digest", count: overdue.length },
        });
        count += targets.length;
      }
    }

    return count;
  }
}
