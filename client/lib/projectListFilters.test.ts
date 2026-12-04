import { describe, expect, it } from "vitest";
import { filterProjects, isProjectOverdue, sortProjects } from "./projectListFilters";
import { Project } from "@shared/api";

const baseFilters = {
  search: "",
  status: "all" as const,
  phase: "all",
  priority: "all",
  mine: false,
  overdue: false,
  lifecycle: "active" as const,
};

const baseProject = (overrides: Partial<Project> = {}): Project => ({
  id: "p1",
  title: "Alpha",
  description: "First project",
  health: "On Track",
  computedHealth: "On Track",
  healthOverride: null,
  healthOverrideReason: null,
  lifecycleStatus: "Active",
  status: "On Track",
  statusColor: "bg-emerald-500",
  progress: 50,
  portfolio: "Core Product",
  phase: "Planning",
  priority: "Medium",
  effort: "~3 Months",
  ownerId: "user-1",
  members: ["user-1"],
  organizationId: "org-1",
  stats: { total: 2, completed: 1, inProgress: 1, todo: 0 },
  milestones: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  ...overrides,
});

describe("projectListFilters", () => {
  it("filters by search text in title and description", () => {
    const projects = [
      baseProject({ id: "1", title: "API Gateway" }),
      baseProject({ id: "2", title: "Mobile App", description: "customer portal" }),
    ];
    const result = filterProjects(projects, {
      ...baseFilters,
      search: "portal",
    });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("2");
  });

  it("hides archived projects by default", () => {
    const projects = [
      baseProject({ id: "1", lifecycleStatus: "Active" }),
      baseProject({ id: "2", lifecycleStatus: "Archived", archivedAt: "2026-07-01T00:00:00.000Z" }),
    ];
    expect(filterProjects(projects, baseFilters).map((p) => p.id)).toEqual(["1"]);
    expect(
      filterProjects(projects, { ...baseFilters, lifecycle: "archived" }).map((p) => p.id)
    ).toEqual(["2"]);
    expect(filterProjects(projects, { ...baseFilters, lifecycle: "all" })).toHaveLength(2);
  });

  it("filters my projects by member id", () => {
    const projects = [
      baseProject({ id: "1", members: ["user-1"], ownerId: "user-1" }),
      baseProject({ id: "2", members: ["user-2"], ownerId: "user-2" }),
    ];
    const result = filterProjects(projects, {
      ...baseFilters,
      mine: true,
      userId: "user-1",
    });
    expect(result.map((p) => p.id)).toEqual(["1"]);
  });

  it("includes owned projects in my projects filter", () => {
    const projects = [
      baseProject({ id: "1", members: [], ownerId: "user-1" }),
      baseProject({ id: "2", members: ["user-2"], ownerId: "user-2" }),
    ];
    const result = filterProjects(projects, {
      ...baseFilters,
      mine: true,
      userId: "user-1",
    });
    expect(result.map((p) => p.id)).toEqual(["1"]);
  });

  it("detects overdue projects", () => {
    const overdue = baseProject({
      dueDate: "2020-01-01",
      status: "At Risk",
    });
    expect(isProjectOverdue(overdue)).toBe(true);
    expect(isProjectOverdue(baseProject({ dueDate: "2099-12-31" }))).toBe(false);
    expect(isProjectOverdue(baseProject({ lifecycleStatus: "Completed", dueDate: "2020-01-01" }))).toBe(
      false
    );
    expect(isProjectOverdue(baseProject({ lifecycleStatus: "Archived", dueDate: "2020-01-01" }))).toBe(
      false
    );
  });

  it("sorts by name and progress", () => {
    const projects = [
      baseProject({ id: "1", title: "Zulu", progress: 10 }),
      baseProject({ id: "2", title: "Alpha", progress: 90 }),
    ];
    expect(sortProjects(projects, "name").map((p) => p.id)).toEqual(["2", "1"]);
    expect(sortProjects(projects, "progress").map((p) => p.id)).toEqual(["2", "1"]);
  });
});
