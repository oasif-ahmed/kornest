import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createServer } from "../index";
import { Task, TaskHistory, User, Organization } from "../models";

vi.mock("../models", () => ({
  Task: {
    find: vi.fn(),
    findOne: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    findByIdAndDelete: vi.fn(),
  },
  TaskHistory: {
    find: vi.fn(),
    create: vi.fn(),
  },
  User: {
    findById: vi.fn(),
    find: vi.fn(),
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
      firstName: "Test",
      lastName: "User",
    }),
  });

  (Organization.findById as any).mockResolvedValue({
    _id: orgId,
    subscription: {
      plan: "team",
      seatLimit: 10,
      limits: {
        modules: ["tasks", "sprints", "backlog", "docs"],
        maxActiveSprints: 5,
        canCompleteSprint: true,
        storageBytes: 1_000_000,
      },
    },
    usage: { seatCount: 1 },
    save: vi.fn(),
  });
}

describe("Task Routes — GET tenant isolation", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const orgBId = new mongoose.Types.ObjectId();
  const userAId = new mongoose.Types.ObjectId();
  const taskAId = new mongoose.Types.ObjectId();
  const taskBId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("rejects unauthenticated GET /api/tasks", async () => {
    const response = await request(app).get("/api/tasks");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated GET /api/tasks/backlog", async () => {
    const response = await request(app).get("/api/tasks/backlog");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated GET /api/tasks/:id", async () => {
    const response = await request(app).get(`/api/tasks/${taskAId.toString()}`);
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated GET /api/tasks/activity", async () => {
    const response = await request(app).get("/api/tasks/activity");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects unauthenticated GET /api/tasks/:id/history", async () => {
    const response = await request(app).get(`/api/tasks/${taskAId.toString()}/history`);
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("returns only org-scoped tasks for authenticated user", async () => {
    mockOrgUser(userAId, orgAId);

    (Task.find as any).mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([
        {
          _id: taskAId,
          title: "Org A Task",
          organizationId: orgAId,
          comments: [],
        },
      ]),
    });

    const response = await request(app)
      .get("/api/tasks")
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(200);
    expect(Task.find).toHaveBeenCalledWith({ organizationId: orgAId });
    expect(response.body.tasks).toHaveLength(1);
    expect(response.body.tasks[0].title).toBe("Org A Task");
  });

  it("scopes backlog to organizationId + sprintId null", async () => {
    mockOrgUser(userAId, orgAId);

    (Task.find as any).mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    });

    const response = await request(app)
      .get("/api/tasks/backlog")
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(200);
    expect(Task.find).toHaveBeenCalledWith({ sprintId: null, organizationId: orgAId });
  });

  it("returns 404 when org A reads org B task by id", async () => {
    mockOrgUser(userAId, orgAId);

    (Task.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .get(`/api/tasks/${taskBId.toString()}`)
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(404);
    expect(Task.findOne).toHaveBeenCalledWith({
      _id: taskBId.toString(),
      organizationId: orgAId,
    });
  });

  it("returns 404 for cross-org task history", async () => {
    mockOrgUser(userAId, orgAId);

    (Task.findOne as any).mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    const response = await request(app)
      .get(`/api/tasks/${taskBId.toString()}/history`)
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(404);
    expect(TaskHistory.find).not.toHaveBeenCalled();
  });

  it("scopes activity to organizationId", async () => {
    mockOrgUser(userAId, orgAId);

    (TaskHistory.find as any).mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      populate: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([]),
    });

    const response = await request(app)
      .get("/api/tasks/activity")
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(200);
    expect(TaskHistory.find).toHaveBeenCalledWith({ organizationId: orgAId });
  });

  it("rejects spoofed x-user-id when Bearer token user differs", async () => {
    mockOrgUser(userAId, orgAId);

    const { signAuthToken } = await import("../lib/authToken");
    const token = signAuthToken(userAId.toString());
    const spoofedUserId = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
      .get("/api/tasks")
      .set("Authorization", `Bearer ${token}`)
      .set("x-user-id", spoofedUserId);

    expect(response.status).toBe(401);
  });
});

describe("Task Routes — assignee ObjectIds only (AGILE-P1-002)", () => {
  const app = createServer();
  const orgId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const taskId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
    mockOrgUser(userId, orgId);
  });

  it("rejects create with email assignee", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("x-user-id", userId.toString())
      .send({
        title: "Bad assignees",
        assignees: ["alice@example.com"],
      });

    expect(response.status).toBe(400);
    expect(Task.create).not.toHaveBeenCalled();
  });

  it("rejects create with display-name assignee", async () => {
    const response = await request(app)
      .post("/api/tasks")
      .set("x-user-id", userId.toString())
      .send({
        title: "Bad assignees",
        assignees: ["Alice Example"],
      });

    expect(response.status).toBe(400);
    expect(Task.create).not.toHaveBeenCalled();
  });

  it("rejects update with non-ObjectId assignees", async () => {
    (Task.findById as any).mockResolvedValue({
      _id: taskId,
      organizationId: orgId,
      assignees: [],
      type: "task",
    });

    const response = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set("x-user-id", userId.toString())
      .send({ assignees: ["not-an-id"] });

    expect(response.status).toBe(400);
    expect(Task.findByIdAndUpdate).not.toHaveBeenCalled();
  });
});
