import { describe, it, expect } from "vitest";
import mongoose from "mongoose";
import {
  canDeleteDoc,
  canEditDoc,
  canManageAccess,
  canTransferOwnership,
  canViewDoc,
  isDocCollaborator,
  isDocCreator,
  isOrgAdmin,
} from "../lib/docPermissions";
import { extractContentText } from "../lib/docContentText";

describe("docPermissions", () => {
  const creatorId = "user-creator";
  const collabId = "user-collab";
  const strangerId = "user-stranger";
  const admin = { _id: "user-admin", role: "admin" };
  const owner = { _id: "user-owner", role: "owner" };
  const member = { _id: strangerId, role: "member" };

  const publicDoc = {
    createdBy: creatorId,
    collaborators: [collabId],
    isPrivate: false,
  };

  const privateDoc = {
    createdBy: creatorId,
    collaborators: [collabId],
    isPrivate: true,
  };

  it("identifies creator and collaborator", () => {
    expect(isDocCreator(publicDoc, creatorId)).toBe(true);
    expect(isDocCreator(publicDoc, strangerId)).toBe(false);
    expect(isDocCollaborator(publicDoc, collabId)).toBe(true);
    expect(isDocCollaborator(publicDoc, strangerId)).toBe(false);
  });

  it("treats owner and admin as org admins", () => {
    expect(isOrgAdmin(owner)).toBe(true);
    expect(isOrgAdmin(admin)).toBe(true);
    expect(isOrgAdmin(member)).toBe(false);
  });

  it("restricts edit on public docs to creator, collaborator, or admin", () => {
    expect(canEditDoc(publicDoc, creatorId, member)).toBe(true);
    expect(canEditDoc(publicDoc, collabId, member)).toBe(true);
    expect(canEditDoc(publicDoc, strangerId, member)).toBe(false);
    expect(canEditDoc(publicDoc, strangerId, admin)).toBe(true);
  });

  it("restricts delete to creator or admin", () => {
    expect(canDeleteDoc(publicDoc, creatorId, member)).toBe(true);
    expect(canDeleteDoc(publicDoc, collabId, member)).toBe(false);
    expect(canDeleteDoc(publicDoc, strangerId, admin)).toBe(true);
    expect(canDeleteDoc(publicDoc, strangerId, member)).toBe(false);
  });

  it("hides private docs from non-collaborators", () => {
    expect(canViewDoc(privateDoc, creatorId, member)).toBe(true);
    expect(canViewDoc(privateDoc, collabId, member)).toBe(true);
    expect(canViewDoc(privateDoc, strangerId, member)).toBe(false);
    expect(canViewDoc(privateDoc, strangerId, admin)).toBe(true);
  });

  it("allows access management for creator and admin", () => {
    expect(canManageAccess(publicDoc, creatorId, member)).toBe(true);
    expect(canManageAccess(publicDoc, strangerId, admin)).toBe(true);
    expect(canManageAccess(publicDoc, collabId, member)).toBe(false);
  });

  it("allows creator and org admin to transfer ownership", () => {
    expect(canTransferOwnership(publicDoc, creatorId, member)).toBe(true);
    expect(canTransferOwnership(publicDoc, strangerId, admin)).toBe(true);
    expect(canTransferOwnership(publicDoc, strangerId, owner)).toBe(true);
    expect(canTransferOwnership(publicDoc, collabId, member)).toBe(false);
    expect(canTransferOwnership(publicDoc, strangerId, member)).toBe(false);
  });

  it("handles ObjectId createdBy without stack overflow", () => {
    const oid = new mongoose.Types.ObjectId();
    const doc = { createdBy: oid, collaborators: [], isPrivate: false };
    expect(isDocCreator(doc, oid.toString())).toBe(true);
    expect(canEditDoc(doc, oid.toString(), { role: "member" })).toBe(true);
    expect(canEditDoc(doc, "other-user", { role: "member" })).toBe(false);
  });
});

describe("extractContentText", () => {
  it("flattens TipTap JSON into plain text", () => {
    const content = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1 },
          content: [{ type: "text", text: "Sprint Planning" }],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Ship the auth gate this week." }],
        },
      ],
    };
    expect(extractContentText(content)).toContain("Sprint Planning");
    expect(extractContentText(content)).toContain("Ship the auth gate this week.");
  });

  it("includes legacy block content", () => {
    const text = extractContentText(null, [
      { type: "paragraph", content: "Legacy body" },
    ]);
    expect(text).toBe("Legacy body");
  });
});
