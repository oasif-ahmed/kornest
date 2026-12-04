import { describe, expect, it } from "vitest";
import {
  filterUserObjectIds,
  isAssignedToUser,
  isUserObjectId,
  resolveAssigneeIds,
  resolveAssigneeMembers,
} from "./assignees";

const members = [
  { id: "aaaaaaaaaaaaaaaaaaaaaaaa", email: "a@ex.com", firstName: "Ada", lastName: "Lovelace" },
  { id: "bbbbbbbbbbbbbbbbbbbbbbbb", email: "b@ex.com", firstName: "Grace", lastName: "Hopper" },
];

describe("assignees helpers", () => {
  it("isUserObjectId accepts 24-hex only", () => {
    expect(isUserObjectId("aaaaaaaaaaaaaaaaaaaaaaaa")).toBe(true);
    expect(isUserObjectId("a@ex.com")).toBe(false);
    expect(isUserObjectId("Ada Lovelace")).toBe(false);
    expect(isUserObjectId("not-an-id")).toBe(false);
  });

  it("filterUserObjectIds drops emails and names", () => {
    expect(
      filterUserObjectIds(["aaaaaaaaaaaaaaaaaaaaaaaa", "a@ex.com", "Ada Lovelace", "aaaaaaaaaaaaaaaaaaaaaaaa"])
    ).toEqual(["aaaaaaaaaaaaaaaaaaaaaaaa"]);
  });

  it("resolveAssigneeIds maps email and display name to ids", () => {
    expect(
      resolveAssigneeIds(["a@ex.com", "Grace Hopper", "aaaaaaaaaaaaaaaaaaaaaaaa"], members)
    ).toEqual(["aaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbb"]);
  });

  it("resolveAssigneeMembers returns member objects by resolved id", () => {
    const resolved = resolveAssigneeMembers(["b@ex.com"], members);
    expect(resolved.map((m) => m.id)).toEqual(["bbbbbbbbbbbbbbbbbbbbbbbb"]);
  });

  it("isAssignedToUser checks id only", () => {
    expect(isAssignedToUser(["aaaaaaaaaaaaaaaaaaaaaaaa", "a@ex.com"], "aaaaaaaaaaaaaaaaaaaaaaaa")).toBe(
      true
    );
    expect(isAssignedToUser(["a@ex.com"], "aaaaaaaaaaaaaaaaaaaaaaaa")).toBe(false);
  });
});
