import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createServer } from "../index";
import { User, Organization } from "../models";
import { Document } from "../models/Document";

vi.mock("../models", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    User: {
      findById: vi.fn(),
      find: vi.fn(),
    },
    Organization: {
      findById: vi.fn(),
    },
  };
});

vi.mock("../models/Document", () => ({
  Document: {
    find: vi.fn(),
    findOne: vi.fn(),
    findById: vi.fn(),
    findByIdAndDelete: vi.fn(),
    findOneAndUpdate: vi.fn(),
    create: vi.fn(),
    updateOne: vi.fn(),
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

/** Chainable thenable mimicking Mongoose Document.findOne().populate().lean() */
function leanQuery(result: unknown) {
  const query: any = {
    populate: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(result),
    then: (resolve: any, reject: any) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return query;
}

function mockOrgUser(
  userId: mongoose.Types.ObjectId,
  orgId: mongoose.Types.ObjectId,
  role: string = "member",
  plan: string = "team"
) {
  (User.findById as any).mockReturnValue({
    lean: vi.fn().mockResolvedValue({
      _id: userId,
      organizationId: orgId,
      role,
      firstName: "Test",
      lastName: "User",
    }),
  });

  (Organization.findById as any).mockResolvedValue({
    _id: orgId,
    subscription: {
      plan,
      seatLimit: 10,
      limits: {
        modules:
          plan === "starter"
            ? ["tasks", "sprints"]
            : ["tasks", "sprints", "docs", "reports"],
        maxActiveSprints: 5,
        canCompleteSprint: true,
        storageBytes: 1_000_000,
      },
    },
    usage: { seatCount: 1 },
    save: vi.fn(),
  });
}

describe("Docs Routes — P0 security", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const userAId = new mongoose.Types.ObjectId();
  const userBId = new mongoose.Types.ObjectId();
  const docAId = new mongoose.Types.ObjectId();
  const docBId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("rejects unauthenticated GET /api/docs", async () => {
    const response = await request(app).get("/api/docs");
    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });

  it("rejects Starter plan when docs module is missing", async () => {
    mockOrgUser(userAId, orgAId, "member", "starter");
    const response = await request(app)
      .get("/api/docs")
      .set("x-user-id", userAId.toString());
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("upgrade_required");
  });

  it("rejects cross-org doc read by ID", async () => {
    mockOrgUser(userAId, orgAId);
    (Document.findOne as any).mockReturnValue(leanQuery(null));

    const response = await request(app)
      .get(`/api/docs/${docBId.toString()}`)
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(404);
  });

  it("blocks non-owner member from PATCHing another user's doc", async () => {
    mockOrgUser(userBId, orgAId, "member");
    (Document.findOne as any).mockReturnValue(
      leanQuery({
        _id: docAId,
        organizationId: orgAId,
        createdBy: userAId,
        collaborators: [],
        isPrivate: false,
        blocks: [],
      })
    );

    const response = await request(app)
      .patch(`/api/docs/${docAId.toString()}`)
      .set("x-user-id", userBId.toString())
      .send({ title: "Hacked" });

    expect(response.status).toBe(403);
    expect(String(response.body.error)).toMatch(/permission/i);
  });

  it("allows creator to PATCH own doc", async () => {
    mockOrgUser(userAId, orgAId, "member");
    (Document.findOne as any).mockReturnValue(
      leanQuery({
        _id: docAId,
        organizationId: orgAId,
        createdBy: userAId,
        collaborators: [],
        isPrivate: false,
        blocks: [],
      })
    );
    (Document.findOneAndUpdate as any).mockReturnValue({
      populate: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue({
        _id: docAId,
        title: "Updated",
        organizationId: orgAId,
        createdBy: { _id: userAId, firstName: "Test", lastName: "User" },
        lastEditedBy: { _id: userAId, firstName: "Test", lastName: "User" },
        linkedItems: [],
        collaborators: [],
      }),
    });

    const response = await request(app)
      .patch(`/api/docs/${docAId.toString()}`)
      .set("x-user-id", userAId.toString())
      .send({ title: "Updated" });

    expect(response.status).toBe(200);
    expect(response.body.title).toBe("Updated");
  });

  it("blocks non-owner from DELETE", async () => {
    mockOrgUser(userBId, orgAId, "member");
    (Document.findOne as any).mockReturnValue(
      leanQuery({
        _id: docAId,
        organizationId: orgAId,
        createdBy: userAId,
        collaborators: [],
        isPrivate: false,
      })
    );

    const response = await request(app)
      .delete(`/api/docs/${docAId.toString()}`)
      .set("x-user-id", userBId.toString());

    expect(response.status).toBe(403);
  });

  it("returns 404 for private doc to non-collaborator", async () => {
    mockOrgUser(userBId, orgAId, "member");
    (Document.findOne as any).mockReturnValue(
      leanQuery({
        _id: docAId,
        organizationId: orgAId,
        createdBy: { _id: userAId, firstName: "Owner", lastName: "User" },
        collaborators: [],
        isPrivate: true,
        content: { type: "doc", content: [] },
        title: "Secret",
      })
    );

    const response = await request(app)
      .get(`/api/docs/${docAId.toString()}`)
      .set("x-user-id", userBId.toString());

    expect(response.status).toBe(404);
  });

  it("returns private doc content without password when collaborator", async () => {
    mockOrgUser(userBId, orgAId, "member");
    (Document.findOne as any).mockReturnValue(
      leanQuery({
        _id: docAId,
        organizationId: orgAId,
        createdBy: { _id: userAId, firstName: "Owner", lastName: "User" },
        collaborators: [{ _id: userBId, firstName: "Collab", lastName: "User" }],
        isPrivate: true,
        content: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "secret body" }] },
          ],
        },
        contentText: "secret body",
        title: "Secret",
        linkedItems: [],
      })
    );

    const response = await request(app)
      .get(`/api/docs/${docAId.toString()}`)
      .set("x-user-id", userBId.toString());

    expect(response.status).toBe(200);
    expect(response.body.isLocked).toBe(false);
    expect(response.body.title).toBe("Secret");
  });
});
