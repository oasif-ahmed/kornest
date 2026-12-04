import { useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useMembers } from "@/hooks/useMembers";
import { useTeamMembers } from "@/hooks/useTeam";

export interface MemberMapEntry {
  name: string;
  avatarUrl?: string;
  initials: string;
}

function initialsFromParts(firstName?: string, lastName?: string, email?: string): string {
  const first = (firstName || "").trim();
  const last = (lastName || "").trim();
  if (first || last) {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || "?";
  }
  return (email || "?").slice(0, 2).toUpperCase();
}

/** Resolve org + team members into a single id → display map for list cards. */
export function useMemberMap() {
  const { user } = useAuth();
  const { data: orgMembers = [] } = useMembers();
  const { data: teamMembers = [] } = useTeamMembers(user?.id);

  return useMemo(() => {
    const map = new Map<string, MemberMapEntry>();

    for (const m of orgMembers) {
      map.set(m.id, {
        name: `${m.firstName} ${m.lastName}`.trim() || m.email,
        avatarUrl: m.avatarUrl,
        initials: initialsFromParts(m.firstName, m.lastName, m.email),
      });
    }

    for (const m of teamMembers) {
      if (map.has(m.id)) continue;
      map.set(m.id, {
        name: `${m.firstName} ${m.lastName}`.trim() || m.email,
        avatarUrl: (m as { avatarUrl?: string }).avatarUrl,
        initials: initialsFromParts(m.firstName, m.lastName, m.email),
      });
    }

    return map;
  }, [orgMembers, teamMembers]);
}
