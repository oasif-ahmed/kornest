import cron from "node-cron";
import mongoose from "mongoose";
import { LeaveRequest, Organization, User } from "../models";
import { createNotificationsForUsers } from "./notificationService";
import { EmailService } from "./EmailService";

function businessDaysBetween(from: Date, to: Date): number {
  let count = 0;
  const cur = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  while (cur < end) {
    const d = cur.getDay();
    if (d !== 0 && d !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

/**
 * Daily leave approval reminders + HR escalation (LEAVE-P1-011).
 */
export class LeaveReminderService {
  static init() {
    console.log("⏰ LeaveReminderService: scheduling daily leave approval reminders...");
    cron.schedule("0 9 * * *", async () => {
      try {
        await LeaveReminderService.runDaily();
      } catch (err) {
        console.error("[LeaveReminderService] runDaily error:", err);
      }
    });
  }

  static async runDaily() {
    const orgs = await Organization.find({}).select("_id settings").lean();
    let notified = 0;
    for (const org of orgs) {
      notified += await LeaveReminderService.runForOrg(org);
    }
    if (notified > 0) {
      console.log(`[LeaveReminderService] Sent ${notified} leave reminder(s)`);
    }
  }

  static async runForOrg(org: { _id: mongoose.Types.ObjectId; settings?: any }): Promise<number> {
    const reminderDays = Number(org.settings?.leaveReminderBusinessDays ?? 2);
    const escalateDays = Number(org.settings?.leaveEscalateBusinessDays ?? 5);
    const now = new Date();

    const pending = await LeaveRequest.find({
      organizationId: org._id,
      status: "pending",
    })
      .select("_id userId leaveType totalDays approvalFlow createdAt")
      .lean();

    if (pending.length === 0) return 0;

    const hrAdmins = await User.find({
      organizationId: org._id,
      role: { $in: ["owner", "admin"] },
    })
      .select("_id email firstName lastName notificationPreferences")
      .lean();

    let count = 0;

    for (const request of pending) {
      const age = businessDaysBetween(new Date(request.createdAt), now);
      if (age < reminderDays) continue;

      const pendingStep = (request.approvalFlow || []).find((s: any) => s.status === "pending");
      const approverIds: string[] = [];
      if (pendingStep?.userId) approverIds.push(pendingStep.userId.toString());

      if (age >= escalateDays) {
        for (const hr of hrAdmins) {
          const id = hr._id.toString();
          if (!approverIds.includes(id)) approverIds.push(id);
        }
      }

      if (approverIds.length === 0) continue;

      const requester = await User.findById(request.userId).select("firstName lastName").lean();
      const requesterName = requester
        ? `${requester.firstName} ${requester.lastName}`
        : "An employee";
      const title =
        age >= escalateDays
          ? "Escalated: leave approval overdue"
          : "Reminder: leave approval pending";
      const body = `${requesterName}'s ${request.leaveType} leave (${request.totalDays} day(s)) has been pending for ${age} business day(s).`;

      await createNotificationsForUsers(approverIds, {
        organizationId: org._id.toString(),
        type: "leave_pending",
        title,
        body,
        href: "/leave?tab=approvals",
        entityType: "leave",
        entityId: request._id.toString(),
        metadata: { kind: age >= escalateDays ? "leave_escalate" : "leave_reminder" },
      });
      count += approverIds.length;

      for (const approverId of approverIds) {
        const user = await User.findById(approverId)
          .select("email firstName notificationPreferences")
          .lean();
        if (!user?.email) continue;
        const prefs = (user as any).notificationPreferences || {};
        if (prefs.emailNotifications === false || prefs.leaveEmail === false) continue;
        try {
          await EmailService.sendLeaveEmail(user.email, {
            subject: title,
            headline: title,
            body,
            ctaLabel: "Review approvals",
            ctaPath: "/leave?tab=approvals",
          });
        } catch (err) {
          console.error("[LeaveReminderService] email failed:", err);
        }
      }
    }

    return count;
  }
}
