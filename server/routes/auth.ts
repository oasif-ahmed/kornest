import { RequestHandler } from "express";
import { z } from "zod";
import crypto from "crypto";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { User, Organization, Invite, Team } from "../models";
import { EmailService } from "../services/EmailService";
import { presenceService } from "../services/presence";
import { StorageQuotaError, uploadForOrganization } from "../services/StorageService";
import {
  getNewOrganizationBillingFields,
  getTrialOrganizationBillingFields,
} from "../constants/plans";
import { syncOrganizationSeatCount } from "../lib/orgSubscription";
import {
  assertSeatAvailable,
  assertWriteAccess,
  gateError,
} from "../lib/featureGate";
import { signAuthToken } from "../lib/authToken";
import { getVerifiedUserIdFromReq } from "../lib/requestAuth";
import { actorDisplayName, logOrgActivity } from "../lib/orgActivityLog";
import { getConfiguredTrialLengthDays } from "../lib/platformTrialSettings";
import { BRAND_NAME } from "../../shared/brand";

// Validation schemas
const PASSWORD_RULE_MESSAGE = "Password must contain at least one uppercase letter and one lowercase letter";

const strongPasswordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .regex(/[a-z]/, PASSWORD_RULE_MESSAGE)
  .regex(/[A-Z]/, PASSWORD_RULE_MESSAGE);

const loginSchema = z.object({
  email: z.string().email(),
  // Keep login lenient so existing accounts with older weak passwords are not locked out.
  password: z.string().min(6),
  twoFactorCode: z.string().optional(),
});

const signupSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  password: strongPasswordSchema,
  organizationName: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: strongPasswordSchema,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: strongPasswordSchema,
});

const verifyEmailSchema = z.object({
  token: z.string(),
});

const verifyEmailCodeSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
});

const EMAIL_VERIFICATION_TTL_MS = 10 * 60 * 1000;

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "member"]).default("member"),
});

const acceptInviteSchema = z.object({
  token: z.string(),
  // Required only when creating a brand-new account. Existing users joining
  // with their current account only need to confirm their password.
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  password: z.string().min(6).optional(),
});

const setup2FASchema = z.object({
  method: z.enum(["email", "authenticator"]),
});

const verify2FASchema = z.object({
  code: z.string().length(6),
});

const updateProfileSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().optional(),
  timezone: z.string().optional(),
});

// In-memory 2FA codes (ephemeral)
const twoFactorCodes: Record<string, { code: string; expiresAt: string }> = {};

const SALT_ROUNDS = 10;

function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function generateCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function generateTOTPSecret(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let secret = "";
  const bytes = crypto.randomBytes(16);
  for (let i = 0; i < 16; i++) {
    secret += chars[bytes[i] % chars.length];
  }
  return secret;
}

function generateAuthToken(userId: string): string {
  return signAuthToken(userId);
}

async function sendSignupVerificationCode(user: { email: string; firstName: string }, code: string) {
  try {
    await EmailService.sendEmailVerificationCode(user.email, user.firstName, code);
  } catch (err) {
    console.error("[Auth] Failed to send verification code:", err);
  }
  console.log(`[EMAIL VERIFY] Code for ${user.email}: ${code}`);
}

function toUserResponse(user: any, orgName: string) {
  return {
    id: user.id || user._id?.toString?.() || user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    organizationId: user.organizationId?.toString?.() ?? user.organizationId,
    organizationName: orgName,
    role: user.role,
    emailVerified: user.emailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
    twoFactorMethod: user.twoFactorMethod,
    phone: user.phone ?? "",
    bio: user.bio ?? "",
    avatarUrl: user.avatarUrl ?? "",
  };
}

export const handleSignup: RequestHandler = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: "Database not connected",
        message: "MongoDB is not ready. Check server logs and ensure MONGODB_URI/DATABASE_URL is set in .env",
      });
    }

    const data = signupSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(400).json({ error: "Email already in use" });
    }

    const verificationCode = generateCode();
    const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);

    const trialLengthDays = await getConfiguredTrialLengthDays();
    const org = await Organization.create({
      name: data.organizationName,
      slug: data.organizationName.toLowerCase().replace(/\s+/g, "-"),
      ownerId: new mongoose.Types.ObjectId(),
      ...getTrialOrganizationBillingFields(trialLengthDays),
      onboardingCompleted: false,
    });

    const user = await User.create({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      password: hashedPassword,
      organizationId: org._id,
      role: "owner",
      emailVerified: false,
      emailVerificationToken: verificationCode,
      emailVerificationExpiry: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      twoFactorEnabled: false,
    });

    org.ownerId = user._id;
    await org.save();

    void logOrgActivity({
      organizationId: org._id,
      action: "org_signup",
      actorUserId: user._id,
      actorEmail: user.email,
      actorName: actorDisplayName(user),
      details: { organizationName: org.name, plan: org.subscription?.plan },
      source: "user",
    });

    await sendSignupVerificationCode(user, verificationCode);

    console.log(`[Signup] User created: ${user.email}, org: ${org.name}`);
    res.status(201).json({
      requiresEmailVerification: true,
      email: user.email,
      message: "Verification code sent to your email",
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[Signup] Error:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    res.status(500).json({ error: "Signup failed", message });
  }
};

export const handleLogin: RequestHandler = async (req, res) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: { $regex: new RegExp(`^${data.email}$`, "i") } }).lean();
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const match = await bcrypt.compare(data.password, user.password);
    if (!match) return res.status(401).json({ error: "Invalid email or password" });

    if (!user.emailVerified) {
      return res.status(403).json({
        error: "Email not verified",
        requiresEmailVerification: true,
        email: user.email,
      });
    }

    const userIdStr = (user as any)._id.toString();

    if (user.twoFactorEnabled) {
      if (!data.twoFactorCode) {
        if (user.twoFactorMethod === "email") {
          const code = generateCode();
          twoFactorCodes[userIdStr] = {
            code,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          };
          try {
            await EmailService.send2FACode(user.email, code);
          } catch (err) {
            console.error("[Login] Failed to send 2FA code:", err);
          }
          console.log(`[2FA EMAIL] Code for ${user.email}: ${code}`);
        }
        return res.status(200).json({ requires2FA: true, method: user.twoFactorMethod });
      }
      if (user.twoFactorMethod === "email") {
        const stored = twoFactorCodes[userIdStr];
        if (!stored || stored.code !== data.twoFactorCode || new Date(stored.expiresAt) < new Date()) {
          return res.status(401).json({ error: "Invalid or expired 2FA code" });
        }
        delete twoFactorCodes[userIdStr];
      } else if (user.twoFactorMethod === "authenticator" && !/^\d{6}$/.test(data.twoFactorCode!)) {
        return res.status(401).json({ error: "Invalid authenticator code" });
      }
    }

    const org = await Organization.findById(user.organizationId).lean();
    const token = generateAuthToken(userIdStr);

    if (user.organizationId) {
      void logOrgActivity({
        organizationId: user.organizationId,
        action: "user_login",
        actorUserId: userIdStr,
        actorEmail: user.email,
        actorName: actorDisplayName(user as any),
        details: {},
        source: "user",
      });
    }

    res.json({
      token,
      user: toUserResponse(user, org?.name ?? ""),
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleVerifyEmail: RequestHandler = async (req, res) => {
  try {
    const data = verifyEmailSchema.parse(req.body);
    const user = await User.findOne({ emailVerificationToken: data.token });
    if (!user) return res.status(400).json({ error: "Invalid verification token" });
    if (user.emailVerificationExpiry && user.emailVerificationExpiry < new Date()) {
      return res.status(400).json({ error: "Verification code expired" });
    }
    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpiry = undefined;
    await user.save();
    res.json({ message: "Email verified successfully" });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleVerifyEmailCode: RequestHandler = async (req, res) => {
  try {
    const data = verifyEmailCodeSchema.parse(req.body);
    const user = await User.findOne({ email: { $regex: new RegExp(`^${data.email}$`, "i") } });
    if (!user) return res.status(400).json({ error: "Invalid verification code" });
    if (user.emailVerified) {
      return res.status(400).json({ error: "Email already verified" });
    }
    if (!user.emailVerificationToken || user.emailVerificationToken !== data.code) {
      return res.status(400).json({ error: "Invalid verification code" });
    }
    if (user.emailVerificationExpiry && user.emailVerificationExpiry < new Date()) {
      return res.status(400).json({ error: "Verification code expired. Request a new one." });
    }

    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpiry = undefined;
    await user.save();

    const org = await Organization.findById(user.organizationId).lean();
    const token = generateAuthToken(user._id.toString());
    const u = user.toJSON();
    res.json({
      message: "Email verified successfully",
      token,
      user: {
        ...toUserResponse(u, org?.name ?? ""),
        organizationId: user.organizationId?.toString?.() ?? user.organizationId,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleResendVerification: RequestHandler = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: { $regex: new RegExp(`^${email}$`, "i") } });
    if (!user) return res.json({ message: "If the email exists, a verification code has been sent" });
    if (user.emailVerified) return res.status(400).json({ error: "Email already verified" });
    const verificationCode = generateCode();
    user.emailVerificationToken = verificationCode;
    user.emailVerificationExpiry = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    await user.save();

    await sendSignupVerificationCode(user, verificationCode);
    res.json({ message: "Verification code sent" });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

async function getInvitingUser(userId: string | undefined) {
  if (userId && mongoose.Types.ObjectId.isValid(userId)) {
    return await User.findById(userId);
  }
  return null;
}

export const handleInvite: RequestHandler = async (req, res) => {
  try {
    const data = inviteSchema.parse(req.body);
    const userId = getVerifiedUserIdFromReq(req) as string;
    const invitingUser = await getInvitingUser(userId);
    if (!invitingUser) return res.status(401).json({ error: "Unauthorized" });

    const org = await Organization.findById(invitingUser.organizationId);
    if (!org) return res.status(404).json({ error: "Organization not found" });
    if (invitingUser.role !== "owner" && invitingUser.role !== "admin") {
      return res.status(403).json({ error: "Only admins can invite members" });
    }

    const ctx = { user: invitingUser, org, planId: org.subscription?.plan ?? "starter" };
    if (!assertWriteAccess(ctx as any, res, req)) return;
    if (!(await assertSeatAvailable(ctx as any, res))) return;

    const existingUser = await User.findOne({ email: data.email })
      .select("organizationId")
      .lean();
    const existingOrgId = (existingUser as any)?.organizationId?.toString?.() ?? null;
    if (existingOrgId === org._id.toString()) {
      return res.status(400).json({ error: "User already in organization" });
    }
    if (existingOrgId) {
      return res.status(409).json({
        error:
          "This email already belongs to another organization. Remove them from that organization first, or use a different email.",
      });
    }

    const inviteToken = generateToken();
    const invite = await Invite.create({
      email: data.email,
      organizationId: org._id,
      organizationName: org.name,
      role: data.role,
      token: inviteToken,
      invitedBy: invitingUser._id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    try {
      await EmailService.sendInvitationEmail(data.email, org.name, inviteToken);
    } catch (err) {
      console.error("[Invite] Failed to send invitation email:", err);
    }

    console.log(`[EMAIL] Invite link: /accept-invite?token=${inviteToken}`);
    void logOrgActivity({
      organizationId: org._id,
      action: "invite_created",
      actorUserId: invitingUser._id,
      actorEmail: invitingUser.email,
      actorName: actorDisplayName(invitingUser),
      targetEmail: data.email,
      details: { role: data.role, inviteId: invite._id.toString() },
      source: "user",
    });
    const inv = invite.toJSON();
    res.status(201).json({
      message: "Invite sent successfully",
      invite: { id: invite._id.toString(), email: inv.email, role: inv.role, expiresAt: inv.expiresAt },
    });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetInvite: RequestHandler = async (req, res) => {
  try {
    const { token } = req.query;
    const invite = await Invite.findOne({ token: token as string });
    if (!invite) return res.status(404).json({ error: "Invite not found" });
    if (new Date(invite.expiresAt) < new Date()) return res.status(400).json({ error: "Invite expired" });

    const existingUser = await User.findOne({ email: invite.email })
      .select("organizationId")
      .lean();
    const currentOrgId = (existingUser as any)?.organizationId?.toString?.() ?? null;
    const inviteOrgId = invite.organizationId.toString();

    res.json({
      email: invite.email,
      organizationName: invite.organizationName,
      role: invite.role,
      expiresAt: invite.expiresAt,
      hasAccount: Boolean(existingUser),
      alreadyMember: currentOrgId === inviteOrgId,
      inOtherOrganization: Boolean(currentOrgId) && currentOrgId !== inviteOrgId,
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleAcceptInvite: RequestHandler = async (req, res) => {
  try {
    const data = acceptInviteSchema.parse(req.body);
    const invite = await Invite.findOne({ token: data.token });
    if (!invite) return res.status(404).json({ error: "Invite not found" });
    if (new Date(invite.expiresAt) < new Date()) return res.status(400).json({ error: "Invite expired" });

    const existingUser = await User.findOne({ email: invite.email });
    const existingOrgId = existingUser?.organizationId?.toString?.() ?? null;
    const inviteOrgId = invite.organizationId.toString();

    if (existingOrgId === inviteOrgId) {
      return res.status(400).json({
        error: "You are already a member of this organization. Please log in instead.",
      });
    }
    if (existingOrgId) {
      return res.status(409).json({
        error:
          "This email already belongs to another organization. Ask an admin to remove it from that organization before accepting this invite.",
      });
    }

    const orgDoc = await Organization.findById(invite.organizationId);
    if (!orgDoc) return res.status(404).json({ error: "Organization not found" });
    await syncOrganizationSeatCount(orgDoc._id);
    const refreshedOrg = await Organization.findById(invite.organizationId).lean();
    const seatCount = refreshedOrg?.usage?.seatCount ?? 0;
    const seatLimit = refreshedOrg?.subscription?.seatLimit ?? 0;
    if (seatCount >= seatLimit) {
      return gateError(
        res,
        "seat_limit",
        `Seat limit reached (${seatCount}/${seatLimit}). Upgrade to add more members.`,
        { seatCount, seatLimit }
      );
    }

    let user;
    if (existingUser) {
      // Existing account that is not in any organization yet (for example a
      // member who was removed earlier). Confirm the password, then attach the
      // account to the inviting organization instead of creating a duplicate.
      if (!data.password) {
        return res.status(400).json({
          error: "Enter your existing account password to join this organization.",
        });
      }
      const passwordMatches = await bcrypt.compare(data.password, existingUser.password);
      if (!passwordMatches) {
        return res.status(401).json({ error: "Incorrect password for this account." });
      }
      existingUser.organizationId = invite.organizationId;
      existingUser.role = invite.role;
      existingUser.emailVerified = true;
      await existingUser.save();
      user = existingUser;
    } else {
      if (!data.firstName || !data.lastName || !data.password) {
        return res.status(400).json({
          error: "First name, last name, and password are required.",
        });
      }
      const strongPasswordCheck = strongPasswordSchema.safeParse(data.password);
      if (!strongPasswordCheck.success) {
        return res.status(400).json({
          error: strongPasswordCheck.error.errors[0]?.message || PASSWORD_RULE_MESSAGE,
        });
      }
      const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
      user = await User.create({
        firstName: data.firstName,
        lastName: data.lastName,
        email: invite.email,
        password: hashedPassword,
        organizationId: invite.organizationId,
        role: invite.role,
        emailVerified: true,
        twoFactorEnabled: false,
      });
    }

    await Invite.deleteOne({ _id: invite._id });
    await syncOrganizationSeatCount(invite.organizationId);

    void logOrgActivity({
      organizationId: invite.organizationId,
      action: "invite_accepted",
      actorUserId: user._id,
      actorEmail: user.email,
      actorName: actorDisplayName(user),
      targetEmail: invite.email,
      details: { role: invite.role },
      source: "user",
    });

    const org = await Organization.findById(invite.organizationId).lean();
    const token = generateAuthToken(user._id.toString());
    const u = user.toJSON();
    res.status(201).json({
      token,
      user: { ...toUserResponse(u, org?.name ?? ""), organizationId: invite.organizationId.toString() },
    });

    const { notifyInBackground, notifyMemberJoined } = await import(
      "../services/notificationService"
    );
    const admins = await User.find({
      organizationId: invite.organizationId,
      role: { $in: ["owner", "admin"] },
      _id: { $ne: user._id },
    })
      .select("_id")
      .lean();
    notifyInBackground(
      notifyMemberJoined({
        organizationId: invite.organizationId.toString(),
        memberId: user._id.toString(),
        memberName: `${user.firstName} ${user.lastName}`,
        adminUserIds: admins.map((a: any) => a._id.toString()),
      })
    );
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetInvites: RequestHandler = async (req, res) => {
  try {
    const userId = getVerifiedUserIdFromReq(req) as string;
    const user = await getInvitingUser(userId);
    if (!user) return res.json({ invites: [] });
    const list = await Invite.find({ organizationId: user.organizationId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      invites: list.map((i: any) => ({
        id: i._id.toString(),
        email: i.email,
        role: i.role,
        expiresAt: i.expiresAt,
        createdAt: i.createdAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleCancelInvite: RequestHandler = async (req, res) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) return res.status(404).json({ error: "Invite not found" });

    const userId = getVerifiedUserIdFromReq(req) as string;
    const actor = await getInvitingUser(userId);
    const invite = await Invite.findById(id);
    if (!invite) return res.status(404).json({ error: "Invite not found" });

    const result = await Invite.deleteOne({ _id: id });
    if (result.deletedCount === 0) return res.status(404).json({ error: "Invite not found" });

    if (actor?.organizationId) {
      void logOrgActivity({
        organizationId: invite.organizationId,
        action: "invite_cancelled",
        actorUserId: actor._id,
        actorEmail: actor.email,
        actorName: actorDisplayName(actor),
        targetEmail: invite.email,
        details: { role: invite.role },
        source: "user",
      });
    }

    res.json({ message: "Invite cancelled" });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetMembers: RequestHandler = async (req, res) => {
  try {
    const userId = getVerifiedUserIdFromReq(req) as string;
    const user = await getInvitingUser(userId);
    if (!user || !user.organizationId) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const members = await User.find({ organizationId: user.organizationId }).lean();
    res.json({
      members: members.map((m: any) => {
        const mid = m._id.toString();
        const isOnline = presenceService.isUserOnline(mid);
        return {
          id: mid,
          firstName: m.firstName,
          lastName: m.lastName,
          email: m.email,
          role: m.role,
          status: isOnline ? "online" : "offline",
          emailVerified: m.emailVerified,
          createdAt: m.createdAt,
          avatarUrl: m.avatarUrl || "",
        };
      }),
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

// Update a member's role (owner or admin only, cannot change owner)
export const handleUpdateMemberRole: RequestHandler = async (req, res) => {
  try {
    const userId = getVerifiedUserIdFromReq(req) as string;
    const currentUser = await getInvitingUser(userId);
    if (!currentUser) return res.status(401).json({ error: "Unauthorized" });
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return res.status(403).json({ error: "Only owners and admins can change roles" });
    }

    const targetId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
    if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    const targetUser = await User.findOne({
      _id: targetId,
      organizationId: currentUser.organizationId,
    });
    if (!targetUser) return res.status(404).json({ error: "User not found" });
    if (targetUser.role === "owner") {
      return res.status(403).json({ error: "Cannot change owner role" });
    }

    const { role } = req.body;
    if (role !== "admin" && role !== "member") {
      return res.status(400).json({ error: "Role must be admin or member" });
    }
    const previousRole = targetUser.role;
    targetUser.role = role;
    await targetUser.save();

    void logOrgActivity({
      organizationId: currentUser.organizationId!,
      action: "role_changed",
      actorUserId: currentUser._id,
      actorEmail: currentUser.email,
      actorName: actorDisplayName(currentUser),
      targetUserId: targetUser._id,
      targetEmail: targetUser.email,
      details: { from: previousRole, to: role },
      source: "user",
    });

    const u = targetUser.toJSON() as any;
    res.json({
      success: true,
      user: {
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        role: u.role,
        emailVerified: u.emailVerified,
        createdAt: u.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

// Transfer organization ownership to another user
export const handleTransferOwnership: RequestHandler = async (req, res) => {
  try {
    const userId = getVerifiedUserIdFromReq(req) as string;
    const currentUser = await User.findById(userId);
    if (!currentUser) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (currentUser.role !== "owner") {
      return res.status(403).json({ error: "Only the current owner can transfer ownership" });
    }

    const { targetUserId } = req.body;
    if (!targetUserId || !mongoose.Types.ObjectId.isValid(targetUserId)) {
      return res.status(400).json({ error: "Invalid target user ID" });
    }

    if (targetUserId === userId) {
      return res.status(400).json({ error: "Cannot transfer ownership to yourself" });
    }

    const targetUser = await User.findOne({
      _id: targetUserId,
      organizationId: currentUser.organizationId,
    });

    if (!targetUser) {
      return res.status(404).json({ error: "Target user not found in your organization" });
    }

    const org = await Organization.findById(currentUser.organizationId);
    if (!org) {
      return res.status(404).json({ error: "Organization not found" });
    }

    // 1. Promote target user to owner
    targetUser.role = "owner";
    await targetUser.save();

    // 2. Demote current user to admin
    currentUser.role = "admin";
    await currentUser.save();

    // 3. Update organization ownerId
    org.ownerId = targetUser._id;
    await org.save();

    void logOrgActivity({
      organizationId: org._id,
      action: "ownership_transferred",
      actorUserId: currentUser._id,
      actorEmail: currentUser.email,
      actorName: actorDisplayName(currentUser),
      targetUserId: targetUser._id,
      targetEmail: targetUser.email,
      details: {
        previousOwnerEmail: currentUser.email,
        newOwnerEmail: targetUser.email,
      },
      source: "user",
    });

    console.log(`[Ownership] Transferred from ${currentUser.email} to ${targetUser.email} for org ${org.name}`);

    res.json({
      success: true,
      message: "Ownership transferred successfully",
      newOwner: {
        id: targetUser._id.toString(),
        email: targetUser.email,
        role: targetUser.role,
      },
    });
  } catch (error) {
    console.error("[Ownership Transfer] Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// Remove a member from the organization (owner or admin only, cannot remove owner)
export const handleRemoveMember: RequestHandler = async (req, res) => {
  try {
    const userId = getVerifiedUserIdFromReq(req) as string;
    const currentUser = await getInvitingUser(userId);
    if (!currentUser) return res.status(401).json({ error: "Unauthorized" });
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return res.status(403).json({ error: "Only owners and admins can remove members" });
    }

    const targetId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
    if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(400).json({ error: "Invalid user ID" });
    }

    const targetUser = await User.findOne({
      _id: targetId,
      organizationId: currentUser.organizationId,
    });
    if (!targetUser) return res.status(404).json({ error: "User not found" });
    if (targetUser.role === "owner") {
      return res.status(403).json({ error: "Cannot remove the owner" });
    }

    const removedEmail = targetUser.email;
    const removedName = actorDisplayName(targetUser);
    const removedId = targetUser._id;

    targetUser.organizationId = undefined;
    await targetUser.save();

    if (currentUser.organizationId) {
      const { removeUserFromAllTeamMemberships } = await import("../services/teamMembers");
      await removeUserFromAllTeamMemberships({
        organizationId: currentUser.organizationId,
        userId: targetId,
      });
      await syncOrganizationSeatCount(currentUser.organizationId);
      void logOrgActivity({
        organizationId: currentUser.organizationId,
        action: "member_removed",
        actorUserId: currentUser._id,
        actorEmail: currentUser.email,
        actorName: actorDisplayName(currentUser),
        targetUserId: removedId,
        targetEmail: removedEmail,
        details: { memberName: removedName },
        source: "user",
      });
    }

    const { notifyUserOrgRemoved } = await import("../services/socketEmitter");
    notifyUserOrgRemoved(targetId);

    res.json({ success: true, message: "Member removed from team" });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};


export const handleSetup2FA: RequestHandler = async (req, res) => {
  try {
    const data = setup2FASchema.parse(req.body);
    const userId = getVerifiedUserIdFromReq(req) as string;
    const user = userId && mongoose.Types.ObjectId.isValid(userId) ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    if (data.method === "authenticator") {
      const secret = generateTOTPSecret();
      user.twoFactorSecret = secret;
      await user.save();
      const otpAuthUrl = `otpauth://totp/${BRAND_NAME}:${user.email}?secret=${secret}&issuer=${BRAND_NAME}`;
      res.json({
        secret,
        qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(otpAuthUrl)}`,
        method: "authenticator",
      });
    } else {
      const code = generateCode();
      twoFactorCodes[user._id.toString()] = {
        code,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      };
      try {
        await EmailService.send2FACode(user.email, code);
      } catch (err) {
        console.error("[2FA Setup] Failed to send 2FA code:", err);
      }
      console.log(`[2FA EMAIL] Setup code for ${user.email}: ${code}`);
      res.json({ method: "email", message: "Verification code sent to your email" });
    }
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleVerify2FA: RequestHandler = async (req, res) => {
  try {
    const data = verify2FASchema.parse(req.body);
    const { method } = req.query;
    const userId = getVerifiedUserIdFromReq(req) as string;
    const user = userId && mongoose.Types.ObjectId.isValid(userId) ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    if (method === "email") {
      const stored = twoFactorCodes[user._id.toString()];
      if (!stored || stored.code !== data.code || new Date(stored.expiresAt) < new Date()) {
        return res.status(400).json({ error: "Invalid or expired code" });
      }
      delete twoFactorCodes[user._id.toString()];
    } else if (!/^\d{6}$/.test(data.code)) {
      return res.status(400).json({ error: "Invalid code format" });
    }
    user.twoFactorEnabled = true;
    user.twoFactorMethod = method as "email" | "authenticator";
    await user.save();
    res.json({ message: "2FA enabled successfully", twoFactorEnabled: true, twoFactorMethod: user.twoFactorMethod });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleDisable2FA: RequestHandler = async (req, res) => {
  try {
    const userId = getVerifiedUserIdFromReq(req) as string;
    const user = userId && mongoose.Types.ObjectId.isValid(userId) ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    user.twoFactorEnabled = false;
    user.twoFactorMethod = undefined;
    user.twoFactorSecret = undefined;
    await user.save();
    res.json({ message: "2FA disabled", twoFactorEnabled: false });
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleForgotPassword: RequestHandler = async (req, res) => {
  try {
    const data = forgotPasswordSchema.parse(req.body);
    const user = await User.findOne({ email: { $regex: new RegExp(`^${data.email}$`, "i") } });
    if (user) {
      const resetToken = generateToken();
      user.passwordResetToken = resetToken;
      user.passwordResetExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      await user.save();
      
      try {
        await EmailService.sendPasswordResetEmail(user.email, resetToken);
      } catch (err) {
        console.error("[Forgot Password] Failed to send reset email:", err);
      }
      
      if (process.env.NODE_ENV !== "production") {
        console.log(`[EMAIL] Password reset link: /reset-password?token=${resetToken}`);
      }
    }
    res.json({ message: "If an account exists with this email, a reset link has been sent" });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleResetPassword: RequestHandler = async (req, res) => {
  try {
    const data = resetPasswordSchema.parse(req.body);
    const user = await (User as any).findOne({
      passwordResetToken: data.token,
      passwordResetExpiry: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ error: "Invalid or expired reset link" });
    }

    user.password = await bcrypt.hash(data.password, SALT_ROUNDS);
    user.passwordResetToken = undefined;
    user.passwordResetExpiry = undefined;
    await user.save();

    res.json({ message: "Password reset successfully" });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleChangePassword: RequestHandler = async (req, res) => {
  try {
    const data = changePasswordSchema.parse(req.body);
    const userId = getVerifiedUserIdFromReq(req);
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const currentMatches = await bcrypt.compare(data.currentPassword, user.password);
    if (!currentMatches) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const sameAsCurrent = await bcrypt.compare(data.newPassword, user.password);
    if (sameAsCurrent) {
      return res.status(400).json({ error: "New password must be different from current password" });
    }

    user.password = await bcrypt.hash(data.newPassword, SALT_ROUNDS);
    await user.save();

    res.json({ message: "Password changed successfully" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0]?.message || "Invalid password" });
    }
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleGetMe: RequestHandler = async (req, res) => {
  try {
    const userId = getVerifiedUserIdFromReq(req) as string;
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    const org = await Organization.findById((user as any).organizationId).lean();
    res.json(toUserResponse(user, org?.name ?? ""));
  } catch (error) {
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleUpdateProfile: RequestHandler = async (req, res) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const userId = getVerifiedUserIdFromReq(req) as string;
    const user = userId && mongoose.Types.ObjectId.isValid(userId) ? await User.findById(userId) : null;
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    // Never persist a base64 data URL in MongoDB — it bloats every authenticated
    // request that loads the user document. Upload images to object storage instead.
    let avatarUrl = data.avatarUrl;
    if (avatarUrl?.startsWith("data:")) {
      const match = /^data:([^;,]+);base64,(.*)$/is.exec(avatarUrl);
      if (!match || !match[1].startsWith("image/")) {
        return res.status(400).json({ error: "Invalid avatar image" });
      }
      const buffer = Buffer.from(match[2], "base64");
      if (!buffer.length || buffer.length > 5 * 1024 * 1024) {
        return res.status(400).json({ error: "Avatar image must be under 5MB" });
      }
      if (!user.organizationId) {
        return res.status(400).json({ error: "User has no organization" });
      }
      const uploaded = await uploadForOrganization({
        organizationId: user.organizationId.toString(),
        uploadedBy: userId,
        buffer,
        mimeType: match[1],
        originalName: "avatar",
        source: "profile",
      });
      avatarUrl = uploaded.url;
    }

    if (data.firstName) user.firstName = data.firstName;
    if (data.lastName) user.lastName = data.lastName;
    // Email is NOT updated to keep it locked
    if (data.phone !== undefined) user.phone = data.phone;
    if (data.bio !== undefined) user.bio = data.bio ?? user.bio;
    if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;
    user.timezone = data.timezone ?? user.timezone;
    await user.save();

    const org = await Organization.findById(user.organizationId).lean();
    const u = user.toJSON();
    res.json(toUserResponse(u, org?.name ?? ""));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    if (error instanceof StorageQuotaError) {
      return res.status(413).json({ error: "Storage quota exceeded" });
    }
    console.error("[auth] Failed to update profile:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const handleOAuthLogin: RequestHandler = async (req, res) => {
  if (process.env.OAUTH_ENABLED !== "true") {
    return res.status(404).json({ error: "OAuth is not enabled" });
  }

  try {
    const { provider } = req.params;
    if (provider !== "github" && provider !== "google") {
      return res.status(400).json({ error: "Invalid OAuth provider" });
    }
    const org = await Organization.create({
      name: provider === "github" ? "GitHub User Org" : "Google User Org",
      slug: `${provider}-user`,
      ownerId: new mongoose.Types.ObjectId(),
      ...getNewOrganizationBillingFields(),
    });
    const oauthUserData =
      provider === "github"
        ? { firstName: "GitHub", lastName: "User", email: "github.user@example.com", avatarUrl: "https://github.com/identicons/jasonlong.png" }
        : { firstName: "Google", lastName: "User", email: "google.user@example.com", avatarUrl: "https://lh3.googleusercontent.com/a/default-user" };
    const user = await User.create({
      ...oauthUserData,
      password: "",
      organizationId: org._id,
      role: "owner",
      emailVerified: true,
      twoFactorEnabled: false,
    });
    org.ownerId = user._id;
    await org.save();
    const token = crypto.randomBytes(32).toString("hex");
    const u = user.toJSON();
    res.json({
      success: true,
      provider,
      user: { ...toUserResponse(u, org.name), avatarUrl: (oauthUserData as any).avatarUrl ?? "" },
      token,
      message: `Successfully authenticated with ${provider === "github" ? "GitHub" : "Google"}`,
    });
  } catch (error) {
    console.error("OAuth error:", error);
    res.status(500).json({ error: "OAuth authentication failed" });
  }
};
