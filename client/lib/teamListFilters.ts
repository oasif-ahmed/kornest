import { Team, getTeamMemberIds } from "@shared/api";

export type TeamSort = "name" | "members" | "created";
export type TeamsPageView = "teams" | "people";

export interface TeamListFilters {
  search: string;
  mine: boolean;
  minMembers: number;
  userId?: string;
}

export function filterTeams(teams: Team[], filters: TeamListFilters): Team[] {
  const q = filters.search.trim().toLowerCase();

  return teams.filter((team) => {
    if (q) {
      const haystack = `${team.name} ${team.description || ""}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    const memberIds = getTeamMemberIds(team.members);
    const memberCount = team.memberCount ?? memberIds.length;
    if (filters.mine && filters.userId && !memberIds.includes(filters.userId)) {
      return false;
    }
    if (filters.minMembers > 0 && memberCount < filters.minMembers) {
      return false;
    }
    return true;
  });
}

export function sortTeams(teams: Team[], sort: TeamSort): Team[] {
  const copy = [...teams];
  switch (sort) {
    case "name":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "members":
      return copy.sort(
        (a, b) =>
          (b.memberCount ?? getTeamMemberIds(b.members).length) -
          (a.memberCount ?? getTeamMemberIds(a.members).length)
      );
    case "created":
      return copy.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    default:
      return copy;
  }
}

export function getTeamsForMember(memberId: string, teams: Team[]): Team[] {
  return teams.filter((team) => getTeamMemberIds(team.members).includes(memberId));
}

export function memberMatchesTeamFilter(
  memberId: string,
  filterTeamId: string,
  teams: Team[]
): boolean {
  if (filterTeamId === "all") return true;
  if (filterTeamId === "unassigned") {
    return !teams.some((team) => getTeamMemberIds(team.members).includes(memberId));
  }
  const team = teams.find((t) => t.id === filterTeamId);
  if (!team) return false;
  return getTeamMemberIds(team.members).includes(memberId);
}
