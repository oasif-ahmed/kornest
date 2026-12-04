import mongoose from "mongoose";
import { User } from "../models";

export type SignupType = "email" | "oauth-google" | "oauth-github" | "unknown";

export function inferSignupType(orgName: string): SignupType {
  if (orgName === "Google User Org") return "oauth-google";
  if (orgName === "GitHub User Org") return "oauth-github";
  return "email";
}

export function signupTypeLabel(type: SignupType): string {
  switch (type) {
    case "oauth-google":
      return "Google sign-in (test)";
    case "oauth-github":
      return "GitHub sign-in (test)";
    case "email":
      return "Email signup";
    default:
      return "Unknown";
  }
}

type OwnerFields = {
  firstName?: string;
  lastName?: string;
  email?: string;
};

function ownerDisplayName(owner: OwnerFields | null | undefined): string {
  if (!owner) return "—";
  const name = [owner.firstName, owner.lastName].filter(Boolean).join(" ").trim();
  return name || "—";
}

function ownerEmail(owner: OwnerFields | null | undefined): string {
  if (!owner?.email) return "—";
  return owner.email;
}

/** Resolve org owner from role, ownerId, or populated ownerId. */
export async function resolveOwnersForOrganizations(
  orgs: Array<{ _id: mongoose.Types.ObjectId; ownerId?: unknown; name?: string }>
): Promise<
  Array<{
    id: string;
    name: string;
    ownerName: string;
    ownerEmail: string;
    signupType: SignupType;
    signupLabel: string;
    createdAt: Date;
    plan: string;
  }>
> {
  if (orgs.length === 0) return [];

  const orgIds = orgs.map((o) => o._id);
  const ownerIdStrings = new Set<string>();

  for (const org of orgs) {
    const raw = org.ownerId as any;
    if (!raw) continue;
    if (raw._id) ownerIdStrings.add(raw._id.toString());
    else if (mongoose.Types.ObjectId.isValid(raw)) ownerIdStrings.add(raw.toString());
  }

  const [ownersByOrg, ownersById, membersByOrg] = await Promise.all([
    User.find({ organizationId: { $in: orgIds }, role: "owner" })
      .select("firstName lastName email organizationId")
      .lean(),
    ownerIdStrings.size > 0
      ? User.find({ _id: { $in: [...ownerIdStrings] } })
          .select("firstName lastName email")
          .lean()
      : Promise.resolve([]),
    User.find({ organizationId: { $in: orgIds } })
      .select("firstName lastName email organizationId role createdAt")
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const ownerByOrgId = new Map(
    ownersByOrg.map((u) => [u.organizationId!.toString(), u])
  );
  const ownerByUserId = new Map(ownersById.map((u) => [u._id.toString(), u]));
  const firstMemberByOrgId = new Map<string, (typeof membersByOrg)[0]>();
  for (const u of membersByOrg) {
    const key = u.organizationId!.toString();
    if (!firstMemberByOrgId.has(key)) firstMemberByOrgId.set(key, u);
    if (u.role === "owner") firstMemberByOrgId.set(key, u);
  }

  return orgs.map((o) => {
    const orgId = o._id.toString();
    let owner: OwnerFields | null | undefined = ownerByOrgId.get(orgId);

    if (!owner) {
      const raw = o.ownerId as any;
      if (raw && typeof raw === "object" && raw.email) {
        owner = raw;
      } else {
        const id =
          raw?._id?.toString() ??
          (mongoose.Types.ObjectId.isValid(raw) ? raw.toString() : null);
        if (id) owner = ownerByUserId.get(id);
      }
    }

    if (!owner) {
      owner = firstMemberByOrgId.get(orgId);
    }

    const signupType = inferSignupType(o.name ?? "");
    const sub = (o as any).subscription;

    return {
      id: orgId,
      name: o.name ?? "—",
      ownerName: ownerDisplayName(owner),
      ownerEmail: ownerEmail(owner),
      signupType,
      signupLabel: signupTypeLabel(signupType),
      createdAt: (o as any).createdAt,
      plan: sub?.plan || "starter",
    };
  });
}
