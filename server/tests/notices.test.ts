import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createServer } from "../index";
import { User, Organization, Notice, NoticeChannel, NoticeComment, Team } from "../models";

vi.mock("../models", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    User: {
      findById: vi.fn(),
      find: vi.fn(),
      countDocuments: vi.fn(),
    },
    Organization: {
      findById: vi.fn(),
    },
    Team: {
      find: vi.fn(),
    },
    Notice: {
      find: vi.fn(),
      findOne: vi.fn(),
      countDocuments: vi.fn(),
      deleteOne: vi.fn(),
    },
    NoticeChannel: {
      find: vi.fn(),
      findOne: vi.fn(),
      countDocuments: vi.fn(),
      insertMany: vi.fn(),
    },
    NoticeComment: {
      find: vi.fn(),
      aggregate: vi.fn().mockResolvedValue([]),
      deleteMany: vi.fn(),
      deleteOne: vi.fn(),
    },
    NoticeReceipt: {
      find: vi.fn(),
      findOne: vi.fn(),
      findOneAndUpdate: vi.fn().mockResolvedValue({}),
      updateOne: vi.fn(),
      aggregate: vi.fn().mockResolvedValue([]),
    },
    NoticeAuditLog: {
      create: vi.fn().mockResolvedValue({}),
      find: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
});

vi.mock("../lib/noticeReceiptStore", () => ({
  markNoticeRead: vi.fn().mockResolvedValue(true),
  markNoticeAcknowledged: vi.fn().mockResolvedValue(true),
  getReceiptCountsForNotices: vi.fn().mockResolvedValue(new Map()),
  getUserReceiptFlags: vi.fn().mockResolvedValue(new Map()),
  migrateNoticeReceiptsFromArrays: vi.fn().mockResolvedValue(0),
  buildReceiptRowsFromCollection: vi.fn().mockResolvedValue([]),
}));

vi.mock("../lib/noticeAudit", () => ({
  logNoticeAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../lib/orgSubscription", () => ({
  ensureOrganizationBilling: vi.fn(async (org: any) => org),
  syncOrganizationSeatCount: vi.fn(),
}));

vi.mock("../services/notificationService", () => ({
  notifyInBackground: vi.fn(),
  notifyNoticePublished: vi.fn(),
  markNotificationsReadByEntity: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../shared/sendMail", () => ({
  emailSender: vi.fn(),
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

function leanQuery(result: unknown) {
  const query: any = {
    populate: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(result),
    then: (resolve: any, reject: any) => Promise.resolve(result).then(resolve, reject),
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
      email: "test@example.com",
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
            : ["tasks", "sprints", "docs", "noticeboard", "reports", "chat"],
        maxActiveSprints: 5,
        canCompleteSprint: true,
        storageBytes: 1_000_000,
      },
    },
    usage: { seatCount: 1 },
    save: vi.fn(),
  });
}

describe("Notices API — P0/P1", () => {
  const app = createServer();
  const orgId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const publisherId = new mongoose.Types.ObjectId();
  const channelId = new mongoose.Types.ObjectId();
  const noticeId = new mongoose.Types.ObjectId();
  const teamId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
    (NoticeChannel.countDocuments as any).mockResolvedValue(1);
    (Team.find as any).mockReturnValue(leanQuery([]));
    (User.find as any).mockReturnValue(leanQuery([]));
    (NoticeComment.aggregate as any).mockResolvedValue([]);
  });

  it("GET /api/notices → 401 without auth", async () => {
    const res = await request(app).get("/api/notices");
    expect(res.status).toBe(401);
  });

  it("GET /api/notices → 403 for Starter plan (no noticeboard module)", async () => {
    mockOrgUser(memberId, orgId, "member", "starter");
    const res = await request(app).get("/api/notices").set("x-user-id", memberId.toString());
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("upgrade_required");
  });

  it("POST /api/notices → 403 when member is not a channel publisher", async () => {
    mockOrgUser(memberId, orgId, "member", "team");
    (NoticeChannel.findOne as any).mockReturnValue(leanQuery({ _id: channelId, publishers: [] }));

    const res = await request(app)
      .post("/api/notices")
      .set("x-user-id", memberId.toString())
      .send({ title: "Hi", content: "Body", channelId: channelId.toString() });

    expect(res.status).toBe(403);
  });

  it("PATCH /api/notices/channels/:id → admin can set publishers", async () => {
    mockOrgUser(adminId, orgId, "admin", "team");
    const save = vi.fn().mockResolvedValue(undefined);
    const channel: any = {
      _id: channelId,
      name: "HR",
      organizationId: orgId,
      publishers: [] as mongoose.Types.ObjectId[],
      save,
      toJSON() {
        return { name: this.name, publishers: this.publishers };
      },
    };
    (NoticeChannel.findOne as any).mockResolvedValue(channel);

    const res = await request(app)
      .patch(`/api/notices/channels/${channelId}`)
      .set("x-user-id", adminId.toString())
      .send({ publishers: [publisherId.toString()] });

    expect(res.status).toBe(200);
    expect(save).toHaveBeenCalled();
  });

  it("PATCH /api/notices/channels/:id → member cannot update", async () => {
    mockOrgUser(memberId, orgId, "member", "team");
    const res = await request(app)
      .patch(`/api/notices/channels/${channelId}`)
      .set("x-user-id", memberId.toString())
      .send({ publishers: [] });
    expect(res.status).toBe(403);
  });

  it("GET /api/notices/:id → 404 when team notice not in audience", async () => {
    mockOrgUser(memberId, orgId, "member", "team");
    (Team.find as any).mockReturnValue(leanQuery([]));

    const noticeLean = {
      _id: noticeId,
      organizationId: orgId,
      status: "published",
      audience: "team",
      audienceTeamIds: [teamId],
      authorId: adminId,
      seenBy: [],
      acknowledgedBy: [],
      actionRequired: false,
      title: "Secret",
      content: "Team only",
      createdAt: new Date(),
      publishedAt: new Date(),
      tags: [],
      priority: "normal",
      isPinned: false,
      channelId,
    };

    // First findOne for loading notice; second findOne inside noticeVisibleToUser
    (Notice.findOne as any)
      .mockReturnValueOnce(leanQuery(noticeLean))
      .mockReturnValueOnce(leanQuery(null));

    const res = await request(app)
      .get(`/api/notices/${noticeId}`)
      .set("x-user-id", memberId.toString());

    expect(res.status).toBe(404);
  });

  it("POST acknowledge syncs notification read state", async () => {
    mockOrgUser(memberId, orgId, "member", "team");
    const save = vi.fn().mockResolvedValue(undefined);
    const notice: any = {
      _id: noticeId,
      organizationId: orgId,
      seenBy: [],
      acknowledgedBy: [],
      save,
      markModified: vi.fn(),
    };
    (Notice.findOne as any).mockResolvedValue(notice);

    const { markNotificationsReadByEntity } = await import("../services/notificationService");

    const res = await request(app)
      .post(`/api/notices/${noticeId}/acknowledge`)
      .set("x-user-id", memberId.toString());

    expect(res.status).toBe(200);
    expect(markNotificationsReadByEntity).toHaveBeenCalledWith(
      memberId.toString(),
      "notice",
      noticeId.toString()
    );
  });

  it("GET /api/notices/search → 400 for 1-char query", async () => {
    mockOrgUser(adminId, orgId, "admin", "team");
    const res = await request(app)
      .get("/api/notices/search?q=a")
      .set("x-user-id", adminId.toString());
    expect(res.status).toBe(400);
  });

  it("GET /api/notices/search → 200 for valid query", async () => {
    mockOrgUser(adminId, orgId, "admin", "team");
    (Notice.find as any).mockReturnValue(leanQuery([]));

    const res = await request(app)
      .get("/api/notices/search?q=policy")
      .set("x-user-id", adminId.toString());

    expect(res.status).toBe(200);
    expect(res.body.notices).toEqual([]);
  });
});
