import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../models", () => ({
  OrganizationFile: {
    find: vi.fn(),
  },
}));

import { OrganizationFile } from "../models";
import {
  assertOrgAttachmentUrls,
  InvalidAttachmentUrlError,
  MEETING_STORAGE_FOLDER,
} from "./StorageService";

const ORG_ID = "507f1f77bcf86cd799439011";
const STORAGE_ORIGIN = "https://cdn.example.com";

describe("assertOrgAttachmentUrls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.HETZNER_PUBLIC_URL = STORAGE_ORIGIN;
  });

  it("accepts registered org storage URLs", async () => {
    const url = `${STORAGE_ORIGIN}/orgs/${ORG_ID}/uploads/file.png`;
    vi.mocked(OrganizationFile.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ url }]),
      }),
    } as any);

    await expect(
      assertOrgAttachmentUrls(ORG_ID, [{ url, type: "image", name: "file.png" } as any])
    ).resolves.toBeUndefined();
  });

  it("rejects external URLs", async () => {
    await expect(
      assertOrgAttachmentUrls(ORG_ID, [
        { url: "https://evil.example.com/photo.png", type: "image", name: "x" } as any,
      ])
    ).rejects.toBeInstanceOf(InvalidAttachmentUrlError);

    expect(OrganizationFile.find).not.toHaveBeenCalled();
  });

  it("rejects URLs outside org path", async () => {
    const otherOrgUrl = `${STORAGE_ORIGIN}/orgs/other-org/uploads/file.png`;
    await expect(
      assertOrgAttachmentUrls(ORG_ID, [{ url: otherOrgUrl, type: "image", name: "x" } as any])
    ).rejects.toThrow(/does not belong to your organization/);
  });

  it("rejects URLs not registered in OrganizationFile", async () => {
    const url = `${STORAGE_ORIGIN}/orgs/${ORG_ID}/uploads/missing.png`;
    vi.mocked(OrganizationFile.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([]),
      }),
    } as any);

    await expect(
      assertOrgAttachmentUrls(ORG_ID, [{ url, type: "image", name: "missing.png" } as any])
    ).rejects.toThrow(/not registered/);
  });

  it("allows meeting recording paths for the same org", async () => {
    const url = `${STORAGE_ORIGIN}/${MEETING_STORAGE_FOLDER}/orgs/${ORG_ID}/rec.webm`;
    vi.mocked(OrganizationFile.find).mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ url }]),
      }),
    } as any);

    await expect(
      assertOrgAttachmentUrls(ORG_ID, [{ url, type: "video", name: "rec.webm" } as any])
    ).resolves.toBeUndefined();
  });
});
