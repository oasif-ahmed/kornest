import { Request } from "express";
import mongoose from "mongoose";
import { User } from "../models";
import { extractBearerToken, verifyAuthToken } from "./authToken";

/**
 * Resolve authenticated user from Bearer token (preferred) or x-user-id (legacy/tests).
 * When a Bearer token is present, x-user-id must match if also sent.
 */
export async function getUserFromReq(req: Request): Promise<any | undefined> {
  const bearer = extractBearerToken(req);
  const headerRaw = req.headers["x-user-id"] || req.headers["X-User-Id"];
  const headerId = Array.isArray(headerRaw) ? headerRaw[0] : headerRaw;

  let userId: string | undefined;

  if (bearer) {
    const verified = verifyAuthToken(bearer);
    if (!verified) return undefined;
    if (headerId && headerId !== verified) return undefined;
    userId = verified;
  } else {
    const strict = process.env.AUTH_STRICT === "true";
    if (strict) return undefined;
    if (!headerId || !mongoose.Types.ObjectId.isValid(headerId)) return undefined;
    userId = headerId;
  }

  try {
    return await User.findById(userId).lean();
  } catch {
    return undefined;
  }
}

export async function getOrganizationIdFromReq(req: Request): Promise<string | undefined> {
  const user = await getUserFromReq(req);
  return user?.organizationId?.toString();
}

export function getVerifiedUserIdFromReq(req: Request): string | undefined {
  const bearer = extractBearerToken(req);
  if (bearer) return verifyAuthToken(bearer) ?? undefined;
  const strict = process.env.AUTH_STRICT === "true";
  if (strict) return undefined;
  const headerRaw = req.headers["x-user-id"] || req.headers["X-User-Id"];
  const headerId = Array.isArray(headerRaw) ? headerRaw[0] : headerRaw;
  if (headerId && mongoose.Types.ObjectId.isValid(headerId)) return headerId;
  return undefined;
}
