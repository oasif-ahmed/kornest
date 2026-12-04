import type { User } from "@/contexts/AuthContext";

export function userHasOrganization(user: User | null | undefined): boolean {
  return !!user?.organizationId;
}

export function getPostLoginPath(user: User): string {
  return userHasOrganization(user) ? "/dashboard" : "/no-organization";
}
