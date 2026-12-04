import { Request, RequestHandler, Response } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Team, User, Notice, NoticeChannel, Task, Project } from "../models";
import { requireOrgAdmin } from "../lib/orgAdminAuth";
import { assertWriteAccess, requireOrgContext } from "../lib/featureGate";
import { assertOrgAttachmentUrls } from "../services/StorageService";
import {
  addTeamMemberRecord,
  createInitialTeamMember,
  countTeamAdmins,
  countTeamMembers,
  deleteTeamMembersForTeam,
  getTeamMembersWithUsers,
  migrateLegacyTeamMembers,
  removeTeamMemberRecord,
  replaceTeamMembers,
  transferTeamAdminRecord,
  updateTeamMemberRoleRecord,
} from "../services/teamMembers";

const teamCreateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
});

const teamAttachmentSchema = z.object({
  url: z.string(),
  filename: z.string(),
  mimeType: z.string().optional(),
  size: z.number().optional(),
  fileId: z.string().optional(),
});

const teamUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  memberIds: z.array(z.string()).optional(),
  attachments: z.array(teamAttachmentSchema).optional(),
});

let legacyTeamMembersMigrated = false;

async function ensureLegacyTeamMembersMigrated() {
  if (legacyTeamMembersMigrated) return;
  try {
    await migrateLegacyTeamMembers();
  } catch (error) {
    console.error("[Teams] Legacy TeamMember migration failed:", error);
  } finally {
    legacyTeamMembersMigrated = true;
  }
}

/** Owner/admin only; enforces billing write access on mutations. */
async function requireTeamMutationAccess(req: Request, res: Response) {
  const adminCtx = await requireOrgAdmin(req, res);
  if (!adminCtx) return null;

  const orgCtx = await requireOrgContext(req, res);
  if (!orgCtx) return null;
  if (!assertWriteAccess(orgCtx, res, req)) return null;

  return adminCtx;
}

function teamOrgQuery(organizationId: string, teamId: string) {
  return {
    _id: teamId,
    organizationId: new mongoose.Types.ObjectId(organizationId),
  };
}

function serializeTeamListItem(team: any) {
  return {
    ...team,
    id: team._id.toString(),
    memberCount: team.members?.length || 0,
    members: (team.members ?? []).map((memberId: any) => memberId.toString()),
  };
}

export const getTeams: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    await ensureLegacyTeamMembersMigrated();

    const teams = await Team.find({ organizationId: ctx.org._id }).lean();
    res.json({
      teams: teams.map(serializeTeamListItem),
    });
  } catch (error) {
    console.error("[Teams] Error in getTeams:", error);
    res.status(500).json({ error: "Failed to fetch teams" });
  }
};

export const createTeam: RequestHandler = async (req, res) => {
  const adminCtx = await requireTeamMutationAccess(req, res);
  if (!adminCtx) return;

  try {
    const data = teamCreateSchema.parse(req.body);

    const team = await Team.create({
      ...data,
      organizationId: new mongoose.Types.ObjectId(adminCtx.organizationId),
      createdById: new mongoose.Types.ObjectId(adminCtx.userId),
      members: [new mongoose.Types.ObjectId(adminCtx.userId)],
    });

    await createInitialTeamMember({
      teamId: team._id,
      userId: adminCtx.userId,
      organizationId: adminCtx.organizationId,
    });

    const refreshed = await Team.findById(team._id).lean();
    res.status(201).json(serializeTeamListItem(refreshed));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[Teams] Error in createTeam:", error);
    res.status(500).json({ error: "Failed to create team" });
  }
};

export const updateTeam: RequestHandler = async (req, res) => {
  const adminCtx = await requireTeamMutationAccess(req, res);
  if (!adminCtx) return;

  try {
    const { id } = req.params;
    const data = teamUpdateSchema.parse(req.body);

    const team = await Team.findOne(teamOrgQuery(adminCtx.organizationId, id as string));
    if (!team) return res.status(404).json({ error: "Team not found" });

    if (data.name) team.name = data.name;
    if (data.description !== undefined) team.description = data.description;
    if (data.icon) team.icon = data.icon;
    if (data.color) team.color = data.color;
    if (data.attachments !== undefined) {
      await assertOrgAttachmentUrls(adminCtx.organizationId, data.attachments);
      team.attachments = data.attachments;
    }
    if (data.memberIds) {
      const uniqueIds = Array.from(new Set(data.memberIds));
      if (uniqueIds.length !== data.memberIds.length) {
        return res.status(400).json({ error: "Duplicate members are not allowed" });
      }

      const users = await User.find({ _id: { $in: uniqueIds } }).lean();
      if (users.length !== uniqueIds.length) {
        return res.status(400).json({ error: "One or more user IDs are invalid or do not exist" });
      }

      const crossOrg = users.some(
        (u: any) => u.organizationId?.toString() !== adminCtx.organizationId.toString()
      );
      if (crossOrg) {
        return res.status(400).json({ error: "One or more users do not belong to your organization" });
      }

      await replaceTeamMembers({
        teamId: team._id,
        organizationId: adminCtx.organizationId,
        userIds: uniqueIds,
        invitedById: adminCtx.userId,
      });
    } else {
      await team.save();
    }

    const refreshed = await Team.findById(team._id).lean();
    res.json(serializeTeamListItem(refreshed));
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[Teams] Error in updateTeam:", error);
    res.status(500).json({ error: "Failed to update team" });
  }
};

export const deleteTeam: RequestHandler = async (req, res) => {
  const adminCtx = await requireTeamMutationAccess(req, res);
  if (!adminCtx) return;

  try {
    const { id } = req.params;
    const confirmSoleAdmin =
      req.query.confirmSoleAdmin === "true" ||
      (req.body && typeof req.body === "object" && (req.body as { confirmSoleAdmin?: boolean }).confirmSoleAdmin);

    const team = await Team.findOne(teamOrgQuery(adminCtx.organizationId, id as string)).lean();
    if (!team) return res.status(404).json({ error: "Team not found" });

    const [adminCount, memberCount] = await Promise.all([
      countTeamAdmins(id as string),
      countTeamMembers(id as string),
    ]);
    if (adminCount === 1 && memberCount > 1 && !confirmSoleAdmin) {
      return res.status(409).json({
        error: "sole_admin_requires_confirmation",
        message: "This team has a single admin with other members. Confirm to delete anyway.",
      });
    }

    const result = await (Team as any).deleteOne(teamOrgQuery(adminCtx.organizationId, id as string));
    if (result.deletedCount === 0) return res.status(404).json({ error: "Team not found" });

    await deleteTeamMembersForTeam(id as string);

    await (Task as any).updateMany(
      { teamId: id, organizationId: adminCtx.organizationId },
      { $set: { teamId: null } }
    );

    await (NoticeChannel as any).updateMany(
      { teamId: id, organizationId: adminCtx.organizationId },
      { $set: { teamId: null } }
    );

    await (Notice as any).updateMany(
      { organizationId: adminCtx.organizationId },
      { $pull: { audienceTeamIds: id } }
    );

    await (Project as any).updateMany(
      { primaryTeamId: id, organizationId: adminCtx.organizationId },
      { $set: { primaryTeamId: null } }
    );

    res.json({ success: true });
  } catch (error) {
    console.error("[Teams] Error in deleteTeam:", error);
    res.status(500).json({ error: "Failed to delete team" });
  }
};

export const getTeamById: RequestHandler = async (req, res) => {
  try {
    const ctx = await requireOrgContext(req, res);
    if (!ctx) return;

    await ensureLegacyTeamMembersMigrated();

    const { id } = req.params;
    const team = await Team.findOne({ _id: id, organizationId: ctx.org._id }).lean();
    if (!team) return res.status(404).json({ error: "Team not found" });

    const members = await getTeamMembersWithUsers(id as string, ctx.org._id);

    res.json({
      ...serializeTeamListItem(team),
      members,
    });
  } catch (error) {
    console.error("[Teams] Error in getTeamById:", error);
    res.status(500).json({ error: "Failed to fetch team" });
  }
};

export const addTeamMember: RequestHandler = async (req, res) => {
  const adminCtx = await requireTeamMutationAccess(req, res);
  if (!adminCtx) return;

  try {
    const { id } = req.params;
    const { memberId } = req.body;

    if (!memberId || !mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({ error: "Invalid member ID" });
    }

    const team = await Team.findOne(teamOrgQuery(adminCtx.organizationId, id as string));
    if (!team) return res.status(404).json({ error: "Team not found" });

    const userToVerify = await User.findById(memberId).lean();
    if (!userToVerify || userToVerify.organizationId?.toString() !== adminCtx.organizationId.toString()) {
      return res.status(400).json({ error: "User does not belong to your organization" });
    }

    try {
      await addTeamMemberRecord({
        teamId: team._id,
        userId: memberId,
        organizationId: adminCtx.organizationId,
        invitedById: adminCtx.userId,
      });
    } catch (error) {
      if (error instanceof Error && error.message === "ALREADY_MEMBER") {
        return res.status(400).json({ error: "User is already a member of this team" });
      }
      throw error;
    }

    const refreshed = await Team.findById(team._id).lean();
    res.json({ success: true, team: serializeTeamListItem(refreshed) });
  } catch (error) {
    console.error("[Teams] Error in addTeamMember:", error);
    res.status(500).json({ error: "Failed to add team member" });
  }
};

export const removeTeamMember: RequestHandler = async (req, res) => {
  const adminCtx = await requireTeamMutationAccess(req, res);
  if (!adminCtx) return;

  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const memberId = Array.isArray(req.params.memberId) ? req.params.memberId[0] : req.params.memberId;

    if (!memberId || !mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({ error: "Invalid member ID" });
    }

    const team = await Team.findOne(teamOrgQuery(adminCtx.organizationId, id as string));
    if (!team) return res.status(404).json({ error: "Team not found" });

    try {
      await removeTeamMemberRecord({ teamId: team._id, userId: memberId });
    } catch (error) {
      if (error instanceof Error && error.message === "NOT_MEMBER") {
        return res.status(404).json({ error: "User is not a member of this team" });
      }
      throw error;
    }

    const refreshed = await Team.findById(team._id).lean();
    res.json({ success: true, team: serializeTeamListItem(refreshed) });
  } catch (error) {
    console.error("[Teams] Error in removeTeamMember:", error);
    res.status(500).json({ error: "Failed to remove team member" });
  }
};

const teamMemberRoleSchema = z.object({
  role: z.enum(["admin", "lead", "member", "viewer"]),
});

const transferTeamAdminSchema = z.object({
  toUserId: z.string().refine((id) => mongoose.Types.ObjectId.isValid(id), "Invalid user id"),
  fromUserId: z
    .string()
    .refine((id) => mongoose.Types.ObjectId.isValid(id), "Invalid user id")
    .optional(),
});

export const patchTeamMemberRole: RequestHandler = async (req, res) => {
  const adminCtx = await requireTeamMutationAccess(req, res);
  if (!adminCtx) return;

  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const memberId = Array.isArray(req.params.memberId) ? req.params.memberId[0] : req.params.memberId;
    const { role } = teamMemberRoleSchema.parse(req.body);

    if (!memberId || !mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({ error: "Invalid member ID" });
    }

    const team = await Team.findOne(teamOrgQuery(adminCtx.organizationId, id as string));
    if (!team) return res.status(404).json({ error: "Team not found" });

    const userToVerify = await User.findById(memberId).lean();
    if (!userToVerify || userToVerify.organizationId?.toString() !== adminCtx.organizationId.toString()) {
      return res.status(400).json({ error: "User does not belong to your organization" });
    }

    try {
      await updateTeamMemberRoleRecord({
        teamId: team._id,
        userId: memberId,
        organizationId: adminCtx.organizationId,
        role,
      });
    } catch (error) {
      if (error instanceof Error && error.message === "NOT_MEMBER") {
        return res.status(404).json({ error: "User is not a member of this team" });
      }
      if (error instanceof Error && error.message === "LAST_ADMIN") {
        return res.status(400).json({ error: "Cannot demote the last team admin" });
      }
      throw error;
    }

    const refreshed = await Team.findById(team._id).lean();
    const members = await getTeamMembersWithUsers(id as string, adminCtx.organizationId);
    res.json({ success: true, team: { ...serializeTeamListItem(refreshed), members } });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[Teams] Error in patchTeamMemberRole:", error);
    res.status(500).json({ error: "Failed to update team member role" });
  }
};

export const transferTeamAdmin: RequestHandler = async (req, res) => {
  const adminCtx = await requireTeamMutationAccess(req, res);
  if (!adminCtx) return;

  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = transferTeamAdminSchema.parse(req.body);

    const team = await Team.findOne(teamOrgQuery(adminCtx.organizationId, id as string));
    if (!team) return res.status(404).json({ error: "Team not found" });

    const toUser = await User.findById(data.toUserId).lean();
    if (!toUser || toUser.organizationId?.toString() !== adminCtx.organizationId.toString()) {
      return res.status(400).json({ error: "User does not belong to your organization" });
    }

    try {
      await transferTeamAdminRecord({
        teamId: team._id,
        organizationId: adminCtx.organizationId,
        toUserId: data.toUserId,
        fromUserId: data.fromUserId ?? adminCtx.userId,
      });
    } catch (error) {
      if (error instanceof Error && error.message === "NOT_MEMBER") {
        return res.status(404).json({ error: "User is not a member of this team" });
      }
      throw error;
    }

    try {
      const { actorDisplayName, logOrgActivity } = await import("../lib/orgActivityLog");
      void logOrgActivity({
        organizationId: adminCtx.organizationId,
        action: "team_admin_transferred",
        actorUserId: adminCtx.userId,
        actorName: adminCtx.userName,
        targetUserId: data.toUserId,
        details: { teamId: id, fromUserId: data.fromUserId ?? adminCtx.userId },
      });
    } catch {
      /* ignore */
    }

    const refreshed = await Team.findById(team._id).lean();
    const members = await getTeamMembersWithUsers(id as string, adminCtx.organizationId);
    res.json({ success: true, team: { ...serializeTeamListItem(refreshed), members } });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.errors });
    console.error("[Teams] Error in transferTeamAdmin:", error);
    res.status(500).json({ error: "Failed to transfer team admin" });
  }
};
