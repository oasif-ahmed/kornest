import { Request, Response } from "express";
import { getUserFromReq } from "./requestAuth";

export type OrgAdminRole = "owner" | "admin";

export interface OrgAdminContext {
  userId: string;
  organizationId: string;
  userName: string;
  userRole: OrgAdminRole | "member";
  user: {
    _id: { toString(): string };
    organizationId?: { toString(): string };
    firstName: string;
    lastName: string;
    role: string;
    email?: string;
  };
}

export function isOrgAdminRole(role: string | undefined): role is OrgAdminRole {
  return role === "owner" || role === "admin";
}

/**
 * Requires authenticated org member with owner or admin role.
 * Sends 401/403 and returns null when unauthorized.
 */
export async function requireOrgAdmin(
  req: Request,
  res: Response
): Promise<OrgAdminContext | null> {
  const user = await getUserFromReq(req);
  if (!user?.organizationId) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }

  if (!isOrgAdminRole(user.role)) {
    res.status(403).json({ error: "Unauthorized: Admin privileges required" });
    return null;
  }

  return {
    userId: user._id.toString(),
    organizationId: user.organizationId.toString(),
    userName: `${user.firstName} ${user.lastName}`,
    userRole: user.role,
    user,
  };
}
