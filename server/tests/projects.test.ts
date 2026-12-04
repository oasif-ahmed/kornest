import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createServer } from "../index";
import { Project, Task, User, Organization, Team } from "../models";

vi.mock("../models", () => ({
  Project: {
    find: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    create: vi.fn(),
    deleteOne: vi.fn(),
    updateOne: vi.fn(),
  },
  Task: {
    find: vi.fn(),
    countDocuments: vi.fn(),
  },
  User: {
    findById: vi.fn(),
    find: vi.fn(),
  },
  Organization: {
    findById: vi.fn(),
  },
  Team: {
    findOne: vi.fn(),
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

function mockOrgUser(userId: mongoose.Types.ObjectId, orgId: mongoose.Types.ObjectId) {
  (User.findById as any).mockReturnValue({
    lean: vi.fn().mockResolvedValue({
      _id: userId,
      organizationId: orgId,
    }),
  });

  (User.find as any).mockReturnValue({
    select: vi.fn().mockReturnThis(),
    lean: vi.fn().mockImplementation(async () => {
      // Default: treat queried users as belonging to org
      return [{ _id: userId }];
    }),
  });

  (Organization.findById as any).mockResolvedValue({
    _id: orgId,
    subscription: {
      plan: "team",
      seatLimit: 10,
      limits: {
        modules: ["tasks", "sprints", "docs"],
        maxActiveSprints: 5,
        canCompleteSprint: true,
        storageBytes: 1_000_000,
      },
    },
    usage: { seatCount: 1 },
    save: vi.fn(),
  });
}

describe("Project Routes — tenant isolation", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const orgBId = new mongoose.Types.ObjectId();
  const userAId = new mongoose.Types.ObjectId();
  const projectAId = new mongoose.Types.ObjectId();
  const projectBId = new mongoose.Types.ObjectId();
  const teamAId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("rejects unauthenticated GET /api/projects", async () => {
    const response = await request(app).get("/api/projects");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated GET /api/projects/:id", async () => {
    const response = await request(app).get(`/api/projects/${projectAId.toString()}`);
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated PATCH /api/projects/:id", async () => {
    const response = await request(app)
      .patch(`/api/projects/${projectAId.toString()}`)
      .send({ title: "Updated" });
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated POST /api/projects", async () => {
    const response = await request(app).post("/api/projects").send({
      title: "New Project",
      primaryTeamId: teamAId.toString(),
      portfolio: "Core Product",
      phase: "Planning",
      priority: "Medium",
      effort: "~3 Months",
    });
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("returns only org-scoped projects for authenticated user", async () => {
    mockOrgUser(userAId, orgAId);

    (Project.find as any).mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        {
          _id: projectAId,
          title: "Org A Project",
          organizationId: orgAId,
          milestones: [],
        },
      ]),
    });

    const response = await request(app)
      .get("/api/projects")
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(200);
    expect(Project.find).toHaveBeenCalledWith({ organizationId: orgAId });
    expect(response.body.projects).toHaveLength(1);
    expect(response.body.projects[0].title).toBe("Org A Project");
  });

  it("returns 404 when org A reads org B project by id", async () => {
    mockOrgUser(userAId, orgAId);

    (Project.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .get(`/api/projects/${projectBId.toString()}`)
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(404);
    expect(Project.findOne).toHaveBeenCalledWith({
      _id: projectBId.toString(),
      organizationId: orgAId,
    });
  });

  it("rejects cross-org PATCH with 404", async () => {
    mockOrgUser(userAId, orgAId);

    (Project.findOne as any).mockResolvedValue(null);

    const response = await request(app)
      .patch(`/api/projects/${projectBId.toString()}`)
      .set("x-user-id", userAId.toString())
      .send({ title: "Hacked" });

    expect(response.status).toBe(404);
  });

  it("rejects spoofed x-user-id when Bearer token user differs", async () => {
    const realUserId = userAId.toString();
    mockOrgUser(userAId, orgAId);

    const { signAuthToken } = await import("../lib/authToken");
    const token = signAuthToken(realUserId);
    const spoofedUserId = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
      .get("/api/projects")
      .set("Authorization", `Bearer ${token}`)
      .set("x-user-id", spoofedUserId);

    expect(response.status).toBe(401);
  });

  it("creates project with title and primary team", async () => {
    mockOrgUser(userAId, orgAId);

    (Team.findOne as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue({ _id: teamAId }),
    });

    const createdProject = {
      _id: projectAId,
      title: "Quick Project",
      portfolio: "Core Product",
      phase: "Planning",
      priority: "Medium",
      effort: "~3 Months",
      lifecycleStatus: "Planning",
      computedHealth: "On Track",
      organizationId: orgAId,
      primaryTeamId: teamAId,
      milestones: [],
      toObject() {
        return this;
      },
    };

    (Project.create as any).mockResolvedValue(createdProject);

    const response = await request(app)
      .post("/api/projects")
      .set("x-user-id", userAId.toString())
      .send({ title: "Quick Project", primaryTeamId: teamAId.toString() });

    expect(response.status).toBe(201);
    expect(Team.findOne).toHaveBeenCalledWith({
      _id: teamAId.toString(),
      organizationId: orgAId,
    });
    expect(Project.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Quick Project",
        portfolio: "Core Product",
        phase: "Planning",
        priority: "Medium",
        effort: "~3 Months",
        lifecycleStatus: "Planning",
        computedHealth: "On Track",
        organizationId: orgAId,
        ownerId: userAId,
        primaryTeamId: teamAId,
      })
    );
  });

  it("rejects create without primaryTeamId", async () => {
    mockOrgUser(userAId, orgAId);

    const response = await request(app)
      .post("/api/projects")
      .set("x-user-id", userAId.toString())
      .send({ title: "Missing Team" });

    expect(response.status).toBe(400);
    expect(Project.create).not.toHaveBeenCalled();
  });

  it("rejects primaryTeamId from another organization on create", async () => {
    mockOrgUser(userAId, orgAId);

    (Team.findOne as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .post("/api/projects")
      .set("x-user-id", userAId.toString())
      .send({ title: "Cross Org Team", primaryTeamId: teamAId.toString() });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/organization/i);
    expect(Project.create).not.toHaveBeenCalled();
  });

  it("rejects members from another organization on create", async () => {
    mockOrgUser(userAId, orgAId);
    const outsiderId = new mongoose.Types.ObjectId();

    (User.find as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([{ _id: userAId }]), // missing outsider
    });

    const response = await request(app)
      .post("/api/projects")
      .set("x-user-id", userAId.toString())
      .send({ title: "Cross Org", primaryTeamId: teamAId.toString(), members: [outsiderId.toString()] });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/organization/i);
    expect(Project.create).not.toHaveBeenCalled();
  });

  it("updates members when all belong to the org", async () => {
    mockOrgUser(userAId, orgAId);
    const memberB = new mongoose.Types.ObjectId();

    (Project.findOne as any).mockResolvedValue({
      _id: projectAId,
      organizationId: orgAId,
      members: [userAId],
      ownerId: userAId,
    });

    (User.find as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([{ _id: userAId }, { _id: memberB }]),
    });

    (Project.findOneAndUpdate as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: projectAId,
        title: "Alpha",
        organizationId: orgAId,
        ownerId: userAId,
        members: [userAId, memberB],
        lifecycleStatus: "Active",
        computedHealth: "On Track",
        milestones: [],
      }),
    });

    const response = await request(app)
      .patch(`/api/projects/${projectAId.toString()}`)
      .set("x-user-id", userAId.toString())
      .send({ members: [userAId.toString(), memberB.toString()] });

    expect(response.status).toBe(200);
    expect(response.body.members).toEqual([userAId.toString(), memberB.toString()]);
    expect(response.body.ownerId).toBe(userAId.toString());
  });

  it("archives a project and sets archivedAt", async () => {
    mockOrgUser(userAId, orgAId);

    const archivedDoc = {
      _id: projectAId,
      title: "Alpha",
      organizationId: orgAId,
      ownerId: userAId,
      members: [userAId],
      lifecycleStatus: "Archived",
      archivedAt: new Date("2026-07-28T00:00:00.000Z"),
      computedHealth: "On Track",
      dueDate: null,
      healthOverride: null,
      milestones: [],
      stats: { total: 0, completed: 0, inProgress: 0, todo: 0 },
      progress: 0,
    };

    (Project.findOne as any)
      .mockResolvedValueOnce({
        _id: projectAId,
        organizationId: orgAId,
        members: [userAId],
        ownerId: userAId,
        lifecycleStatus: "Active",
        archivedAt: null,
      })
      .mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue({
          dueDate: null,
          lifecycleStatus: "Archived",
          healthOverride: null,
        }),
      })
      .mockReturnValueOnce({
        lean: vi.fn().mockResolvedValue(archivedDoc),
      });

    (Project.findOneAndUpdate as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(archivedDoc),
    });

    (Project.updateOne as any).mockResolvedValue({ modifiedCount: 1 });
    (Task.find as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    });

    const response = await request(app)
      .patch(`/api/projects/${projectAId.toString()}`)
      .set("x-user-id", userAId.toString())
      .send({ lifecycleStatus: "Archived" });

    expect(response.status).toBe(200);
    expect(Project.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: projectAId, organizationId: orgAId },
      expect.objectContaining({
        $set: expect.objectContaining({
          lifecycleStatus: "Archived",
          archivedAt: expect.any(Date),
        }),
      }),
      { new: true, strict: false }
    );
    expect(response.body.lifecycleStatus).toBe("Archived");
    expect(response.body.archivedAt).toBeTruthy();
  });
});

describe("GET /api/projects/:id/tasks", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const userAId = new mongoose.Types.ObjectId();
  const projectAId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("requires authentication", async () => {
    const response = await request(app).get(`/api/projects/${projectAId.toString()}/tasks`);
    expect(response.status).toBe(401);
  });

  it("returns open tasks scoped to project and org", async () => {
    mockOrgUser(userAId, orgAId);

    (Project.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: projectAId,
        title: "Alpha",
        organizationId: orgAId,
        milestones: [],
      }),
    });

    const taskId = new mongoose.Types.ObjectId();
    (Task.find as any).mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        {
          _id: taskId,
          title: "Build API",
          status: "todo",
          priority: "high",
          assignees: [],
          type: "task",
        },
      ]),
    });
    (Task.countDocuments as any).mockResolvedValue(1);

    const response = await request(app)
      .get(`/api/projects/${projectAId.toString()}/tasks?limit=10&status=open`)
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(200);
    expect(Task.find).toHaveBeenCalledWith({
      projectId: projectAId.toString(),
      organizationId: orgAId,
      status: { $ne: "done" },
    });
    expect(response.body.tasks).toHaveLength(1);
    expect(response.body.tasks[0].title).toBe("Build API");
    expect(response.body.total).toBe(1);
  });

  it("returns 404 for project outside caller org", async () => {
    mockOrgUser(userAId, orgAId);

    (Project.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .get(`/api/projects/${projectAId.toString()}/tasks`)
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(404);
  });
});
