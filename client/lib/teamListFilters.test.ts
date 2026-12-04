import { describe, it, expect } from "vitest";
import { filterTeams, sortTeams, getTeamsForMember, memberMatchesTeamFilter } from "./teamListFilters";
import type { Team } from "@shared/api";

const teams: Team[] = [
  {
    id: "t1",
    name: "Alpha",
    description: "First",
    icon: "Building",
    color: "blue",
    organizationId: "org",
    members: ["u1", "u2"],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "t2",
    name: "Beta",
    description: "Second team",
    icon: "Building",
    color: "green",
    organizationId: "org",
    members: ["u1"],
    memberCount: 1,
    createdAt: "2026-02-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
  },
];

describe("teamListFilters", () => {
  it("filters by search and mine", () => {
    const filtered = filterTeams(teams, { search: "beta", mine: true, minMembers: 0, userId: "u1" });
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe("t2");
  });

  it("sorts by member count", () => {
    const sorted = sortTeams(teams, "members");
    expect(sorted[0].id).toBe("t1");
  });

  it("returns all teams for a member", () => {
    expect(getTeamsForMember("u1", teams).map((t) => t.id)).toEqual(["t1", "t2"]);
  });

  it("matches member against team id filter", () => {
    expect(memberMatchesTeamFilter("u2", "t1", teams)).toBe(true);
    expect(memberMatchesTeamFilter("u2", "t2", teams)).toBe(false);
    expect(memberMatchesTeamFilter("u9", "unassigned", teams)).toBe(true);
  });
});
