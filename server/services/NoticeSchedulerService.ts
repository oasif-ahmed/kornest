import cron from "node-cron";
import { Notice, NoticeAuditLog, NoticeReceipt, Organization, Team, User } from "../models";
import { notifyInBackground } from "./notificationService";
import { emailSender } from "../../shared/sendMail";
import { getAppBaseUrl } from "../../shared/appUrl";
import { hasReceipt } from "../lib/noticeReceipts";
import { logNoticeAudit } from "../lib/noticeAudit";
import { migrateNoticeReceiptsFromArrays } from "../lib/noticeReceiptStore";
import { hasModule } from "../lib/subscriptionAccess";
import { isNoticeAdmin } from "../lib/noticeAudience";
import { formatNoticeContentForEmail } from "../lib/noticeEmailFormatter";

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function noticeVisibleToUserSync(
  notice: { audience: string; audienceTeamIds?: any[]; authorId: any },
  userId: string,
  teamIdStrings: string[],
  userRole: string
): boolean {
  if (isNoticeAdmin(userRole)) return true;
  if (notice.authorId.toString() === userId) return true;
  if (notice.audience === "all_staff" || notice.audience === "full_time") return true;
  if (notice.audience === "team") {
    const noticeTeamIds = (notice.audienceTeamIds || []).map((id: any) => id.toString());
    return noticeTeamIds.some((tid: string) => teamIdStrings.includes(tid));
  }
  return false;
}

/**
 * Publishes scheduled notices and archives expired ones (NB-P0-007, NB-P0-008).
 */
export class NoticeSchedulerService {
  static init() {
    console.log("⏰ NoticeSchedulerService: scheduling notice publish + expiry jobs...");

    void migrateNoticeReceiptsFromArrays().catch((err) =>
      console.error("[NoticeSchedulerService] receipt migration error:", err)
    );

    // Every 2 minutes — publish due scheduled notices
    cron.schedule("*/2 * * * *", async () => {
      try {
        await NoticeSchedulerService.publishDueNotices();
      } catch (err) {
        console.error("[NoticeSchedulerService] publishDueNotices error:", err);
      }
    });

    // Daily 05:10 UTC — archive expired notices
    cron.schedule("10 5 * * *", async () => {
      try {
        await NoticeSchedulerService.archiveExpiredNotices();
      } catch (err) {
        console.error("[NoticeSchedulerService] archiveExpiredNotices error:", err);
      }
    });

    // Daily 10:00 UTC — ack reminders for action-required notices
    cron.schedule("0 10 * * *", async () => {
      try {
        await NoticeSchedulerService.sendAckReminders();
      } catch (err) {
        console.error("[NoticeSchedulerService] sendAckReminders error:", err);
      }
    });

    // Monday 09:00 server time — weekly unread digest
    cron.schedule("0 9 * * 1", async () => {
      try {
        await NoticeSchedulerService.sendWeeklyDigests();
      } catch (err) {
        console.error("[NoticeSchedulerService] sendWeeklyDigests error:", err);
      }
    });

    // Monday 10:00 server time — purge audit logs older than 365 days
    cron.schedule("0 10 * * 1", async () => {
      try {
        await NoticeSchedulerService.purgeOldAuditLogs();
      } catch (err) {
        console.error("[NoticeSchedulerService] purgeOldAuditLogs error:", err);
      }
    });
  }

  static async publishDueNotices(): Promise<number> {
    const now = new Date();
    const due = await Notice.find({
      status: "scheduled",
      publishedAt: { $lte: now },
    }).limit(50);

    let published = 0;
    for (const notice of due) {
      notice.status = "published";
      if (!notice.publishedAt || notice.publishedAt > now) {
        notice.publishedAt = now;
      }
      await notice.save();
      published++;

      const title = notice.title;
      const content = notice.content;
      const organizationId = notice.organizationId.toString();
      const noticeId = notice._id.toString();
      const authorId = notice.authorId.toString();
      const audience = notice.audience;
      const audienceTeamIds = (notice.audienceTeamIds || []).map((id: any) => id.toString());
      const actionRequired = !!notice.actionRequired;
      const sendEmail = (notice as any).sendEmailOnPublish === true || audience === "team";

      await logNoticeAudit({
        organizationId,
        noticeId,
        actorId: authorId,
        action: "published",
        meta: { source: "scheduler" },
      });

      notifyInBackground(
        (async () => {
          const { notifyNoticePublished } = await import("./notificationService");
          let audienceUserIds: string[] = [];
          if (audience === "team" && audienceTeamIds.length > 0) {
            const teams = await Team.find({ _id: { $in: audienceTeamIds } }).lean();
            audienceUserIds = Array.from(
              new Set(teams.flatMap((t: any) => (t.members || []).map((m: any) => m.toString())))
            );
          } else {
            const users = await User.find({ organizationId }).select("_id").lean();
            audienceUserIds = users.map((u: any) => u._id.toString());
          }

          const author = (await User.findById(authorId).select("firstName lastName").lean()) as
            | { firstName: string; lastName: string }
            | null;

          await notifyNoticePublished({
            organizationId,
            noticeId,
            title,
            content,
            audienceUserIds,
            authorId,
            authorName: author ? `${author.firstName} ${author.lastName}` : "Admin",
            actionRequired,
          });
        })()
      );

      if (sendEmail) {
        void NoticeSchedulerService.sendPublishEmails({
          organizationId,
          audience,
          audienceTeamIds,
          title,
          content,
          noticeId,
        });
      }
    }

    if (published > 0) {
      console.log(`[NoticeSchedulerService] Published ${published} scheduled notice(s)`);
    }
    return published;
  }

  static async archiveExpiredNotices(): Promise<number> {
    const now = new Date();
    const expired = await Notice.find({
      status: "published",
      expiresAt: { $exists: true, $ne: null, $lte: now },
    }).limit(200);

    let count = 0;
    for (const notice of expired) {
      notice.status = "archived";
      await notice.save();
      count++;

      await logNoticeAudit({
        organizationId: notice.organizationId.toString(),
        noticeId: notice._id.toString(),
        actorId: notice.authorId.toString(),
        action: "archived",
        meta: { source: "scheduler", reason: "expired" },
      });
    }

    if (count > 0) {
      console.log(`[NoticeSchedulerService] Archived ${count} expired notice(s)`);
    }
    return count;
  }

  static async sendAckReminders(): Promise<number> {
    const now = new Date();
    const notices = await Notice.find({
      status: "published",
      actionRequired: true,
      sendAckReminders: true,
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
    }).limit(100);

    let reminded = 0;

    for (const notice of notices) {
      if (!notice.actionRequired) continue;

      const organizationId = notice.organizationId.toString();
      const noticeId = notice._id.toString();
      const audience = notice.audience;
      const audienceTeamIds = (notice.audienceTeamIds || []).map((id: any) => id.toString());

      let audienceUserIds: string[] = [];
      if (audience === "team" && audienceTeamIds.length > 0) {
        const teams = await Team.find({ _id: { $in: audienceTeamIds } }).lean();
        audienceUserIds = Array.from(
          new Set(teams.flatMap((t: any) => (t.members || []).map((m: any) => m.toString())))
        );
      } else {
        const users = await User.find({ organizationId }).select("_id").lean();
        audienceUserIds = users.map((u: any) => u._id.toString());
      }

      const ackedReceipts = await NoticeReceipt.find({
        noticeId: notice._id,
        ackAt: { $exists: true, $ne: null },
        userId: { $in: audienceUserIds },
      })
        .select("userId")
        .lean();
      const ackedSet = new Set(ackedReceipts.map((r: any) => r.userId.toString()));

      const pendingUserIds = audienceUserIds.filter(
        (uid) => !ackedSet.has(uid) && !hasReceipt(notice.acknowledgedBy, uid)
      );

      if (pendingUserIds.length === 0) continue;

      notifyInBackground(
        (async () => {
          const { notifyNoticeAckReminder } = await import("./notificationService");
          await notifyNoticeAckReminder({
            organizationId,
            noticeId,
            title: notice.title,
            userIds: pendingUserIds,
          });
        })()
      );
      reminded++;

      if (notice.publishedAt) {
        void NoticeSchedulerService.sendAckReminderEmails(notice, pendingUserIds);
      }
    }

    if (reminded > 0) {
      console.log(`[NoticeSchedulerService] Sent ack reminders for ${reminded} notice(s)`);
    }
    return reminded;
  }

  static async sendWeeklyDigests(): Promise<number> {
    const orgs = await Organization.find({}).select("_id subscription").lean();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const now = new Date();
    let sent = 0;

    for (const org of orgs) {
      if (!hasModule(org, "noticeboard")) continue;

      const users = await User.find({
        organizationId: org._id,
        email: { $exists: true, $ne: "" },
        "notificationPreferences.emailNotifications": { $ne: false },
        "notificationPreferences.noticeDigestEmail": { $ne: false },
      })
        .select("_id email firstName lastName role")
        .lean();

      if (users.length === 0) continue;

      const notices = await Notice.find({
        organizationId: org._id,
        status: "published",
        publishedAt: { $gte: sevenDaysAgo },
        $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
      })
        .select("_id title audience audienceTeamIds authorId seenBy publishedAt")
        .lean();

      if (notices.length === 0) continue;

      const noticeIds = notices.map((n) => n._id);

      const allReceipts = await NoticeReceipt.find({
        noticeId: { $in: noticeIds },
        readAt: { $exists: true, $ne: null },
      })
        .select("noticeId userId")
        .lean();

      const readByUser = new Map<string, Set<string>>();
      for (const r of allReceipts) {
        const uid = (r as any).userId.toString();
        const nid = (r as any).noticeId.toString();
        if (!readByUser.has(uid)) readByUser.set(uid, new Set());
        readByUser.get(uid)!.add(nid);
      }

      const teams = await Team.find({ organizationId: org._id }).select("members").lean();
      const userTeams = new Map<string, string[]>();
      for (const team of teams) {
        for (const member of (team as any).members || []) {
          const mid = member.toString();
          if (!userTeams.has(mid)) userTeams.set(mid, []);
          userTeams.get(mid)!.push((team as any)._id.toString());
        }
      }

      const baseUrl = getAppBaseUrl();

      for (const user of users) {
        const userId = (user as any)._id.toString();
        const teamIdStrings = userTeams.get(userId) || [];
        const readSet = readByUser.get(userId) || new Set<string>();

        const unreadNotices = notices.filter((n) => {
          if (!noticeVisibleToUserSync(n, userId, teamIdStrings, (user as any).role || "member")) {
            return false;
          }
          const nid = (n as any)._id.toString();
          if (readSet.has(nid)) return false;
          if (hasReceipt((n as any).seenBy, userId)) return false;
          return true;
        });

        if (unreadNotices.length === 0) continue;

        const listItems = unreadNotices
          .map(
            (n) =>
              `<li style="margin-bottom: 8px;"><a href="${baseUrl}/noticeboard/${(n as any)._id.toString()}" style="color: #06b6d4; text-decoration: none; font-weight: 600;">${escapeHtml((n as any).title)}</a></li>`
          )
          .join("");

        const subject = `[Noticeboard] ${unreadNotices.length} unread notice${unreadNotices.length === 1 ? "" : "s"} this week`;
        const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
            <div style="margin-bottom: 20px;">
              <span style="font-size: 20px; font-weight: 800; color: #06b6d4;">Kornest Noticeboard</span>
            </div>
            <div style="border-top: 1px solid #e2e8f0; padding-top: 20px;">
              <p style="font-size: 14px; font-weight: 600; color: #1e293b; margin: 0 0 12px 0;">Hello ${escapeHtml((user as any).firstName || "")},</p>
              <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 20px 0;">
                You have ${unreadNotices.length} unread notice${unreadNotices.length === 1 ? "" : "s"} from the past week:
              </p>
              <ul style="padding-left: 20px; margin: 0 0 24px 0;">${listItems}</ul>
              <a href="${baseUrl}/noticeboard" style="display: inline-block; background-color: #06b6d4; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px;">
                Open Noticeboard
              </a>
            </div>
          </div>
        `;

        try {
          await emailSender((user as any).email, subject, html);
          sent++;
        } catch (err) {
          console.error("[NoticeSchedulerService] digest email error:", err);
        }
      }
    }

    if (sent > 0) {
      console.log(`[NoticeSchedulerService] Sent ${sent} weekly digest email(s)`);
    }
    return sent;
  }

  static async purgeOldAuditLogs(): Promise<number> {
    const cutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const result = await NoticeAuditLog.deleteMany({ createdAt: { $lt: cutoff } });
    const count = result.deletedCount || 0;
    if (count > 0) {
      console.log(`[NoticeSchedulerService] Purged ${count} audit log(s) older than 365 days`);
    }
    return count;
  }

  private static isDaysAgo(date: Date, days: number, toleranceHours = 12): boolean {
    const targetMs = days * 24 * 60 * 60 * 1000;
    const toleranceMs = toleranceHours * 60 * 60 * 1000;
    const elapsed = Date.now() - date.getTime();
    return Math.abs(elapsed - targetMs) <= toleranceMs;
  }

  private static async sendAckReminderEmails(
    notice: InstanceType<typeof Notice>,
    pendingUserIds: string[]
  ) {
    const publishedAt = notice.publishedAt;
    if (!publishedAt) return;

    const isDay3 = NoticeSchedulerService.isDaysAgo(publishedAt, 3);
    const isDay7 = NoticeSchedulerService.isDaysAgo(publishedAt, 7);
    if (!isDay3 && !isDay7) return;

    const noticeId = notice._id.toString();
    const baseUrl = getAppBaseUrl();
    const noticeUrl = `${baseUrl}/noticeboard/${noticeId}`;
    const dayLabel = isDay7 ? "7 days" : "3 days";

    const users = await User.find({ _id: { $in: pendingUserIds } })
      .select("email firstName lastName")
      .lean();

    await Promise.all(
      users.map(async (u: any) => {
        if (!u.email) return;
        const subject = `[Noticeboard] Reminder: ${notice.title}`;
        const html = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
            <div style="margin-bottom: 20px;">
              <span style="font-size: 20px; font-weight: 800; color: #06b6d4;">Kornest Noticeboard</span>
            </div>
            <div style="border-top: 1px solid #e2e8f0; padding-top: 20px;">
              <p style="font-size: 14px; font-weight: 600; color: #1e293b; margin: 0 0 12px 0;">Hello ${u.firstName || ""},</p>
              <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 20px 0;">
                This notice was published ${dayLabel} ago and still requires your acknowledgement:
              </p>
              <div style="background-color: #f8fafc; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 18px; margin: 0 0 24px 0;">
                <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 8px 0;">${notice.title}</h3>
              </div>
              <a href="${noticeUrl}" style="display: inline-block; background-color: #06b6d4; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px;">
                Acknowledge Notice
              </a>
            </div>
          </div>
        `;
        await emailSender(u.email, subject, html);
      })
    );
  }

  private static async sendPublishEmails(options: {
    organizationId: string;
    audience: string;
    audienceTeamIds: string[];
    title: string;
    content: string;
    noticeId: string;
  }) {
    try {
      let targetUsers: any[] = [];
      if (options.audience === "team" && options.audienceTeamIds.length > 0) {
        const teams = await Team.find({ _id: { $in: options.audienceTeamIds } }).lean();
        const memberIds = Array.from(
          new Set(teams.flatMap((t: any) => (t.members || []).map((m: any) => m.toString())))
        );
        targetUsers = await User.find({ _id: { $in: memberIds } })
          .select("email firstName lastName")
          .lean();
      } else {
        targetUsers = await User.find({ organizationId: options.organizationId })
          .select("email firstName lastName")
          .lean();
      }

      const baseUrl = getAppBaseUrl();
      const noticeUrl = `${baseUrl}/noticeboard/${options.noticeId}`;
      const formattedContentHtml = formatNoticeContentForEmail(options.content);

      await Promise.all(
        targetUsers.map(async (u: any) => {
          if (!u.email) return;
          const subject = `[Noticeboard] ${options.title}`;
          const html = `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
              <div style="margin-bottom: 20px;">
                <span style="font-size: 20px; font-weight: 800; color: #06b6d4;">Kornest Noticeboard</span>
              </div>
              <div style="border-top: 1px solid #e2e8f0; padding-top: 20px;">
                <p style="font-size: 14px; font-weight: 600; color: #1e293b; margin: 0 0 12px 0;">Hello ${u.firstName || ""},</p>
                <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 20px 0;">
                  A new announcement has been published to the notice board:
                </p>
                <div style="background-color: #f8fafc; border-left: 4px solid #06b6d4; border-radius: 8px; padding: 18px; margin: 0 0 24px 0;">
                  <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 8px 0;">${escapeHtml(options.title)}</h3>
                  ${formattedContentHtml}
                </div>
                <a href="${noticeUrl}" style="display: inline-block; background-color: #06b6d4; color: #ffffff; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px;">
                  Open Noticeboard
                </a>
              </div>
            </div>
          `;
          await emailSender(u.email, subject, html);
        })
      );
    } catch (err) {
      console.error("[NoticeSchedulerService] email error:", err);
    }
  }
}
