import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createServer } from "../index";
import { Sprint, Task, TaskHistory, User, Organization } from "../models";

vi.mock("../models", () => ({
  Sprint: {
    find: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
    deleteOne: vi.fn(),
    create: vi.fn(),
    countDocuments: vi.fn(),
  },
  Task: {
    updateMany: vi.fn(),
    find: vi.fn(),
  },
  TaskHistory: {
    find: vi.fn(),
  },
  User: {
    findById: vi.fn(),
  },
  Organization: {
    findById: vi.fn(),
  },
  Project: {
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

  (Organization.findById as any).mockResolvedValue({
    _id: orgId,
    subscription: {
      plan: "team",
      seatLimit: 10,
      limits: {
        modules: ["tasks", "sprints", "docs", "reports"],
        maxActiveSprints: 5,
        canCompleteSprint: true,
        storageBytes: 1_000_000,
      },
    },
    usage: { seatCount: 1 },
    save: vi.fn(),
  });
}

describe("Sprint Routes — tenant isolation", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const orgBId = new mongoose.Types.ObjectId();
  const userAId = new mongoose.Types.ObjectId();
  const sprintAId = new mongoose.Types.ObjectId();
  const sprintBId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("rejects unauthenticated GET /api/sprints", async () => {
    const response = await request(app).get("/api/sprints");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated GET /api/sprints/:id", async () => {
    const response = await request(app).get(`/api/sprints/${sprintAId.toString()}`);
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated PATCH /api/sprints/:id", async () => {
    const response = await request(app)
      .patch(`/api/sprints/${sprintAId.toString()}`)
      .send({ name: "Updated" });
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated GET burndown", async () => {
    const response = await request(app).get(`/api/sprints/${sprintAId.toString()}/burndown`);
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated POST /api/sprints", async () => {
    const response = await request(app).post("/api/sprints").send({ name: "Sprint 1" });
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("returns only org-scoped sprints for authenticated user", async () => {
    mockOrgUser(userAId, orgAId);

    (Sprint.find as any).mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        {
          _id: sprintAId,
          name: "Org A Sprint",
          organizationId: orgAId,
          status: "PLANNED",
        },
      ]),
    });

    const response = await request(app)
      .get("/api/sprints")
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(200);
    expect(Sprint.find).toHaveBeenCalledWith({ organizationId: orgAId });
    expect(response.body.sprints).toHaveLength(1);
    expect(response.body.sprints[0].name).toBe("Org A Sprint");
  });

  it("returns 404 when org A reads org B sprint by id", async () => {
    mockOrgUser(userAId, orgAId);

    (Sprint.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .get(`/api/sprints/${sprintBId.toString()}`)
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(404);
    expect(Sprint.findOne).toHaveBeenCalledWith({
      _id: sprintBId.toString(),
      organizationId: orgAId,
    });
  });

  it("rejects cross-org PATCH with 404", async () => {
    mockOrgUser(userAId, orgAId);

    (Sprint.findOne as any).mockResolvedValue(null);

    const response = await request(app)
      .patch(`/api/sprints/${sprintBId.toString()}`)
      .set("x-user-id", userAId.toString())
      .send({ name: "Hacked" });

    expect(response.status).toBe(404);
  });

  it("rejects spoofed x-user-id when Bearer token user differs", async () => {
    const realUserId = userAId.toString();
    mockOrgUser(userAId, orgAId);

    const { signAuthToken } = await import("../lib/authToken");
    const token = signAuthToken(realUserId);
    const spoofedUserId = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
      .get("/api/sprints")
      .set("Authorization", `Bearer ${token}`)
      .set("x-user-id", spoofedUserId);

    expect(response.status).toBe(401);
  });

  it("scopes update to organizationId and never allows empty org filter", async () => {
    mockOrgUser(userAId, orgAId);

    (Sprint.findOne as any).mockResolvedValue({
      _id: sprintAId,
      organizationId: orgAId,
      name: "Sprint A",
      status: "PLANNED",
    });

    (Sprint.findOneAndUpdate as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: sprintAId,
        organizationId: orgAId,
        name: "Renamed",
        status: "PLANNED",
      }),
    });

    const response = await request(app)
      .patch(`/api/sprints/${sprintAId.toString()}`)
      .set("x-user-id", userAId.toString())
      .send({ name: "Renamed", organizationId: orgBId.toString() });

    expect(response.status).toBe(200);
    expect(Sprint.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: sprintAId.toString(), organizationId: orgAId },
      { $set: { name: "Renamed" } },
      { new: true }
    );
    expect(response.body.name).toBe("Renamed");
  });
});

describe("Sprint complete — metrics snapshot", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const userAId = new mongoose.Types.ObjectId();
  const sprintAId = new mongoose.Types.ObjectId();
  const nextSprintId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("stores committedPoints and completedPoints and moves incomplete tasks", async () => {
    mockOrgUser(userAId, orgAId);

    const sprintDoc = {
      _id: sprintAId,
      organizationId: orgAId,
      name: "Sprint A",
      status: "ACTIVE",
      save: vi.fn().mockResolvedValue(undefined),
      toObject() {
        return {
          _id: this._id,
          organizationId: this.organizationId,
          name: this.name,
          status: this.status,
          endDate: this.endDate,
          metrics: this.metrics,
        };
      },
    };

    (Sprint.findOne as any).mockResolvedValue(sprintDoc);

    (Task.find as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        { status: "done", storyPoints: 8 },
        { status: "done", storyPoints: 5 },
        { status: "todo", storyPoints: 3 },
        { status: "in-progress", storyPoints: 2 },
      ]),
    });

    (Task.updateMany as any).mockResolvedValue({ modifiedCount: 2 });

    const response = await request(app)
      .patch(`/api/sprints/${sprintAId.toString()}/complete`)
      .set("x-user-id", userAId.toString())
      .send({ resolution: "backlog" });

    expect(response.status).toBe(200);
    expect(Task.updateMany).toHaveBeenCalledWith(
      { sprintId: sprintAId.toString(), organizationId: orgAId, status: { $ne: "done" } },
      { $set: { sprintId: null } }
    );
    expect(sprintDoc.status).toBe("COMPLETED");
    expect(sprintDoc.metrics).toMatchObject({
      committedPoints: 18,
      completedPoints: 13,
      carryOverCount: 2,
      carryOverPoints: 5,
    });
    expect(sprintDoc.metrics.completedAt).toBeInstanceOf(Date);
    expect(sprintDoc.save).toHaveBeenCalled();
    expect(response.body.metrics).toMatchObject({
      committedPoints: 18,
      completedPoints: 13,
      carryOverCount: 2,
      carryOverPoints: 5,
    });
    expect(response.body.metrics.completedAt).toBeTruthy();
  });

  it("moves incomplete tasks to next sprint when requested", async () => {
    mockOrgUser(userAId, orgAId);

    const sprintDoc = {
      _id: sprintAId,
      organizationId: orgAId,
      name: "Sprint A",
      status: "ACTIVE",
      save: vi.fn().mockResolvedValue(undefined),
      toObject() {
        return {
          _id: this._id,
          organizationId: this.organizationId,
          name: this.name,
          status: this.status,
          endDate: this.endDate,
          metrics: this.metrics,
        };
      },
    };

    (Sprint.findOne as any)
      .mockResolvedValueOnce(sprintDoc) // loadSprintDocForOrg
      .mockReturnValueOnce({
        lean: vi.fn().mockResolvedValue({
          _id: nextSprintId,
          organizationId: orgAId,
          status: "PLANNED",
        }),
      }); // loadSprintForOrg(next)

    (Task.find as any).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        { status: "done", storyPoints: 10 },
        { status: "todo", storyPoints: 4 },
      ]),
    });
    (Task.updateMany as any).mockResolvedValue({ modifiedCount: 1 });

    const response = await request(app)
      .patch(`/api/sprints/${sprintAId.toString()}/complete`)
      .set("x-user-id", userAId.toString())
      .send({ resolution: "next_sprint", nextSprintId: nextSprintId.toString() });

    expect(response.status).toBe(200);
    expect(Task.updateMany).toHaveBeenCalledWith(
      { sprintId: sprintAId.toString(), organizationId: orgAId, status: { $ne: "done" } },
      { $set: { sprintId: nextSprintId.toString() } }
    );
    expect(response.body.metrics).toMatchObject({
      committedPoints: 14,
      completedPoints: 10,
      carryOverCount: 1,
      carryOverPoints: 4,
    });
    expect(response.body.resolution).toBe("next_sprint");
  });
});

describe("Sprint projectId (AGILE-P1-004)", () => {
  const app = createServer();
  const orgId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const projectId = new mongoose.Types.ObjectId();
  const otherProjectId = new mongoose.Types.ObjectId();
  const sprintId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
    mockOrgUser(userId, orgId);
  });

  it("filters GET /api/sprints by projectId (org-wide + matching)", async () => {
    const lean = vi.fn().mockResolvedValue([
      { _id: sprintId, name: "P1", organizationId: orgId, projectId },
    ]);
    (Sprint.find as any).mockReturnValue({
      sort: vi.fn().mockReturnValue({ lean }),
    });

    const response = await request(app)
      .get(`/api/sprints?projectId=${projectId.toString()}`)
      .set("x-user-id", userId.toString());

    expect(response.status).toBe(200);
    expect(Sprint.find).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgId,
        $or: expect.arrayContaining([
          { projectId: null },
          { projectId: { $exists: false } },
          { projectId: expect.any(mongoose.Types.ObjectId) },
        ]),
      })
    );
  });

  it("rejects create with unknown projectId", async () => {
    (Sprint.countDocuments as any).mockResolvedValue(0);
    const { Project } = await import("../models");
    (Project.findOne as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      }),
    });

    const response = await request(app)
      .post("/api/sprints")
      .set("x-user-id", userId.toString())
      .send({
        name: "Bad project sprint",
        projectId: otherProjectId.toString(),
      });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/project/i);
    expect(Sprint.create).not.toHaveBeenCalled();
  });

  it("creates sprint with validated projectId", async () => {
    (Sprint.countDocuments as any).mockResolvedValue(0);
    const { Project } = await import("../models");
    (Project.findOne as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ _id: projectId }),
      }),
    });

    const created = {
      _id: sprintId,
      name: "Project sprint",
      projectId,
      organizationId: orgId,
      toJSON: () => ({
        id: sprintId.toString(),
        name: "Project sprint",
        projectId: projectId.toString(),
      }),
    };
    (Sprint.create as any).mockResolvedValue(created);

    const response = await request(app)
      .post("/api/sprints")
      .set("x-user-id", userId.toString())
      .send({
        name: "Project sprint",
        projectId: projectId.toString(),
      });

    expect(response.status).toBe(201);
    expect(Sprint.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Project sprint",
        projectId: projectId.toString(),
        organizationId: orgId.toString(),
      })
    );
  });

  it("creates sprint with capacityPoints", async () => {
    (Sprint.countDocuments as any).mockResolvedValue(0);

    const created = {
      _id: sprintId,
      name: "Capacity sprint",
      capacityPoints: 40,
      organizationId: orgId,
      toJSON: () => ({
        id: sprintId.toString(),
        name: "Capacity sprint",
        capacityPoints: 40,
        projectId: null,
      }),
    };
    (Sprint.create as any).mockResolvedValue(created);

    const response = await request(app)
      .post("/api/sprints")
      .set("x-user-id", userId.toString())
      .send({
        name: "Capacity sprint",
        capacityPoints: 40,
      });

    expect(response.status).toBe(201);
    expect(Sprint.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Capacity sprint",
        capacityPoints: 40,
      })
    );
  });
});
