import { RequestHandler } from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import { z } from "zod";
import { User, Organization, PlatformSettings, PlatformAuditLog, OrgActivityLog } from "../models";
import { PlatformAdmin } from "../models/PlatformAdmin";
import {
  PlanId,
  MAX_TRIAL_LENGTH_DAYS,
  MIN_TRIAL_LENGTH_DAYS,
  TRIAL_LENGTH_DAYS,
} from "../constants/plans";
import {
  applyPlanToOrganization,
  ensureOrganizationBilling,
  formatBillingResponse,
  syncOrganizationSeatCount,
} from "../lib/orgSubscription";
import { cancelAllStripeSubscriptionsForOrg, updateStripeSubscriptionPlanForOrg } from "../lib/stripeBilling";
import { getOrgStripeBillingSummary, getStripeBillingMetrics } from "../lib/stripeMrr";
import {
  generatePlatformAdminToken,
  hashPlatformAdminPassword,
  requirePlatformAdmin,
  toPlatformAdminResponse,
  verifyPlatformAdminPassword,
} from "../lib/platformAuth";
import { getStripe, isStripeConfigured } from "../lib/stripe";
import { PLATFORM_TOGGLEABLE_NAV_ROUTES } from "../../shared/platformNavModules";
import { resolveOwnersForOrganizations } from "../lib/platformOrgOwner";
import { clampTrialLengthDays } from "../lib/platformTrialSettings";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const planSchema = z.enum(["starter", "team", "business", "enterprise"]);

const statusSchema = z.enum(["trialing", "active", "past_due", "canceled"]);

const platformAdminRoleSchema = z.enum(["owner", "admin", "viewer"]);

const createPlatformAdminSchema = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  email: z.string().email(),
  role: platformAdminRoleSchema.default("admin"),
  // Optional override; empty/short values are ignored so autofill can't break create.
  password: z.string().optional(),
});

const updatePlatformAdminSchema = z.object({
  firstName: z.string().trim().min(1).optional(),
  lastName: z.string().trim().min(1).optional(),
  role: platformAdminRoleSchema.optional(),
  isActive: z.boolean().optional(),
});

const changePlatformAdminPasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const updatePlatformMeSchema = z.object({
  firstName: z.string().trim().min(1).optional(),
  lastName: z.string().trim().min(1).optional(),
});

function getPlatformRole(admin: any): "owner" | "admin" | "viewer" {
  return platformAdminRoleSchema.safeParse(admin?.role).success ? admin.role : "owner";
}

function canManagePlatformAdmins(admin: any) {
  return getPlatformRole(admin) === "owner";
}

async function requirePlatformOwner(req: any, res: any) {
  const admin = await requirePlatformAdmin(req, res);
  if (!admin) return null;
  if (!canManagePlatformAdmins(admin)) {
    res.status(403).json({ error: "Only platform owners can manage platform users" });
    return null;
  }
  return admin;
}

async function requirePlatformOperator(req: any, res: any) {
  const admin = await requirePlatformAdmin(req, res);
  if (!admin) return null;
  if (!["owner", "admin"].includes(getPlatformRole(admin))) {
    res.status(403).json({ error: "Your platform role is read-only" });
    return null;
  }
  return admin;
}

function generateTemporaryPassword() {
  return `Kornest-${crypto.randomBytes(6).toString("base64url")}`;
}

async function ensureLegacyPlatformAdminRoles() {
  await PlatformAdmin.updateMany(
    {
      $or: [{ role: { $exists: false } }, { role: null }, { role: "" }],
    },
    { $set: { role: "owner" } }
  );
}

function ownerMatchFilter(excludeId?: any) {
  return {
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    isActive: { $ne: false },
    // Legacy rows created before roles existed have no role field but act as owners.
    $or: [{ role: "owner" }, { role: { $exists: false } }, { role: null }, { role: "" }],
  };
}

async function assertOwnerSafety(targetAdmin: any, changes: { role?: string; isActive?: boolean }) {
  const isOwner = getPlatformRole(targetAdmin) === "owner";
  const removesOwnerRole = changes.role !== undefined && changes.role !== "owner";
  const deactivatesOwner = changes.isActive === false;

  if (!isOwner || (!removesOwnerRole && !deactivatesOwner)) return;

  await ensureLegacyPlatformAdminRoles();

  const otherOwnerCount = await PlatformAdmin.countDocuments(
    ownerMatchFilter(targetAdmin._id)
  );

  if (otherOwnerCount === 0) {
    throw new Error("At least one active platform owner is required");
  }
}

function formatOrgDetailResponse(
  org: any,
  extras: {
    ownerEmail?: string;
    memberCount: number;
    stripeBilling?: Awaited<ReturnType<typeof getOrgStripeBillingSummary>>;
  }
) {
  const billing = formatBillingResponse(org);
  return {
    id: org._id?.toString() ?? org.id,
    name: org.name,
    createdAt: org.createdAt,
    ownerEmail: extras.ownerEmail,
    memberCount: extras.memberCount,
    subscription: billing.subscription,
    usage: billing.usage,
    stripeBilling: extras.stripeBilling ?? null,
    adminNotes: org.adminNotes ?? "",
  };
}

export const handlePlatformLogin: RequestHandler = async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();
    const dbName = mongoose.connection.name || "(unknown)";
    const dbHost = mongoose.connection.host || "(unknown)";

    const admin = await PlatformAdmin.findOne({ email });

    if (!admin || !admin.isActive) {
      console.warn("[platform] login denied: admin missing or inactive", {
        email,
        found: !!admin,
        isActive: admin?.isActive,
        dbHost,
        dbName,
      });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const match = await verifyPlatformAdminPassword(data.password, admin.password);
    if (!match) {
      console.warn("[platform] login denied: password mismatch", {
        email,
        dbHost,
        dbName,
        hashPrefix: typeof admin.password === "string" ? admin.password.slice(0, 7) : "none",
      });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    console.info("[platform] login ok", { email, dbHost, dbName });

    admin.lastLoginAt = new Date();
    await admin.save();

    const adminId = admin._id.toString();
    const token = generatePlatformAdminToken(adminId);

    res.json({
      admin: toPlatformAdminResponse(admin),
      token,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid login payload" });
    }
    console.error("[platform] login error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetPlatformMe: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;
    res.json(toPlatformAdminResponse(admin));
  } catch (error) {
    console.error("[platform] me error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleUpdatePlatformMe: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const data = updatePlatformMeSchema.parse(req.body);
    const $set: Record<string, unknown> = {};
    if (data.firstName !== undefined) $set.firstName = data.firstName;
    if (data.lastName !== undefined) $set.lastName = data.lastName;

    if (Object.keys($set).length === 0) {
      return res.json(toPlatformAdminResponse(admin));
    }

    await PlatformAdmin.collection.updateOne({ _id: admin._id }, { $set });
    const refreshed = await PlatformAdmin.findById(admin._id).lean();
    if (!refreshed) {
      return res.status(404).json({ error: "Platform user not found" });
    }

    res.json(toPlatformAdminResponse(refreshed));
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid profile payload" });
    }
    console.error("[platform] update me error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleListPlatformAdmins: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    await ensureLegacyPlatformAdminRoles();

    const admins = await PlatformAdmin.find()
      .select("-password")
      .sort({ createdAt: 1, email: 1 })
      .lean();

    res.json({
      admins: admins.map((item) => toPlatformAdminResponse(item)),
      total: admins.length,
    });
  } catch (error) {
    console.error("[platform] list admins error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleCreatePlatformAdmin: RequestHandler = async (req, res) => {
  try {
    const requester = await requirePlatformOwner(req, res);
    if (!requester) return;

    const data = createPlatformAdminSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();
    const existing = await PlatformAdmin.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ error: "A platform user with this email already exists" });
    }

    const providedPassword = data.password?.trim();
    const temporaryPassword =
      providedPassword && providedPassword.length >= 8
        ? providedPassword
        : generateTemporaryPassword();
    const passwordHash = await hashPlatformAdminPassword(temporaryPassword);
    const admin = await PlatformAdmin.create({
      email,
      password: passwordHash,
      firstName: data.firstName,
      lastName: data.lastName,
      role: data.role,
      isActive: true,
    });

    res.status(201).json({
      admin: toPlatformAdminResponse(admin),
      temporaryPassword,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstIssue = error.issues[0];
      return res.status(400).json({
        error: firstIssue?.message
          ? `Invalid platform user payload: ${firstIssue.path.join(".")} ${firstIssue.message}`
          : "Invalid platform user payload",
      });
    }
    console.error("[platform] create admin error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleUpdatePlatformAdmin: RequestHandler = async (req, res) => {
  try {
    const requester = await requirePlatformOwner(req, res);
    if (!requester) return;

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid platform user id" });
    }

    const data = updatePlatformAdminSchema.parse(req.body);
    const targetAdmin = await PlatformAdmin.findById(id);
    if (!targetAdmin) {
      return res.status(404).json({ error: "Platform user not found" });
    }

    try {
      await assertOwnerSafety(targetAdmin, data);
    } catch (safetyError) {
      return res.status(400).json({
        error: safetyError instanceof Error ? safetyError.message : "Invalid platform user update",
      });
    }

    const $set: Record<string, unknown> = {};
    if (data.firstName !== undefined) $set.firstName = data.firstName;
    if (data.lastName !== undefined) $set.lastName = data.lastName;
    if (data.role !== undefined) $set.role = data.role;
    if (data.isActive !== undefined) $set.isActive = data.isActive;

    if (Object.keys($set).length === 0) {
      return res.json({ admin: toPlatformAdminResponse(targetAdmin) });
    }

    // Use $set via collection so role persists even if an older cached schema omitted the path.
    await PlatformAdmin.collection.updateOne(
      { _id: targetAdmin._id },
      { $set }
    );

    const refreshed = await PlatformAdmin.findById(id).lean();
    if (!refreshed) {
      return res.status(404).json({ error: "Platform user not found after update" });
    }

    res.json({ admin: toPlatformAdminResponse(refreshed) });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid platform user payload" });
    }
    console.error("[platform] update admin error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleResetPlatformAdminPassword: RequestHandler = async (req, res) => {
  try {
    const requester = await requirePlatformOwner(req, res);
    if (!requester) return;

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid platform user id" });
    }

    const targetAdmin = await PlatformAdmin.findById(id);
    if (!targetAdmin) {
      return res.status(404).json({ error: "Platform user not found" });
    }
    if (targetAdmin.isActive === false) {
      return res.status(400).json({ error: "Reactivate this user before resetting their password" });
    }

    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await hashPlatformAdminPassword(temporaryPassword);

    await PlatformAdmin.collection.updateOne(
      { _id: targetAdmin._id },
      { $set: { password: passwordHash } }
    );

    const refreshed = await PlatformAdmin.findById(id).lean();
    if (!refreshed) {
      return res.status(404).json({ error: "Platform user not found after password reset" });
    }

    res.json({
      admin: toPlatformAdminResponse(refreshed),
      temporaryPassword,
    });
  } catch (error) {
    console.error("[platform] reset admin password error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleChangePlatformAdminPassword: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const data = changePlatformAdminPasswordSchema.parse(req.body);
    const targetAdmin = await PlatformAdmin.findById(admin._id);
    if (!targetAdmin || targetAdmin.isActive === false) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const matches = await verifyPlatformAdminPassword(data.currentPassword, targetAdmin.password);
    if (!matches) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const passwordHash = await hashPlatformAdminPassword(data.newPassword);
    await PlatformAdmin.collection.updateOne(
      { _id: targetAdmin._id },
      { $set: { password: passwordHash } }
    );

    res.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid password payload" });
    }
    console.error("[platform] change admin password error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetOverview: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const totalOrgs = await Organization.countDocuments();

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const signupsLast7Days = await Organization.countDocuments({
      createdAt: { $gte: sevenDaysAgo },
    });
    const signupsLast30Days = await Organization.countDocuments({
      createdAt: { $gte: thirtyDaysAgo },
    });

    const [storageAgg, planAgg, statusAgg, signupsByDayRaw, recentOrgs, stripeMetrics, paidOrgCount] =
      await Promise.all([
      Organization.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: { $ifNull: ["$usage.storageUsedBytes", 0] } },
          },
        },
      ]),
      Organization.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$subscription.plan", "starter"] },
            count: { $sum: 1 },
          },
        },
      ]),
      Organization.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$subscription.status", "active"] },
            count: { $sum: 1 },
          },
        },
      ]),
      Organization.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Organization.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .select("name subscription.plan createdAt ownerId")
        .lean(),
      getStripeBillingMetrics(),
      Organization.countDocuments({
        "subscription.stripeSubscriptionId": { $exists: true, $ne: null },
        "subscription.plan": { $in: ["team", "business"] },
      }),
    ]);

    const planCounts = { starter: 0, team: 0, business: 0, enterprise: 0 };
    for (const row of planAgg) {
      const key = row._id as keyof typeof planCounts;
      if (key in planCounts) planCounts[key] = row.count;
    }

    const statusCounts = { trialing: 0, active: 0, past_due: 0, canceled: 0 };
    for (const row of statusAgg) {
      const key = row._id as keyof typeof statusCounts;
      if (key in statusCounts) statusCounts[key] = row.count;
    }

    const signupsByDay = signupsByDayRaw.map((row: any) => ({
      date: row._id,
      count: row.count,
    }));

    const recentSignups = await resolveOwnersForOrganizations(recentOrgs as any[]);

    res.json({
      totalOrgs,
      signupsLast7Days,
      signupsLast30Days,
      totalStorageUsedBytes: storageAgg[0]?.total ?? 0,
      planCounts,
      statusCounts,
      signupsByDay,
      recentOrgs: recentSignups,
      billing: {
        stripeConnected: stripeMetrics.connected,
        mrrCents: stripeMetrics.mrrCents,
        mrrCurrency: stripeMetrics.currency,
        activeStripeSubscriptions: stripeMetrics.activeSubscriptions,
        cancelingStripeSubscriptions: stripeMetrics.cancelingSubscriptions,
        orgsWithStripeSubscription: paidOrgCount,
      },
    });
  } catch (error) {
    console.error("[platform] overview error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetOrgs: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const search = req.query.search as string;
    const plan = req.query.plan as string;
    const status = req.query.status as string;
    const trialFilter = req.query.trialFilter as string;
    const hasStripeSub = req.query.hasStripeSub as string;
    const storageOver90 = req.query.storageOver90 as string;
    const seatOverLimit = req.query.seatOverLimit as string;
    const sortBy = (req.query.sortBy as string) || "createdAt";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

    const now = new Date();
    const query: Record<string, any> = {};

    if (search) {
      query.name = { $regex: search, $options: "i" };
    }
    if (plan && plan !== "all") {
      query["subscription.plan"] = plan;
    }
    if (status && status !== "all") {
      query["subscription.status"] = status;
    }

    if (trialFilter && trialFilter !== "all") {
      query["subscription.status"] = "trialing";
      const days = trialFilter === "expiring-7d" ? 7 : trialFilter === "expiring-14d" ? 14 : 30;
      const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      query["subscription.trialEndsAt"] = { $gt: now, $lte: futureDate };
    }

    if (hasStripeSub === "yes") {
      query["subscription.stripeSubscriptionId"] = { $exists: true, $ne: null };
    } else if (hasStripeSub === "no") {
      query["subscription.stripeSubscriptionId"] = { $in: [null, ""] };
    }

    const exprs = [];
    if (storageOver90 === "yes") {
      exprs.push({
        $gt: [
          "$usage.storageUsedBytes",
          { $multiply: [0.9, { $ifNull: ["$subscription.limits.storageBytes", 0] }] }
        ]
      });
    }
    if (seatOverLimit === "yes") {
      exprs.push({
        $gt: ["$usage.seatCount", { $ifNull: ["$subscription.seatLimit", 0] }]
      });
    }

    if (exprs.length > 0) {
      if (exprs.length === 1) {
        query.$expr = exprs[0];
      } else {
        query.$and = exprs.map((e) => ({ $expr: e }));
      }
    }

    const total = await Organization.countDocuments(query);

    const sortQuery: Record<string, any> = {};
    if (sortBy === "storageUsed") {
      sortQuery["usage.storageUsedBytes"] = sortOrder;
    } else if (sortBy === "trialEndsAt") {
      sortQuery["subscription.trialEndsAt"] = sortOrder;
    } else if (sortBy === "plan") {
      sortQuery["subscription.plan"] = sortOrder;
    } else {
      sortQuery["createdAt"] = sortOrder;
    }

    const orgs = await Organization.find(query)
      .sort(sortQuery)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    res.json({
      total,
      page,
      limit,
      orgs: orgs.map((o: any) => ({
        id: o._id.toString(),
        name: o.name,
        plan: o.subscription?.plan || "starter",
        status: o.subscription?.status || "active",
        seatCount: o.usage?.seatCount || 1,
        seatLimit: o.subscription?.seatLimit || 0,
        storageUsedBytes: o.usage?.storageUsedBytes || 0,
        storageLimitBytes: o.subscription?.limits?.storageBytes || 0,
        trialEndsAt: o.subscription?.trialEndsAt,
        createdAt: o.createdAt,
      })),
    });
  } catch (error) {
    console.error("[platform] orgs error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetOrgDetail: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid organization ID" });
    }

    const org = await Organization.findById(id);
    if (!org) return res.status(404).json({ error: "Organization not found" });

    await ensureOrganizationBilling(org);
    await syncOrganizationSeatCount(org._id);

    const refreshed = await Organization.findById(id).lean();
    if (!refreshed) return res.status(404).json({ error: "Organization not found" });

    let ownerEmail: string | undefined;
    if (refreshed.ownerId) {
      const owner = await User.findById(refreshed.ownerId).lean();
      if (owner) ownerEmail = owner.email;
    }

    const memberCount = await User.countDocuments({ organizationId: refreshed._id });
    const stripeBilling = await getOrgStripeBillingSummary(refreshed);

    res.json(formatOrgDetailResponse(refreshed, { ownerEmail, memberCount, stripeBilling }));
  } catch (error) {
    console.error("[platform] org detail error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleChangePlan: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformOperator(req, res);
    if (!admin) return;

    const { id } = req.params;
    const parsed = planSchema.safeParse(req.body?.plan);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid plan" });
    }

    const org = await Organization.findById(id);
    if (!org) return res.status(404).json({ error: "Organization not found" });

    await ensureOrganizationBilling(org);
    const oldPlan = org.subscription.plan;
    const newPlan = parsed.data as PlanId;

    applyPlanToOrganization(org, newPlan);

    try {
      if (newPlan === "starter") {
        org.subscription.status = "active";
        org.subscription.trialEndsAt = undefined;
        await cancelAllStripeSubscriptionsForOrg(org);
      } else if (
        (newPlan === "team" || newPlan === "business") &&
        org.subscription.stripeSubscriptionId &&
        isStripeConfigured()
      ) {
        await updateStripeSubscriptionPlanForOrg(org, newPlan);
      }
    } catch (stripeErr) {
      applyPlanToOrganization(org, oldPlan as PlanId);
      console.error("[platform] stripe plan sync failed:", stripeErr);
      const message =
        stripeErr instanceof Error ? stripeErr.message : "Stripe update failed";
      return res.status(502).json({
        error: `Could not update Stripe subscription: ${message}`,
      });
    }

    await org.save();

    await PlatformAuditLog.create({
      organizationId: org._id,
      adminId: admin._id || admin.id,
      adminEmail: admin.email,
      action: "change_plan",
      details: { oldPlan, newPlan },
    });

    await syncOrganizationSeatCount(org._id);
    const refreshed = await Organization.findById(id).lean();
    const memberCount = await User.countDocuments({ organizationId: org._id });

    res.json({
      success: true,
      organization: formatOrgDetailResponse(refreshed, {
        memberCount,
        stripeBilling: await getOrgStripeBillingSummary(refreshed),
      }),
    });
  } catch (error) {
    console.error("[platform] change plan error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleChangeStatus: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformOperator(req, res);
    if (!admin) return;

    const { id } = req.params;
    const parsed = statusSchema.safeParse(req.body?.status);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const org = await Organization.findById(id);
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const oldStatus = org.subscription.status;
    const newStatus = parsed.data;
    org.subscription.status = newStatus;
    await org.save();

    await PlatformAuditLog.create({
      organizationId: org._id,
      adminId: admin._id || admin.id,
      adminEmail: admin.email,
      action: "change_status",
      details: { oldStatus, newStatus },
    });

    res.json({ success: true });
  } catch (error) {
    console.error("[platform] change status error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleExtendTrial: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformOperator(req, res);
    if (!admin) return;

    const { id } = req.params;
    const { trialEndsAt } = req.body;
    if (!trialEndsAt) return res.status(400).json({ error: "trialEndsAt is required" });

    const trialDate = new Date(trialEndsAt);
    if (Number.isNaN(trialDate.getTime())) {
      return res.status(400).json({ error: "Invalid trialEndsAt date" });
    }
    const org = await Organization.findById(id);
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const oldTrialEndsAt = org.subscription.trialEndsAt;
    const oldStatus = org.subscription.status;
    org.subscription.trialEndsAt = trialDate;
    org.subscription.status = "trialing";
    await org.save();

    await PlatformAuditLog.create({
      organizationId: org._id,
      adminId: admin._id || admin.id,
      adminEmail: admin.email,
      action: "extend_trial",
      details: { oldTrialEndsAt, newTrialEndsAt: trialDate, oldStatus, newStatus: "trialing" },
    });

    res.json({ success: true });
  } catch (error) {
    console.error("[platform] extend trial error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetBillingOverview: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const stripeMetrics = await getStripeBillingMetrics();
    
    let invoicesByMonth: any[] = [];
    let revenueByPlan: any[] = [];
    let failedPayments = 0;

    if (isStripeConfigured()) {
      const stripe = getStripe();
      
      const invoices = await stripe.invoices.list({ limit: 100 });
      failedPayments = invoices.data.filter(inv => inv.status === 'uncollectible' || (inv.status === 'open' && inv.attempted)).length;

      const monthlyData: Record<string, { amountCents: number, count: number }> = {};
      for (const inv of invoices.data) {
        if (inv.status === 'paid' && inv.amount_paid > 0) {
          const date = new Date(inv.created * 1000);
          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          if (!monthlyData[monthKey]) monthlyData[monthKey] = { amountCents: 0, count: 0 };
          monthlyData[monthKey].amountCents += inv.amount_paid;
          monthlyData[monthKey].count += 1;
        }
      }
      invoicesByMonth = Object.entries(monthlyData)
        .map(([month, data]) => ({ month, ...data }))
        .sort((a, b) => a.month.localeCompare(b.month));
      
      const subs = await stripe.subscriptions.list({ status: 'active', limit: 100 });
      const planRevenue: Record<string, number> = {};
      for (const sub of subs.data) {
        for (const item of sub.items.data) {
          const price = item.price;
          if (!price?.unit_amount) continue;
          
          let planName = 'unknown';
          const lookupStr = (price.nickname || '').toLowerCase() + (price.lookup_key || '').toLowerCase();
          if (lookupStr.includes('team')) planName = 'team';
          else if (lookupStr.includes('business')) planName = 'business';
          else if (lookupStr.includes('starter')) planName = 'starter';
          else if (lookupStr.includes('enterprise')) planName = 'enterprise';
          else planName = 'other';

          const interval = price.recurring?.interval;
          const total = price.unit_amount * (item.quantity ?? 1);
          let mrr = total;
          if (interval === 'year') mrr = Math.round(total / 12);
          else if (interval === 'week') mrr = Math.round(total * (52 / 12));
          else if (interval === 'day') mrr = Math.round(total * 30);
          
          if (!planRevenue[planName]) planRevenue[planName] = 0;
          planRevenue[planName] += mrr;
        }
      }
      revenueByPlan = Object.entries(planRevenue).map(([plan, mrrCents]) => ({ plan, mrrCents }));
    }

    res.json({
      mrrCents: stripeMetrics.mrrCents,
      activeSubscriptions: stripeMetrics.activeSubscriptions,
      cancelingSubscriptions: stripeMetrics.cancelingSubscriptions,
      failedPayments,
      invoicesByMonth,
      revenueByPlan
    });
  } catch (error) {
    console.error("[platform] billing overview error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetBillingInvoices: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    if (!isStripeConfigured()) {
      return res.json({ invoices: [], hasMore: false });
    }

    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const startingAfter = req.query.startingAfter as string | undefined;

    const stripe = getStripe();
    const page = await stripe.invoices.list({
      limit,
      starting_after: startingAfter,
    });

    const customerIds = Array.from(new Set(page.data.map(i => i.customer).filter(Boolean))) as string[];
    const orgs = await Organization.find({ "subscription.stripeCustomerId": { $in: customerIds } })
      .select("name subscription.stripeCustomerId")
      .lean();
      
    const orgMap = new Map();
    for (const o of orgs) {
      if (o.subscription?.stripeCustomerId) {
        orgMap.set(o.subscription.stripeCustomerId, { id: o._id.toString(), name: o.name });
      }
    }

    const invoices = page.data.map(inv => ({
      id: inv.id,
      amountCents: inv.amount_paid || inv.amount_due,
      currency: inv.currency,
      status: inv.status,
      created: inv.created,
      pdfUrl: inv.invoice_pdf,
      customerEmail: inv.customer_email,
      orgName: orgMap.get(inv.customer)?.name || "Unknown Org",
      orgId: orgMap.get(inv.customer)?.id || null,
    }));

    res.json({
      invoices,
      hasMore: page.has_more,
      lastId: page.data.length ? page.data[page.data.length - 1].id : null,
    });
  } catch (error) {
    console.error("[platform] billing invoices error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetTrials: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const filter = (req.query.filter as string) || "all";
    const now = new Date();
    
    let query: any = {};
    if (filter === "expiring") {
      const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      query["subscription.status"] = "trialing";
      query["subscription.trialEndsAt"] = { $gt: now, $lte: sevenDaysFromNow };
    } else if (filter === "grace") {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      query["subscription.trialEndsAt"] = { $gte: sevenDaysAgo, $lte: now };
    } else {
      query["subscription.status"] = "trialing";
    }

    const orgs = await Organization.find(query)
      .select("name subscription.status subscription.trialEndsAt createdAt")
      .sort({ "subscription.trialEndsAt": 1 })
      .lean();

    const allTrials = await Organization.find({ "subscription.status": "trialing", "subscription.trialEndsAt": { $gt: now } })
      .select("subscription.trialEndsAt")
      .lean();

    const expiringByWeek = [
      { week: "Week 1", count: 0 },
      { week: "Week 2", count: 0 },
      { week: "Week 3", count: 0 },
      { week: "Week 4", count: 0 },
      { week: "Later", count: 0 },
    ];

    allTrials.forEach(org => {
      if (!org.subscription?.trialEndsAt) return;
      const daysLeft = Math.floor((org.subscription.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft <= 7) expiringByWeek[0].count++;
      else if (daysLeft <= 14) expiringByWeek[1].count++;
      else if (daysLeft <= 21) expiringByWeek[2].count++;
      else if (daysLeft <= 28) expiringByWeek[3].count++;
      else expiringByWeek[4].count++;
    });

    const graceCount = await Organization.countDocuments({
      "subscription.status": "trialing",
      "subscription.trialEndsAt": { $exists: true, $ne: null, $lte: now },
    });

    res.json({
      orgs: orgs.map((o: any) => ({
        id: o._id.toString(),
        name: o.name,
        status: o.subscription?.status,
        trialEndsAt: o.subscription?.trialEndsAt,
        createdAt: o.createdAt,
      })),
      expiringByWeek,
      summary: {
        activeTrials: allTrials.length,
        expiringWithin7Days: expiringByWeek[0].count,
        expiring8to14Days: expiringByWeek[1].count,
        gracePeriod: graceCount,
      },
    });
  } catch (error) {
    console.error("[platform] trials error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

function toPlatformSettingsResponse(settings: {
  hiddenNavRoutes?: string[];
  trialLengthDays?: number;
} | null) {
  return {
    hiddenNavRoutes: settings?.hiddenNavRoutes ?? [],
    trialLengthDays: clampTrialLengthDays(
      settings?.trialLengthDays ?? TRIAL_LENGTH_DAYS
    ),
  };
}

export const handleGetPublicSettings: RequestHandler = async (req, res) => {
  try {
    const settings = await PlatformSettings.findById("global").lean();
    res.setHeader("Cache-Control", "no-store");
    res.json({
      hiddenNavRoutes: settings?.hiddenNavRoutes ?? [],
    });
  } catch (error) {
    console.error("[platform] public settings error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetSettings: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;
    const settings = await PlatformSettings.findById("global").lean();
    res.json(toPlatformSettingsResponse(settings));
  } catch (error) {
    console.error("[platform] get settings error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleUpdateSettings: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformOperator(req, res);
    if (!admin) return;

    const { hiddenNavRoutes, trialLengthDays } = req.body as {
      hiddenNavRoutes?: unknown;
      trialLengthDays?: unknown;
    };

    const $set: { hiddenNavRoutes?: string[]; trialLengthDays?: number } = {};

    if (hiddenNavRoutes !== undefined) {
      if (!Array.isArray(hiddenNavRoutes)) {
        return res.status(400).json({ error: "hiddenNavRoutes must be an array" });
      }

      const valid = hiddenNavRoutes.every(
        (r: unknown) =>
          typeof r === "string" &&
          (PLATFORM_TOGGLEABLE_NAV_ROUTES as readonly string[]).includes(r)
      );
      if (!valid) {
        return res.status(400).json({ error: "Invalid route in hiddenNavRoutes" });
      }
      $set.hiddenNavRoutes = hiddenNavRoutes as string[];
    }

    if (trialLengthDays !== undefined) {
      const parsed = Math.floor(Number(trialLengthDays));
      if (
        !Number.isFinite(parsed) ||
        parsed < MIN_TRIAL_LENGTH_DAYS ||
        parsed > MAX_TRIAL_LENGTH_DAYS
      ) {
        return res.status(400).json({
          error: `trialLengthDays must be an integer between ${MIN_TRIAL_LENGTH_DAYS} and ${MAX_TRIAL_LENGTH_DAYS}`,
        });
      }
      $set.trialLengthDays = parsed;
    }

    if (Object.keys($set).length === 0) {
      return res.status(400).json({
        error: "Provide hiddenNavRoutes and/or trialLengthDays to update",
      });
    }

    const settings = await PlatformSettings.findOneAndUpdate(
      { _id: "global" },
      { $set },
      { new: true, upsert: true }
    );

    res.json(toPlatformSettingsResponse(settings));
  } catch (error) {
    console.error("[platform] update settings error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleUpdateOrgNotes: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformOperator(req, res);
    if (!admin) return;

    const { id } = req.params;
    const { notes } = req.body;

    const org = await Organization.findById(id);
    if (!org) return res.status(404).json({ error: "Organization not found" });

    const oldNotes = org.adminNotes || "";
    org.adminNotes = notes || "";
    await org.save();

    await PlatformAuditLog.create({
      organizationId: org._id,
      adminId: admin._id || admin.id,
      adminEmail: admin.email,
      action: "update_notes",
      details: { oldNotes, newNotes: org.adminNotes },
    });

    res.json({ success: true, notes: org.adminNotes });
  } catch (error) {
    console.error("[platform] update notes error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetOrgMembers: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const users = await User.find({ organizationId: id })
      .select("email role firstName lastName createdAt")
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      members: users.map((u: any) => ({
        id: u._id.toString(),
        email: u.email,
        role: u.role,
        name: `${u.firstName} ${u.lastName}`.trim(),
        joinedAt: u.createdAt,
      })),
    });
  } catch (error) {
    console.error("[platform] get members error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

function mapAuditLog(l: any, orgNameById?: Map<string, string>) {
  const organizationId = l.organizationId?.toString?.() ?? String(l.organizationId);
  return {
    id: l._id.toString(),
    organizationId,
    organizationName: orgNameById?.get(organizationId) ?? null,
    action: l.action,
    adminEmail: l.adminEmail,
    details: l.details,
    createdAt: l.createdAt,
  };
}

export const handleGetOrgActivity: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const logs = await PlatformAuditLog.find({ organizationId: id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      activity: logs.map((l: any) => mapAuditLog(l)),
    });
  } catch (error) {
    console.error("[platform] get org activity error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

/** GET /api/platform/activity — cross-org activity log with filters
 *  query.type = user (default) | platform
 */
export const handleGetActivityLogs: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const type = ((req.query.type as string) || "user").toLowerCase();
    const organizationId = (req.query.organizationId as string) || "";
    const action = (req.query.action as string) || "";
    const search = ((req.query.search as string) || "").trim();
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || "50"), 10) || 50));
    const skip = (page - 1) * limit;

    const orgFilter: Record<string, unknown> = {};
    if (organizationId && mongoose.Types.ObjectId.isValid(organizationId)) {
      orgFilter.organizationId = organizationId;
    }

    if (type === "platform") {
      const filter: Record<string, unknown> = { ...orgFilter };
      if (action && action !== "all") filter.action = action;
      if (search) {
        filter.adminEmail = {
          $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          $options: "i",
        };
      }

      const [logs, total] = await Promise.all([
        PlatformAuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        PlatformAuditLog.countDocuments(filter),
      ]);

      const orgIds = [
        ...new Set(logs.map((l: any) => l.organizationId?.toString()).filter(Boolean)),
      ];
      const orgs = orgIds.length
        ? await Organization.find({ _id: { $in: orgIds } }).select("name").lean()
        : [];
      const orgNameById = new Map(orgs.map((o: any) => [o._id.toString(), o.name as string]));

      return res.json({
        type: "platform",
        activity: logs.map((l: any) => mapAuditLog(l, orgNameById)),
        total,
        page,
        limit,
      });
    }

    // Default: organization user activity
    const filter: Record<string, unknown> = { ...orgFilter };
    if (action && action !== "all") filter.action = action;
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { actorEmail: { $regex: escaped, $options: "i" } },
        { actorName: { $regex: escaped, $options: "i" } },
        { targetEmail: { $regex: escaped, $options: "i" } },
      ];
    }

    const [logs, total] = await Promise.all([
      OrgActivityLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      OrgActivityLog.countDocuments(filter),
    ]);

    const orgIds = [
      ...new Set(logs.map((l: any) => l.organizationId?.toString()).filter(Boolean)),
    ];
    const orgs = orgIds.length
      ? await Organization.find({ _id: { $in: orgIds } }).select("name").lean()
      : [];
    const orgNameById = new Map(orgs.map((o: any) => [o._id.toString(), o.name as string]));

    res.json({
      type: "user",
      activity: logs.map((l: any) => {
        const oid = l.organizationId?.toString?.() ?? String(l.organizationId);
        return {
          id: l._id.toString(),
          organizationId: oid,
          organizationName: orgNameById.get(oid) ?? null,
          action: l.action,
          actorEmail: l.actorEmail || null,
          actorName: l.actorName || null,
          targetEmail: l.targetEmail || null,
          details: l.details,
          source: l.source || "user",
          createdAt: l.createdAt,
        };
      }),
      total,
      page,
      limit,
    });
  } catch (error) {
    console.error("[platform] get activity logs error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

/** GET /api/platform/orgs/:id/user-activity — org-scoped user activity */
export const handleGetOrgUserActivity: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const logs = await OrgActivityLog.find({ organizationId: id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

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
    });
  } catch (error) {
    console.error("[platform] get org user activity error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetOrgInvoices: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const org = await Organization.findById(id).lean();
    if (!org) return res.status(404).json({ error: "Organization not found" });

    if (!isStripeConfigured() || !org.subscription?.stripeCustomerId) {
      return res.json({ invoices: [] });
    }

    const stripe = getStripe();
    const stripeInvoices = await stripe.invoices.list({
      customer: org.subscription.stripeCustomerId,
      limit: 50,
    });

    const invoices = stripeInvoices.data.map((inv) => ({
      id: inv.id,
      amountCents: inv.amount_paid || inv.amount_due,
      currency: inv.currency,
      status: inv.status,
      created: inv.created,
      pdfUrl: inv.invoice_pdf,
    }));

    res.json({ invoices });
  } catch (error) {
    console.error("[platform] get org invoices error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleExportOrgsCsv: RequestHandler = async (req, res) => {
  try {
    const admin = await requirePlatformAdmin(req, res);
    if (!admin) return;

    const search = req.query.search as string;
    const plan = req.query.plan as string;
    const status = req.query.status as string;
    const trialFilter = req.query.trialFilter as string;
    const hasStripeSub = req.query.hasStripeSub as string;
    const storageOver90 = req.query.storageOver90 as string;
    const seatOverLimit = req.query.seatOverLimit as string;
    const sortBy = (req.query.sortBy as string) || "createdAt";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

    const now = new Date();
    const query: Record<string, any> = {};

    if (search) {
      query.name = { $regex: search, $options: "i" };
    }
    if (plan && plan !== "all") {
      query["subscription.plan"] = plan;
    }
    if (status && status !== "all") {
      query["subscription.status"] = status;
    }

    if (trialFilter && trialFilter !== "all") {
      query["subscription.status"] = "trialing";
      const days = trialFilter === "expiring-7d" ? 7 : trialFilter === "expiring-14d" ? 14 : 30;
      const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      query["subscription.trialEndsAt"] = { $gt: now, $lte: futureDate };
    }

    if (hasStripeSub === "yes") {
      query["subscription.stripeSubscriptionId"] = { $exists: true, $ne: null };
    } else if (hasStripeSub === "no") {
      query["subscription.stripeSubscriptionId"] = { $in: [null, ""] };
    }

    const exprs = [];
    if (storageOver90 === "yes") {
      exprs.push({
        $gt: [
          "$usage.storageUsedBytes",
          { $multiply: [0.9, { $ifNull: ["$subscription.limits.storageBytes", 0] }] }
        ]
      });
    }
    if (seatOverLimit === "yes") {
      exprs.push({
        $gt: ["$usage.seatCount", { $ifNull: ["$subscription.seatLimit", 0] }]
      });
    }

    if (exprs.length > 0) {
      if (exprs.length === 1) {
        query.$expr = exprs[0];
      } else {
        query.$and = exprs.map((e) => ({ $expr: e }));
      }
    }

    const sortQuery: Record<string, any> = {};
    if (sortBy === "storageUsed") {
      sortQuery["usage.storageUsedBytes"] = sortOrder;
    } else if (sortBy === "trialEndsAt") {
      sortQuery["subscription.trialEndsAt"] = sortOrder;
    } else if (sortBy === "plan") {
      sortQuery["subscription.plan"] = sortOrder;
    } else {
      sortQuery["createdAt"] = sortOrder;
    }

    const orgs = await Organization.find(query)
      .sort(sortQuery)
      .limit(10000)
      .lean();

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=organizations.csv");

    let csv = "ID,Name,Plan,Status,Seats,Seat Limit,Storage Used (Bytes),Storage Limit (Bytes),Trial Ends At,Created At\n";
    for (const org of orgs) {
      const trialEnd = org.subscription?.trialEndsAt ? new Date(org.subscription.trialEndsAt).toISOString() : "";
      const createdAt = org.createdAt ? new Date(org.createdAt).toISOString() : "";
      csv += `"${org._id}","${org.name.replace(/"/g, '""')}","${org.subscription?.plan || "starter"}","${org.subscription?.status || "active"}",${org.usage?.seatCount || 1},${org.subscription?.seatLimit || 0},${org.usage?.storageUsedBytes || 0},${org.subscription?.limits?.storageBytes || 0},"${trialEnd}","${createdAt}"\n`;
    }
    res.send(csv);
  } catch (error) {
    console.error("[platform] export csv error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

