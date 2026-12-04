/**
 * Document access helpers for Docs & Planning (DOCS-P0-001 / P0-006).
 *
 * Public docs: creator, org owner/admin, and collaborators (editors) may edit.
 * Private docs: creator + collaborators only (no password challenge).
 * Delete: creator or org owner/admin only.
 */

export type DocLike = {
  createdBy?: { _id?: unknown; id?: string; toString?: () => string } | string | null;
  collaborators?: Array<{ _id?: unknown; id?: string; toString?: () => string } | string>;
  isPrivate?: boolean;
  organizationId?: { toString?: () => string } | string;
};

export type UserLike = {
  _id?: unknown;
  id?: string;
  role?: string;
};

function idOf(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const obj = value as {
      _id?: unknown;
      id?: string;
      toHexString?: () => string;
      toString?: () => string;
    };

    // Mongoose / BSON ObjectId — never recurse via ObjectId._id (self-referential)
    if (typeof obj.toHexString === "function") {
      try {
        return obj.toHexString();
      } catch {
        /* fall through */
      }
    }

    if (obj.id && typeof obj.id === "string") return obj.id;

    // Populated user refs: { _id: ObjectId, firstName, ... }
    if (obj._id != null && obj._id !== value) {
      return idOf(obj._id);
    }

    if (typeof obj.toString === "function") {
      const s = obj.toString();
      if (s && s !== "[object Object]") return s;
    }
  }
  return null;
}

export function isOrgAdmin(user: UserLike | null | undefined): boolean {
  const role = user?.role;
  return role === "owner" || role === "admin";
}

export function isDocCreator(doc: DocLike, userId: string): boolean {
  const creatorId = idOf(doc.createdBy);
  return !!creatorId && creatorId === userId;
}

export function isDocCollaborator(doc: DocLike, userId: string): boolean {
  return (doc.collaborators || []).some((c) => idOf(c) === userId);
}

/** Who may open/read full document content. */
export function canViewDoc(doc: DocLike, userId: string, user?: UserLike | null): boolean {
  if (!doc.isPrivate) return true;
  if (isDocCreator(doc, userId)) return true;
  if (isDocCollaborator(doc, userId)) return true;
  // Org admins can open private docs for support/compliance (still not listed in search)
  if (isOrgAdmin(user)) return true;
  return false;
}

/** Who may PATCH content/metadata (excluding privacy-only fields which stay creator-gated). */
export function canEditDoc(doc: DocLike, userId: string, user?: UserLike | null): boolean {
  if (isDocCreator(doc, userId)) return true;
  if (isOrgAdmin(user)) return true;
  if (isDocCollaborator(doc, userId)) return true;
  return false;
}

/** Who may hard-delete (or soft-delete once that ships). */
export function canDeleteDoc(doc: DocLike, userId: string, user?: UserLike | null): boolean {
  if (isDocCreator(doc, userId)) return true;
  if (isOrgAdmin(user)) return true;
  return false;
}

/** Who may change isPrivate / collaborators. */
export function canManageAccess(doc: DocLike, userId: string, user?: UserLike | null): boolean {
  if (isDocCreator(doc, userId)) return true;
  if (isOrgAdmin(user)) return true;
  return false;
}

/** Who may transfer document ownership to another org member. */
export function canTransferOwnership(
  doc: DocLike,
  userId: string,
  user?: UserLike | null
): boolean {
  if (isDocCreator(doc, userId)) return true;
  if (isOrgAdmin(user)) return true;
  return false;
}
