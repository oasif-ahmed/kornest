import { describe, expect, it } from "vitest";
import { sprintMatchesProjectFilter } from "./sprintProject";

describe("sprintMatchesProjectFilter", () => {
  it("includes all sprints when no project filter", () => {
    expect(sprintMatchesProjectFilter({ projectId: "aaa" }, null)).toBe(true);
    expect(sprintMatchesProjectFilter({ projectId: null }, undefined)).toBe(true);
  });

  it("includes org-wide and matching project sprints", () => {
    expect(sprintMatchesProjectFilter({ projectId: null }, "proj1")).toBe(true);
    expect(sprintMatchesProjectFilter({}, "proj1")).toBe(true);
    expect(sprintMatchesProjectFilter({ projectId: "proj1" }, "proj1")).toBe(true);
  });

  it("excludes sprints for other projects", () => {
    expect(sprintMatchesProjectFilter({ projectId: "proj2" }, "proj1")).toBe(false);
  });

  it("matches via projectIds portfolio list", () => {
    expect(
      sprintMatchesProjectFilter({ projectId: null, projectIds: ["proj1", "proj2"] }, "proj1")
    ).toBe(true);
    expect(
      sprintMatchesProjectFilter({ projectIds: ["proj2"] }, "proj1")
    ).toBe(false);
  });
});
