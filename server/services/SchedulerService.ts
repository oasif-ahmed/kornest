import cron from "node-cron";
import { User, Task } from "../models";
import { EmailService } from "./EmailService";

/** Local wall-clock hour (0–23) in `timeZone`, using Intl (more reliable than toLocaleTimeString === "08"). */
function getLocalHour(timeZone: string, at: Date): number {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hour12: false,
    })
      .formatToParts(at)
      .find((p) => p.type === "hour")?.value;
    if (hourStr == null) return -1;
    let h = parseInt(hourStr, 10);
    // en-US can report midnight as 24 in some engines
    if (h === 24) h = 0;
    return Number.isFinite(h) ? h : -1;
  } catch {
    return -1;
  }
}

/** Values stored in `Task.assignee` (id, email, or legacy display name). */
function assigneeMatchValues(user: {
  _id: { toString(): string };
  email: string;
  firstName: string;
  lastName: string;
}): string[] {
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  return [user._id.toString(), user.email, fullName].filter(Boolean);
}

export class SchedulerService {
  /**
   * Initialize scheduled tasks
   */
  static init() {
    console.log("⏰ SchedulerService: Initializing automated task summaries...");
    
    // Run every hour at minute 0 (0 * * * *)
    cron.schedule("0 * * * *", async () => {
      console.log(`⏰ SchedulerService: Checking for users at 8:00 AM local time... (${new Date().toISOString()})`);
      await this.processTaskSummaries();
    });
  }

  /**
   * Business logic to send task summaries
   */
  static async processTaskSummaries() {
    try {
      const users = await User.find({});
      const now = new Date();

      for (const user of users) {
        try {
          const userTimezone = user.timezone || "UTC";
          const localHour = getLocalHour(userTimezone, now);

          if (localHour < 0) {
            console.warn(
              `⚠️ SchedulerService: Bad timezone "${userTimezone}" for ${user.email} — fix profile timezone (IANA name, e.g. Africa/Cairo)`
            );
            continue;
          }

          if (localHour !== 8) {
            continue;
          }

          console.log(
            `📧 SchedulerService: 8:00 AM window for ${user.email} (timezone ${userTimezone})`
          );

          const tasks = await Task.find({
            assignee: { $in: assigneeMatchValues(user) },
            status: { $in: ["todo", "in-progress"] },
          }).sort({ priority: -1 });

          if (tasks.length > 0) {
            await EmailService.sendTaskSummary(user.email, user.firstName, tasks);
            console.log(`✅ SchedulerService: Task summary sent to ${user.email} (${tasks.length} tasks)`);
          } else {
            console.log(
              `ℹ️ SchedulerService: Skipping ${user.email} — no todo/in-progress tasks for assignee id/email/name`
            );
          }
        } catch (err) {
          console.error(`❌ SchedulerService: Failed to process user ${user.email}:`, err);
        }
      }
    } catch (error) {
      console.error("❌ SchedulerService: Error in processTaskSummaries:", error);
    }
  }

  /**
   * Manual trigger for testing
   */
  static async triggerManual(userEmail: string) {
    const user = await User.findOne({ email: userEmail });
    if (!user) throw new Error("User not found");

    const tasks = await Task.find({
      assignee: { $in: assigneeMatchValues(user) },
      status: { $in: ["todo", "in-progress"] },
    }).sort({ priority: -1 });

    return EmailService.sendTaskSummary(user.email, user.firstName, tasks);
  }
}
