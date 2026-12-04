import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createServer } from "../index";
import { Team, User, Organization, Task, Notice, NoticeChannel, Project } from "../models";

vi.mock("../services/teamMembers", () => ({
  migrateLegacyTeamMembers: vi.fn().mockResolvedValue({ created: 0, skipped: 0, teams: 0 }),
  createInitialTeamMember: vi.fn().mockResolvedValue(undefined),
  addTeamMemberRecord: vi.fn().mockResolvedValue(undefined),
  removeTeamMemberRecord: vi.fn().mockResolvedValue(undefined),
  replaceTeamMembers: vi.fn().mockResolvedValue(undefined),
  deleteTeamMembersForTeam: vi.fn().mockResolvedValue(undefined),
  getTeamMembersWithUsers: vi.fn().mockResolvedValue([]),
  removeUserFromAllTeamMemberships: vi.fn().mockResolvedValue(undefined),
  countTeamAdmins: vi.fn().mockResolvedValue(1),
  countTeamMembers: vi.fn().mockResolvedValue(1),
  updateTeamMemberRoleRecord: vi.fn().mockResolvedValue(undefined),
  transferTeamAdminRecord: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../models", () => ({
  Team: {
    find: vi.fn(),
    findOne: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    deleteOne: vi.fn(),
    updateMany: vi.fn(),
  },
  User: {
    findById: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
  },
  Organization: {
    findById: vi.fn(),
  },
  Task: {
    updateMany: vi.fn(),
  },
  Notice: {
    updateMany: vi.fn(),
  },
  NoticeChannel: {
    updateMany: vi.fn(),
  },
  Project: {
    updateMany: vi.fn(),
  },
}));

vi.mock("../lib/orgSubscription", () => ({
  ensureOrganizationBilling: vi.fn(async (org: any) => org),
  syncOrganizationSeatCount: vi.fn(),
}));

vi.mock("mongoose", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    default: {
      ...actual.default,
      connection: { readyState: 1 },
    },
    connection: { readyState: 1 },
  };
});

function mockOrgUser(
  userId: mongoose.Types.ObjectId,
  orgId: mongoose.Types.ObjectId,
  role: "owner" | "admin" | "member" = "member",
  subscriptionOverrides?: Record<string, unknown>
) {
  const userDoc = {
    _id: userId,
    organizationId: orgId,
    role,
    firstName: "Test",
    lastName: "User",
    email: "test@example.com",
  };
  const findByIdPromise = Object.assign(Promise.resolve(userDoc), {
    lean: vi.fn().mockResolvedValue(userDoc),
  });
  (User.findById as any).mockReturnValue(findByIdPromise);

  (Organization.findById as any).mockResolvedValue({
    _id: orgId,
    subscription: {
      plan: "team",
      status: "active",
      seatLimit: 10,
      limits: {
        modules: ["tasks", "teams"],
        maxActiveSprints: 5,
        canCompleteSprint: true,
        storageBytes: 1_000_000,
      },
      ...subscriptionOverrides,
    },
    usage: { seatCount: 1 },
    save: vi.fn(),
  });
}

describe("Team Routes — authorization", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const orgBId = new mongoose.Types.ObjectId();
  const adminUserId = new mongoose.Types.ObjectId();
  const memberUserId = new mongoose.Types.ObjectId();
  const teamAId = new mongoose.Types.ObjectId();
  const teamBId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("rejects unauthenticated GET /api/teams", async () => {
    const response = await request(app).get("/api/teams");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
    expect(Team.find).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated GET /api/teams/:id", async () => {
    const response = await request(app).get(`/api/teams/${teamAId.toString()}`);
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
    expect(Team.findOne).not.toHaveBeenCalled();
  });

  it("allows org member GET /api/teams via requireOrgContext", async () => {
    mockOrgUser(memberUserId, orgAId, "member");

    (Team.find as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue([
        {
          _id: teamAId,
          name: "Engineering",
          organizationId: orgAId,
          members: [memberUserId],
        },
      ]),
    });

    const response = await request(app)
      .get("/api/teams")
      .set("x-user-id", memberUserId.toString());

    expect(response.status).toBe(200);
    expect(Team.find).toHaveBeenCalledWith({ organizationId: orgAId });
    expect(response.body.teams).toHaveLength(1);
    expect(response.body.teams[0].name).toBe("Engineering");
  });

  it("rejects admin team mutations when org is read-only (past_due)", async () => {
    mockOrgUser(adminUserId, orgAId, "admin", { status: "past_due" });

    const createRes = await request(app)
      .post("/api/teams")
      .set("x-user-id", adminUserId.toString())
      .send({ name: "Blocked Team" });
    expect(createRes.status).toBe(403);
    expect(createRes.body.error).toBe("read_only");
    expect(Team.create).not.toHaveBeenCalled();

    const patchRes = await request(app)
      .patch(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", adminUserId.toString())
      .send({ name: "Renamed" });
    expect(patchRes.status).toBe(403);
    expect(patchRes.body.error).toBe("read_only");
    expect(Team.findOne).not.toHaveBeenCalled();

    const deleteRes = await request(app)
      .delete(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", adminUserId.toString());
    expect(deleteRes.status).toBe(403);
    expect(deleteRes.body.error).toBe("read_only");
    expect(Team.deleteOne).not.toHaveBeenCalled();

    const addMemberRes = await request(app)
      .post(`/api/teams/${teamAId.toString()}/members`)
      .set("x-user-id", adminUserId.toString())
      .send({ memberId: memberUserId.toString() });
    expect(addMemberRes.status).toBe(403);
    expect(addMemberRes.body.error).toBe("read_only");
    expect(Team.findOne).not.toHaveBeenCalled();
  });

  it("rejects member role DELETE /api/teams/:id with 403", async () => {
    mockOrgUser(memberUserId, orgAId, "member");

    const response = await request(app)
      .delete(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", memberUserId.toString());

    expect(response.status).toBe(403);
    expect(response.body.error).toBe("Unauthorized: Admin privileges required");
    expect(Team.deleteOne).not.toHaveBeenCalled();
  });

  it("rejects member role PATCH /api/teams/:id with 403", async () => {
    mockOrgUser(memberUserId, orgAId, "member");

    const response = await request(app)
      .patch(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", memberUserId.toString())
      .send({ name: "Renamed" });

    expect(response.status).toBe(403);
    expect(Team.findOne).not.toHaveBeenCalled();
  });

  it("rejects member role POST /api/teams with 403", async () => {
    mockOrgUser(memberUserId, orgAId, "member");

    const response = await request(app)
      .post("/api/teams")
      .set("x-user-id", memberUserId.toString())
      .send({ name: "New Team" });

    expect(response.status).toBe(403);
    expect(Team.create).not.toHaveBeenCalled();
  });

  it("rejects member role POST /api/teams/:id/members with 403", async () => {
    mockOrgUser(memberUserId, orgAId, "member");
    const otherMemberId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .post(`/api/teams/${teamAId.toString()}/members`)
      .set("x-user-id", memberUserId.toString())
      .send({ memberId: otherMemberId.toString() });

    expect(response.status).toBe(403);
    expect(Team.findOne).not.toHaveBeenCalled();
  });

  it("rejects member role DELETE /api/teams/:id/members/:memberId with 403", async () => {
    mockOrgUser(memberUserId, orgAId, "member");
    const targetMemberId = new mongoose.Types.ObjectId();

    const response = await request(app)
      .delete(`/api/teams/${teamAId.toString()}/members/${targetMemberId.toString()}`)
      .set("x-user-id", memberUserId.toString());

    expect(response.status).toBe(403);
    expect(Team.findOne).not.toHaveBeenCalled();
  });

  it("allows admin role DELETE /api/teams/:id", async () => {
    mockOrgUser(adminUserId, orgAId, "admin");

    (Team.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue({ _id: teamAId, organizationId: orgAId }),
    });
    (Team.deleteOne as any).mockResolvedValue({ deletedCount: 1 });

    const response = await request(app)
      .delete(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", adminUserId.toString());

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Team.deleteOne).toHaveBeenCalledWith({
      _id: teamAId.toString(),
      organizationId: orgAId,
    });
  });

  it("returns 404 when org A admin deletes org B team", async () => {
    mockOrgUser(adminUserId, orgAId, "admin");

    (Team.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });
    (Team.deleteOne as any).mockResolvedValue({ deletedCount: 0 });

    const response = await request(app)
      .delete(`/api/teams/${teamBId.toString()}`)
      .set("x-user-id", adminUserId.toString());

    expect(response.status).toBe(404);
    expect(Team.deleteOne).not.toHaveBeenCalled();
  });

  it("returns 404 when org A user reads org B team by id", async () => {
    mockOrgUser(memberUserId, orgAId, "member");

    (Team.findOne as any).mockReturnValue({
      populate: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .get(`/api/teams/${teamBId.toString()}`)
      .set("x-user-id", memberUserId.toString());

    expect(response.status).toBe(404);
    expect(Team.findOne).toHaveBeenCalledWith({
      _id: teamBId.toString(),
      organizationId: orgAId,
    });
  });

  it("returns 404 when org A admin PATCHes org B team", async () => {
    mockOrgUser(adminUserId, orgAId, "admin");

    (Team.findOne as any).mockResolvedValue(null);

    const response = await request(app)
      .patch(`/api/teams/${teamBId.toString()}`)
      .set("x-user-id", adminUserId.toString())
      .send({ name: "Hacked" });

    expect(response.status).toBe(404);
    expect(Team.findOne).toHaveBeenCalledWith({
      _id: teamBId.toString(),
      organizationId: orgAId,
    });
  });

  it("allows owner role POST /api/teams", async () => {
    const ownerUserId = new mongoose.Types.ObjectId();
    mockOrgUser(ownerUserId, orgAId, "owner");

    const createdTeam = {
      _id: teamAId,
      name: "Engineering",
      organizationId: orgAId,
      members: [ownerUserId],
    };

    (Team.create as any).mockResolvedValue(createdTeam);
    (Team.findById as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(createdTeam),
    });

    const { createInitialTeamMember } = await import("../services/teamMembers");

    const response = await request(app)
      .post("/api/teams")
      .set("x-user-id", ownerUserId.toString())
      .send({ name: "Engineering" });

    expect(response.status).toBe(201);
    expect(Team.create).toHaveBeenCalledTimes(1);
    expect(createInitialTeamMember).toHaveBeenCalledWith({
      teamId: teamAId,
      userId: ownerUserId.toString(),
      organizationId: orgAId.toString(),
    });
    const createPayload = (Team.create as any).mock.calls[0][0];
    expect(createPayload.name).toBe("Engineering");
    expect(createPayload.organizationId.toString()).toBe(orgAId.toString());
    expect(createPayload.members[0].toString()).toBe(ownerUserId.toString());
  });

  it("returns 400 when adding a member who belongs to a different organization", async () => {
    const adminUserId = new mongoose.Types.ObjectId();
    const foreignMemberId = new mongoose.Types.ObjectId();
    
    // Admin belongs to Org A
    mockOrgUser(adminUserId, orgAId, "admin");

    // The team belongs to Org A
    const team = {
      _id: teamAId,
      name: "Engineering",
      organizationId: orgAId,
      members: [adminUserId],
      save: vi.fn().mockResolvedValue(true),
    };

    (Team.findOne as any).mockResolvedValue(team);

    // Mock search for user to return a profile in Org B
    (User.findById as any).mockImplementation((id: any) => {
      const idStr = id?.toString();
      if (idStr === adminUserId.toString()) {
        return {
          lean: vi.fn().mockResolvedValue({
            _id: adminUserId,
            organizationId: orgAId,
            role: "admin",
          }),
        };
      }
      if (idStr === foreignMemberId.toString()) {
        return {
          lean: vi.fn().mockResolvedValue({
            _id: foreignMemberId,
            organizationId: orgBId, // different organization
            role: "member",
          }),
        };
      }
      return null;
    });

    const response = await request(app)
      .post(`/api/teams/${teamAId.toString()}/members`)
      .set("x-user-id", adminUserId.toString())
      .send({ memberId: foreignMemberId.toString() });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("User does not belong to your organization");
    expect(team.save).not.toHaveBeenCalled();
  });

  it("returns 429/403 or 400 when PATCHing member list with cross-org member", async () => {
    const adminUserId = new mongoose.Types.ObjectId();
    const partnerMemberId = new mongoose.Types.ObjectId();
    const foreignMemberId = new mongoose.Types.ObjectId();

    mockOrgUser(adminUserId, orgAId, "admin");

    const team = {
      _id: teamAId,
      name: "Engineering",
      organizationId: orgAId,
      members: [adminUserId],
      save: vi.fn().mockResolvedValue(true),
    };

    (Team.findOne as any).mockResolvedValue(team);

    // Mock User.find to return one same-org user and one cross-org user
    (User.find as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue([
        { _id: partnerMemberId, organizationId: orgAId },
        { _id: foreignMemberId, organizationId: orgBId },
      ]),
    });

    const response = await request(app)
      .patch(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", adminUserId.toString())
      .send({ memberIds: [partnerMemberId.toString(), foreignMemberId.toString()] });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("One or more users do not belong to your organization");
    expect(team.save).not.toHaveBeenCalled();
  });

  it("returns 400 when PATCHing member list with duplicate member IDs", async () => {
    const adminUserId = new mongoose.Types.ObjectId();
    const memberId = new mongoose.Types.ObjectId();

    mockOrgUser(adminUserId, orgAId, "admin");

    const team = {
      _id: teamAId,
      name: "Engineering",
      organizationId: orgAId,
      members: [adminUserId],
      save: vi.fn().mockResolvedValue(true),
    };

    (Team.findOne as any).mockResolvedValue(team);

    const response = await request(app)
      .patch(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", adminUserId.toString())
      .send({ memberIds: [memberId.toString(), memberId.toString()] });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Duplicate members are not allowed");
    expect(team.save).not.toHaveBeenCalled();
  });

  it("verifies cascade cleanup updates are successfully triggered when team is deleted", async () => {
    mockOrgUser(adminUserId, orgAId, "admin");

    (Team.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue({ _id: teamAId, organizationId: orgAId }),
    });
    (Team.deleteOne as any).mockResolvedValue({ deletedCount: 1 });
    (Task.updateMany as any).mockResolvedValue({});
    (Notice.updateMany as any).mockResolvedValue({});
    (NoticeChannel.updateMany as any).mockResolvedValue({});
    (Project.updateMany as any).mockResolvedValue({});

    const response = await request(app)
      .delete(`/api/teams/${teamAId.toString()}`)
      .set("x-user-id", adminUserId.toString());

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(Team.deleteOne).toHaveBeenCalledWith({
      _id: teamAId.toString(),
      organizationId: orgAId,
    });
    const { deleteTeamMembersForTeam } = await import("../services/teamMembers");
    expect(deleteTeamMembersForTeam).toHaveBeenCalledWith(teamAId.toString());
    expect(Task.updateMany).toHaveBeenCalledWith(
      { teamId: teamAId.toString(), organizationId: orgAId.toString() },
      { $set: { teamId: null } }
    );
    expect(NoticeChannel.updateMany).toHaveBeenCalledWith(
      { teamId: teamAId.toString(), organizationId: orgAId.toString() },
      { $set: { teamId: null } }
    );
    expect(Notice.updateMany).toHaveBeenCalledWith(
      { organizationId: orgAId.toString() },
      { $pull: { audienceTeamIds: teamAId.toString() } }
    );
    expect(Project.updateMany).toHaveBeenCalledWith(
      { primaryTeamId: teamAId.toString(), organizationId: orgAId.toString() },
      { $set: { primaryTeamId: null } }
    );
  });

  it("verifies user is pulled from all teams when user is removed from organization", async () => {
    const adminUserId = new mongoose.Types.ObjectId();
    const memberToRemoveId = new mongoose.Types.ObjectId();

    mockOrgUser(adminUserId, orgAId, "admin");

    (User.findOne as any).mockResolvedValue({
      _id: memberToRemoveId,
      organizationId: orgAId,
      role: "member",
      email: "removeme@example.com",
      save: vi.fn().mockResolvedValue(true),
    });

    const { removeUserFromAllTeamMemberships } = await import("../services/teamMembers");

    const response = await request(app)
      .delete(`/api/auth/members/${memberToRemoveId.toString()}`)
      .set("x-user-id", adminUserId.toString());

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(removeUserFromAllTeamMemberships).toHaveBeenCalledWith({
      organizationId: orgAId,
      userId: memberToRemoveId.toString(),
    });
  });
});
