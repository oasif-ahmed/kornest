import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createServer } from "../index";
import { User, LeaveRequest, LeaveBalance, LeavePolicy, Team, Organization } from "../models";

vi.mock("../models", () => ({
  User: {
    findById: vi.fn(),
    findOne: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
  },
  LeaveRequest: {
    find: vi.fn(),
    findOne: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    countDocuments: vi.fn(),
  },
  LeaveBalance: {
    findOne: vi.fn(),
    find: vi.fn(),
    create: vi.fn(),
  },
  LeavePolicy: {
    find: vi.fn(),
    findOne: vi.fn(),
    countDocuments: vi.fn(),
    insertMany: vi.fn(),
  },
  LeaveBalanceEvent: {
    create: vi.fn(),
  },
  Team: {
    findOne: vi.fn(),
    find: vi.fn(),
  },
  Organization: {
    findById: vi.fn(),
  },
}));

vi.mock("../lib/orgSubscription", () => ({
  ensureOrganizationBilling: vi.fn(async (org: unknown) => org),
  syncOrganizationSeatCount: vi.fn(),
}));

// Avoid real DB round-trips for holiday-aware working day calc in unit tests.
vi.mock("../lib/leaveWorkingDays", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    calculateOrgWorkingDays: vi.fn(async (_orgId: unknown, start: Date, end: Date) =>
      actual.calculateWorkingDays(start, end)
    ),
  };
});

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

function mockOrgUser(userId: mongoose.Types.ObjectId, orgId: mongoose.Types.ObjectId, role = "member") {
  const userDoc = {
    _id: userId,
    organizationId: orgId,
    role,
    firstName: "Test",
    lastName: "User",
  };

  const findByIdPromise = Object.assign(Promise.resolve(userDoc), {
    lean: vi.fn().mockResolvedValue(userDoc),
  });
  (User.findById as ReturnType<typeof vi.fn>).mockReturnValue(findByIdPromise);

  (Organization.findById as ReturnType<typeof vi.fn>).mockResolvedValue({
    _id: orgId,
    subscription: {
      plan: "business",
      seatLimit: 50,
      limits: { modules: ["leave", "tasks"] },
    },
    usage: { seatCount: 1 },
    save: vi.fn(),
  });
}

describe("Leave Routes — security & balance", () => {
  const app = createServer();
  const orgAId = new mongoose.Types.ObjectId();
  const userAId = new mongoose.Types.ObjectId();
  const requestBId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AUTH_STRICT;
  });

  it("rejects unauthenticated GET /api/leave/balance", async () => {
    const response = await request(app).get("/api/leave/balance");
    expect(response.status).toBe(401);
  });

  it("returns 404 when org A tries to approve org B leave request", async () => {
    mockOrgUser(userAId, orgAId, "admin");
    (LeaveRequest.findOne as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const response = await request(app)
      .patch(`/api/leave/requests/${requestBId.toString()}`)
      .set("x-user-id", userAId.toString())
      .send({ action: "approve" });

    expect(response.status).toBe(404);
    expect(LeaveRequest.findOne).toHaveBeenCalledWith({
      _id: requestBId.toString(),
      organizationId: orgAId,
    });
  });

  it("does not reject leave create when balance is insufficient", async () => {
    mockOrgUser(userAId, orgAId);
    const managerId = new mongoose.Types.ObjectId();

    (LeavePolicy.findOne as ReturnType<typeof vi.fn>).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        key: "annual",
        approvalType: "manager",
      }),
    });
    (LeavePolicy.countDocuments as ReturnType<typeof vi.fn>).mockResolvedValue(4);
    (LeavePolicy.find as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (User.findOne as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ _id: managerId }),
      }),
    });
    (LeaveRequest.findOne as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const balanceDoc = {
      annualTotal: 5,
      annualUsed: 5,
      sickTotal: 0,
      sickUsed: 0,
      casualTotal: 0,
      casualUsed: 0,
      parentalTotal: 0,
      parentalUsed: 0,
      extraEntitlements: [],
      policyAssignments: [
        {
          policyKey: "annual",
          policyLabel: "Annual Leave",
          category: "annual",
          totalDays: 5,
        },
      ],
      toObject() {
        return this;
      },
      toJSON() {
        return this;
      },
      save: vi.fn(),
    };
    (LeaveBalance.findOne as ReturnType<typeof vi.fn>).mockResolvedValue(balanceDoc);

    const response = await request(app)
      .post("/api/leave/requests")
      .set("x-user-id", userAId.toString())
      .send({
        leaveType: "annual",
        startDate: "2026-08-04",
        endDate: "2026-08-08",
        reason: "Need time off for personal matters",
        reportTo: managerId.toString(),
      });

    expect(response.status).not.toBe(400);
    expect(response.body.error ?? "").not.toMatch(/Insufficient balance/i);
  });

  it("returns 409 when creating a leave request that overlaps an existing one", async () => {
    mockOrgUser(userAId, orgAId);
    const managerId = new mongoose.Types.ObjectId();

    (LeavePolicy.findOne as ReturnType<typeof vi.fn>).mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        key: "annual",
        approvalType: "manager",
      }),
    });
    (User.findOne as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({ _id: managerId }),
      }),
    });

    const conflictingRequestId = new mongoose.Types.ObjectId();
    (LeaveRequest.findOne as ReturnType<typeof vi.fn>).mockResolvedValue({
      _id: conflictingRequestId,
    });

    const response = await request(app)
      .post("/api/leave/requests")
      .set("x-user-id", userAId.toString())
      .send({
        leaveType: "annual",
        startDate: "2026-08-04",
        endDate: "2026-08-08",
        reason: "Need time off for personal matters",
        reportTo: managerId.toString(),
      });

    expect(response.status).toBe(409);
    expect(response.body.conflictingRequestId).toBe(conflictingRequestId.toString());
    // Balance lookup must not be reached once an overlap is detected.
    expect(LeaveBalance.findOne).not.toHaveBeenCalled();
  });

  it("returns 403 when non-admin requests org balance roster", async () => {
    mockOrgUser(userAId, orgAId, "member");

    const response = await request(app)
      .get("/api/leave/balances")
      .set("x-user-id", userAId.toString());

    expect(response.status).toBe(403);
  });
});
