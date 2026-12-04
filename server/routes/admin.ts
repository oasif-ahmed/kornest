import { RequestHandler } from "express";
import { User, Organization, Task, Meeting, Message, OrgActivityLog, Channel } from "../models";
import { actorDisplayName, logOrgActivity } from "../lib/orgActivityLog";
import { requireOrgAdmin } from "../lib/orgAdminAuth";

// Get all users in the organization
export const handleGetUsers: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const users = await (User as any).find({ organizationId: ctx.organizationId }).lean();
    res.json({
      users: users.map((u: any) => ({
        id: u._id.toString(),
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        role: u.role,
        emailVerified: u.emailVerified,
        twoFactorEnabled: u.twoFactorEnabled,
        createdAt: u.createdAt,
        status: u.organizationId ? "active" : "pending",
      })),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
};

// Add new user (Placeholder — use invitations)
export const handleAddUser: RequestHandler = async (req, res) => {
  const ctx = await requireOrgAdmin(req, res);
  if (!ctx) return;
  res.status(400).json({ error: "Use invitations to add users to your organization" });
};

// Update user role
export const handleUpdateUserRole: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const { userId } = req.params;
    const { role } = req.body;

    if (role !== "admin" && role !== "member") {
      return res.status(400).json({ error: "Invalid role" });
    }

    const targetUser = await (User as any).findOne({ _id: userId, organizationId: ctx.organizationId });
    if (!targetUser) return res.status(404).json({ error: "User not found in your organization" });
    if (targetUser.role === "owner") return res.status(403).json({ error: "Cannot change owner role" });

    const previousRole = targetUser.role;
    targetUser.role = role;
    await targetUser.save();

    void logOrgActivity({
      organizationId: ctx.organizationId,
      action: "role_changed",
      actorUserId: ctx.userId,
      actorName: ctx.userName,
      targetUserId: targetUser._id,
      targetEmail: targetUser.email,
      details: { from: previousRole, to: role },
      source: "user",
    });

    res.json({ success: true, user: targetUser });
  } catch (error) {
    res.status(500).json({ error: "Failed to update user role" });
  }
};

// Update user status
export const handleUpdateUserStatus: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const { userId } = req.params;
    const { status } = req.body;

    const targetUser = await (User as any).findOne({ _id: userId, organizationId: ctx.organizationId });
    if (!targetUser) return res.status(404).json({ error: "User not found in your organization" });
    if (targetUser.role === "owner") return res.status(403).json({ error: "Cannot modify owner status" });

    res.json({ success: true, message: `User status changed to ${status} (simulated)` });
  } catch (error) {
    res.status(500).json({ error: "Failed to update user status" });
  }
};

// Delete user (Remove from organization)
export const handleDeleteUser: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const { userId } = req.params;
    const targetUser = await (User as any).findOne({ _id: userId, organizationId: ctx.organizationId });
    if (!targetUser) return res.status(404).json({ error: "User not found in your organization" });
    if (targetUser.role === "owner") return res.status(403).json({ error: "Cannot remove owner" });

    const removedEmail = targetUser.email;
    const removedName = actorDisplayName(targetUser);

    targetUser.organizationId = undefined;
    targetUser.role = "member";
    await targetUser.save();

    void logOrgActivity({
      organizationId: ctx.organizationId,
      action: "member_removed",
      actorUserId: ctx.userId,
      actorName: ctx.userName,
      targetUserId: targetUser._id,
      targetEmail: removedEmail,
      details: { memberName: removedName },
      source: "user",
    });

    res.json({ success: true, message: "User removed from organization" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete user" });
  }
};

// Get email settings
export const handleGetEmailSettings: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const org = await (Organization as any).findById(ctx.organizationId).select("emailSettings").lean();
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const settings = org.emailSettings || {};

    const maskedSettings = {
      ...settings,
      smtpPassword: settings.smtpPassword ? "••••••••" : "",
      sendgridApiKey: settings.sendgridApiKey ? "SG.••••••••" : "",
      mailgunApiKey: settings.mailgunApiKey ? "key-••••••••" : "",
      sesSecretKey: settings.sesSecretKey ? "••••••••" : "",
    };

    res.json({ settings: maskedSettings });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch email settings" });
  }
};

// Update email settings
export const handleUpdateEmailSettings: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const data = req.body;
    const org = await (Organization as any).findById(ctx.organizationId);
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const oldSettings = org.emailSettings || {};
    const newSettings = {
      ...oldSettings,
      ...data,
      smtpPassword: data.smtpPassword?.includes("••") ? oldSettings.smtpPassword : data.smtpPassword || oldSettings.smtpPassword,
      sendgridApiKey: data.sendgridApiKey?.includes("••") ? oldSettings.sendgridApiKey : data.sendgridApiKey || oldSettings.sendgridApiKey,
      mailgunApiKey: data.mailgunApiKey?.includes("••") ? oldSettings.mailgunApiKey : data.mailgunApiKey || oldSettings.mailgunApiKey,
      sesSecretKey: data.sesSecretKey?.includes("••") ? oldSettings.sesSecretKey : data.sesSecretKey || oldSettings.sesSecretKey,
    };

    org.emailSettings = newSettings;
    await org.save();

    res.json({ success: true, message: "Email settings saved successfully" });
  } catch (error) {
    res.status(500).json({ error: "Failed to update email settings" });
  }
};

// Send test email
export const handleSendTestEmail: RequestHandler = async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email address is required" });

  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const org = await (Organization as any)
      .findById(ctx.organizationId)
      .select("emailSettings name")
      .lean();

    console.log(
      `[Test Email] Would send to ${email} using ${org?.emailSettings?.provider || "default"} from ${org?.name}`
    );

    res.json({
      success: true,
      message: `Test email sent to ${email}`,
      note: "Email service integration would happen here using the provided settings.",
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to send test email" });
  }
};

// Get system stats scoped by organization
export const handleGetStats: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const channelIds = await (Channel as any)
      .find({ organizationId: ctx.organizationId })
      .distinct("_id");

    const [totalUsers, activeUsers, totalTasks, completedTasks, totalMeetings, totalMessages] =
      await Promise.all([
        (User as any).countDocuments({ organizationId: ctx.organizationId }),
        (User as any).countDocuments({ organizationId: ctx.organizationId }),
        (Task as any).countDocuments({ organizationId: ctx.organizationId }),
        (Task as any).countDocuments({ organizationId: ctx.organizationId, status: "done" }),
        (Meeting as any).countDocuments({ organizationId: ctx.organizationId }),
        (Message as any).countDocuments({ channelId: { $in: channelIds } }),
      ]);

    res.json({
      stats: {
        totalUsers,
        activeUsers,
        totalTasks,
        completedTasks,
        totalMeetings,
        totalMessages,
        storageUsed: "N/A",
        lastBackup: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Stats error:", error);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
};

/** GET /api/admin/activity — org user activity for current organization */
export const handleGetAdminActivity: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgAdmin(req, res);
    if (!ctx) return;

    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "50"), 10) || 50));
    const action = (req.query.action as string) || "";
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { organizationId: ctx.organizationId };
    if (action && action !== "all") {
      if (action.endsWith("_") || action === "sprint" || action === "task" || action === "agile") {
        const prefix =
          action === "sprint" || action === "task" || action === "agile"
            ? `${action}_`
            : action;
        filter.action = { $regex: `^${prefix}` };
      } else {
        filter.action = action;
      }
    }

    const [logs, total] = await Promise.all([
      (OrgActivityLog as any).find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      (OrgActivityLog as any).countDocuments(filter),
    ]);

    res.json({
      activity: logs.map((l: any) => ({
        id: l._id.toString(),
        action: l.action,
        actorEmail: l.actorEmail || null,
        actorName: l.actorName || null,
        targetEmail: l.targetEmail || null,
        details: l.details,
        source: l.source || "user",
        createdAt: l.createdAt,
      })),
      total,
      page,
      limit,
    });
  } catch (error) {
    console.error("Admin activity error:", error);
    res.status(500).json({ error: "Failed to fetch activity" });
  }
};
