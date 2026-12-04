import mongoose from "mongoose";
import { Team, TeamMember, User, type TeamMemberRole } from "../models";

export type PopulatedTeamMember = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string;
  status?: string;
  orgRole?: string;
  teamRole: TeamMemberRole;
  joinedAt: string;
};

function toObjectId(value: string | mongoose.Types.ObjectId) {
  return typeof value === "string" ? new mongoose.Types.ObjectId(value) : value;
}

export async function syncTeamMembersCache(teamId: string | mongoose.Types.ObjectId) {
  const objectTeamId = toObjectId(teamId);
  const memberIds = await TeamMember.find({ teamId: objectTeamId })
    .select("userId")
    .lean();
  await Team.updateOne(
    { _id: objectTeamId },
    { $set: { members: memberIds.map((m) => m.userId) } }
  );
}

export async function countTeamMembers(teamId: string | mongoose.Types.ObjectId) {
  return TeamMember.countDocuments({ teamId: toObjectId(teamId) });
}

export async function getTeamMemberUserIds(teamId: string | mongoose.Types.ObjectId) {
  const records = await TeamMember.find({ teamId: toObjectId(teamId) }).select("userId").lean();
  return records.map((r) => r.userId.toString());
}

export async function getTeamMembersWithUsers(
  teamId: string | mongoose.Types.ObjectId,
  organizationId: string | mongoose.Types.ObjectId
): Promise<PopulatedTeamMember[]> {
  const records = await TeamMember.find({
    teamId: toObjectId(teamId),
    organizationId: toObjectId(organizationId),
  })
    .sort({ joinedAt: 1 })
    .lean();

  if (!records.length) return [];

  const users = await User.find({ _id: { $in: records.map((r) => r.userId) } })
    .select("firstName lastName email avatarUrl role")
    .lean();
  const userMap = new Map(users.map((u: any) => [u._id.toString(), u]));

  return records.flatMap((record): PopulatedTeamMember[] => {
      const user = userMap.get(record.userId.toString());
      if (!user) return [];
      return [{
        id: user._id.toString(),
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        avatarUrl: user.avatarUrl,
        orgRole: user.role as string | undefined,
        teamRole: record.role as TeamMemberRole,
        joinedAt: (record.joinedAt ?? record.createdAt ?? new Date()).toISOString(),
      }];
    });
}

export async function createInitialTeamMember(options: {
  teamId: string | mongoose.Types.ObjectId;
  userId: string | mongoose.Types.ObjectId;
  organizationId: string | mongoose.Types.ObjectId;
}) {
  await TeamMember.create({
    teamId: toObjectId(options.teamId),
    userId: toObjectId(options.userId),
    organizationId: toObjectId(options.organizationId),
    role: "admin",
    joinedAt: new Date(),
    invitedById: toObjectId(options.userId),
  });
  await syncTeamMembersCache(options.teamId);
}

export async function addTeamMemberRecord(options: {
  teamId: string | mongoose.Types.ObjectId;
  userId: string | mongoose.Types.ObjectId;
  organizationId: string | mongoose.Types.ObjectId;
  role?: TeamMemberRole;
  invitedById?: string | mongoose.Types.ObjectId;
}) {
  const existing = await TeamMember.findOne({
    teamId: toObjectId(options.teamId),
    userId: toObjectId(options.userId),
  }).lean();
  if (existing) {
    throw new Error("ALREADY_MEMBER");
  }

  await TeamMember.create({
    teamId: toObjectId(options.teamId),
    userId: toObjectId(options.userId),
    organizationId: toObjectId(options.organizationId),
    role: options.role ?? "member",
    joinedAt: new Date(),
    invitedById: options.invitedById ? toObjectId(options.invitedById) : undefined,
  });
  await syncTeamMembersCache(options.teamId);
}

export async function removeTeamMemberRecord(options: {
  teamId: string | mongoose.Types.ObjectId;
  userId: string | mongoose.Types.ObjectId;
}) {
  const result = await TeamMember.deleteOne({
    teamId: toObjectId(options.teamId),
    userId: toObjectId(options.userId),
  });
  if (result.deletedCount === 0) {
    throw new Error("NOT_MEMBER");
  }
  await syncTeamMembersCache(options.teamId);
}

export async function replaceTeamMembers(options: {
  teamId: string | mongoose.Types.ObjectId;
  organizationId: string | mongoose.Types.ObjectId;
  userIds: string[];
  invitedById?: string | mongoose.Types.ObjectId;
}) {
  const teamObjectId = toObjectId(options.teamId);
  const orgObjectId = toObjectId(options.organizationId);
  const uniqueUserIds = Array.from(new Set(options.userIds));

  const existing = await TeamMember.find({ teamId: teamObjectId }).lean();
  const roleByUserId = new Map(existing.map((r) => [r.userId.toString(), r.role as TeamMemberRole]));

  let hasAdmin = uniqueUserIds.some((id) => roleByUserId.get(id) === "admin");
  const normalizedRoles = uniqueUserIds.map((userId, index) => {
    const preserved = roleByUserId.get(userId);
    if (preserved) return preserved;
    if (!hasAdmin && index === 0) {
      hasAdmin = true;
      return "admin" as TeamMemberRole;
    }
    return "member" as TeamMemberRole;
  });

  if (!normalizedRoles.some((role) => role === "admin") && normalizedRoles.length > 0) {
    normalizedRoles[0] = "admin";
  }

  await TeamMember.deleteMany({
    teamId: teamObjectId,
    userId: { $nin: uniqueUserIds.map((id) => toObjectId(id)) },
  });

  for (let i = 0; i < uniqueUserIds.length; i += 1) {
    const userId = uniqueUserIds[i];
    const role = normalizedRoles[i];
    await TeamMember.findOneAndUpdate(
      { teamId: teamObjectId, userId: toObjectId(userId) },
      {
        $set: {
          organizationId: orgObjectId,
          role,
        },
        $setOnInsert: {
          joinedAt: new Date(),
          invitedById: options.invitedById ? toObjectId(options.invitedById) : undefined,
        },
      },
      { upsert: true, new: true }
    );
  }

  await syncTeamMembersCache(teamObjectId);
}

export async function deleteTeamMembersForTeam(teamId: string | mongoose.Types.ObjectId) {
  await TeamMember.deleteMany({ teamId: toObjectId(teamId) });
}

export async function removeUserFromAllTeamMemberships(options: {
  organizationId: string | mongoose.Types.ObjectId;
  userId: string | mongoose.Types.ObjectId;
}) {
  const orgObjectId = toObjectId(options.organizationId);
  const userObjectId = toObjectId(options.userId);

  const affectedTeams = await TeamMember.find({
    organizationId: orgObjectId,
    userId: userObjectId,
  })
    .select("teamId")
    .lean();

  await TeamMember.deleteMany({
    organizationId: orgObjectId,
    userId: userObjectId,
  });

  await Team.updateMany({ organizationId: orgObjectId }, { $pull: { members: userObjectId } });

  for (const record of affectedTeams) {
    await syncTeamMembersCache(record.teamId);
  }
}

export async function countTeamAdmins(teamId: string | mongoose.Types.ObjectId) {
  return TeamMember.countDocuments({ teamId: toObjectId(teamId), role: "admin" });
}

export async function updateTeamMemberRoleRecord(options: {
  teamId: string | mongoose.Types.ObjectId;
  userId: string | mongoose.Types.ObjectId;
  organizationId: string | mongoose.Types.ObjectId;
  role: TeamMemberRole;
}) {
  const teamObjectId = toObjectId(options.teamId);
  const userObjectId = toObjectId(options.userId);
  const orgObjectId = toObjectId(options.organizationId);

  const record = await TeamMember.findOne({
    teamId: teamObjectId,
    userId: userObjectId,
    organizationId: orgObjectId,
  }).lean();

  if (!record) throw new Error("NOT_MEMBER");

  if (record.role === "admin" && options.role !== "admin") {
    const adminCount = await countTeamAdmins(teamObjectId);
    if (adminCount <= 1) throw new Error("LAST_ADMIN");
  }

  await TeamMember.updateOne({ _id: record._id }, { $set: { role: options.role } });
  await syncTeamMembersCache(teamObjectId);
}

export async function transferTeamAdminRecord(options: {
  teamId: string | mongoose.Types.ObjectId;
  organizationId: string | mongoose.Types.ObjectId;
  toUserId: string | mongoose.Types.ObjectId;
  fromUserId?: string | mongoose.Types.ObjectId;
}) {
  const teamObjectId = toObjectId(options.teamId);
  const orgObjectId = toObjectId(options.organizationId);
  const toUserObjectId = toObjectId(options.toUserId);

  const toRecord = await TeamMember.findOne({
    teamId: teamObjectId,
    userId: toUserObjectId,
    organizationId: orgObjectId,
  }).lean();
  if (!toRecord) throw new Error("NOT_MEMBER");

  await TeamMember.updateOne({ _id: toRecord._id }, { $set: { role: "admin" } });

  if (options.fromUserId) {
    const fromUserObjectId = toObjectId(options.fromUserId);
    const fromRecord = await TeamMember.findOne({
      teamId: teamObjectId,
      userId: fromUserObjectId,
      organizationId: orgObjectId,
    }).lean();
    if (fromRecord?.role === "admin" && fromUserObjectId.toString() !== toUserObjectId.toString()) {
      await TeamMember.updateOne({ _id: fromRecord._id }, { $set: { role: "lead" } });
    }
  }

  await syncTeamMembersCache(teamObjectId);
}

export async function migrateLegacyTeamMembers() {
  const teams = await Team.find({}).select("_id organizationId members createdById createdAt").lean();
  let created = 0;
  let skipped = 0;

  for (const team of teams) {
    const teamId = team._id;
    const existingCount = await TeamMember.countDocuments({ teamId });
    if (existingCount > 0) {
      skipped += 1;
      await syncTeamMembersCache(teamId);
      continue;
    }

    const memberIds = (team.members ?? []).map((id: any) => id.toString());
    if (memberIds.length === 0) continue;

    const adminId =
      team.createdById?.toString() ??
      memberIds[0];
    const joinedAt = team.createdAt ?? new Date();

    for (const memberId of memberIds) {
      await TeamMember.create({
        teamId,
        userId: new mongoose.Types.ObjectId(memberId),
        organizationId: team.organizationId,
        role: memberId === adminId ? "admin" : "member",
        joinedAt,
      });
      created += 1;
    }

    await syncTeamMembersCache(teamId);
  }

  return { created, skipped, teams: teams.length };
}
