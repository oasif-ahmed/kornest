import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import { validateOrgAssigneeIds } from "../lib/taskAssignees";
import { User } from "../models";

vi.mock("../models", () => ({
  User: {
    find: vi.fn(),
  },
}));

describe("validateOrgAssigneeIds", () => {
  const orgId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts empty assignees", async () => {
    await expect(validateOrgAssigneeIds([], orgId)).resolves.toEqual({ ok: true, ids: [] });
    await expect(validateOrgAssigneeIds(undefined, orgId)).resolves.toEqual({ ok: true, ids: [] });
  });

  it("rejects email and display name", async () => {
    const email = await validateOrgAssigneeIds(["a@b.com"], orgId);
    expect(email.ok).toBe(false);

    const name = await validateOrgAssigneeIds(["Ada Lovelace"], orgId);
    expect(name.ok).toBe(false);
  });

  it("rejects when users are not in the organization", async () => {
    (User.find as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      }),
    });

    const result = await validateOrgAssigneeIds([userId.toString()], orgId);
    expect(result).toEqual({
      ok: false,
      error: "All assignees must belong to your organization",
    });
  });

  it("accepts org member ids", async () => {
    (User.find as any).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: userId }]),
      }),
    });

    const result = await validateOrgAssigneeIds([userId.toString()], orgId);
    expect(result).toEqual({ ok: true, ids: [userId.toString()] });
  });
});
