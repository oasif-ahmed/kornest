import { useQuery } from "@tanstack/react-query";
import { authFetch } from "@/lib/api";

export interface Member {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  status: string;
  avatarUrl?: string;
}

export function useMembers() {
  return useQuery({
    queryKey: ["members"],
    queryFn: async (): Promise<Member[]> => {
      const res = await authFetch("/api/auth/members");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch members");
      return data.members || [];
    },
  });
}
