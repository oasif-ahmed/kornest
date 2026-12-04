import { Request, Response } from "express";
import mongoose from "mongoose";
import { Organization, User } from "../models";
import { ensureOrganizationBilling, syncOrganizationSeatCount } from "./orgSubscription";
import {
  hasModule,
  isReadOnlyOrg,
  TRIAL_GRACE_DAYS,
  TRIAL_LENGTH_DAYS,
} from "./subscriptionAccess";
import { PlanId } from "../constants/plans";
import { extractBearerToken, verifyAuthToken } from "./authToken";

export { TRIAL_GRACE_DAYS, TRIAL_LENGTH_DAYS };

export type GateErrorCode =
  | "upgrade_required"
  | "read_only"
  | "seat_limit"
  | "sprint_limit"
  | "sprint_complete_locked"
  | "video_limit"
  | "participant_limit"
  | "room_limit";

export interface OrgContext {
  user: any;
  org: any;
  planId: PlanId;
}

export function isBillingWriteAllowed(req: Request): boolean {
  const path = req.path || "";
  return (
    req.method === "GET" ||
    path.startsWith("/api/billing") ||
    path.startsWith("/api/auth/me") ||
    path.startsWith("/api/auth/profile")
  );
}

export function gateError(
  res: Response,
  code: GateErrorCode,
  message: string,
  extra?: Record<string, unknown>
) {
  return res.status(403).json({
    error: code,
    message,
    upgradeUrl: "/pricing",
    ...extra,
  });
}

export async function loadOrgContext(req: Request): Promise<OrgContext | null> {
  const bearer = extractBearerToken(req);
  let userId: string | undefined;

  if (bearer) {
    userId = verifyAuthToken(bearer) ?? undefined;
    const headerId = req.headers["x-user-id"] as string | undefined;
    if (userId && headerId && headerId !== userId) return null;
  } else if (process.env.AUTH_STRICT !== "true") {
    userId = req.headers["x-user-id"] as string | undefined;
  }

  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) return null;

  // Avatar images can be large data URLs; they are not needed for authorization.
  const user = await User.findById(userId).select("-avatarUrl").lean();
  if (!user?.organizationId) return null;

  const org = await Organization.findById(user.organizationId);
  if (!org) return null;

  await ensureOrganizationBilling(org);

  return {
    user,
    org,
    planId: org.subscription.plan as PlanId,
  };
}

export async function requireOrgContext(
  req: Request,
  res: Response
): Promise<OrgContext | null> {
  const ctx = await loadOrgContext(req);
  if (!ctx) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return ctx;
}

export function assertWriteAccess(
  ctx: OrgContext,
  res: Response,
  req?: Request
): boolean {
  if (req && isBillingWriteAllowed(req)) return true;
  if (!isReadOnlyOrg(ctx.org)) return true;
  gateError(
    res,
    "read_only",
    "Your organization is in read-only mode. Upgrade or renew to make changes."
  );
  return false;
}

export function assertModule(
  ctx: OrgContext,
  res: Response,
  module: string
): boolean {
  if (hasModule(ctx.org, module)) return true;
  gateError(res, "upgrade_required", `Upgrade your plan to access ${module}.`, {
    module,
    plan: ctx.org.subscription?.plan,
  });
  return false;
}

export async function assertSeatAvailable(
  ctx: OrgContext,
  res: Response
): Promise<boolean> {
  await syncOrganizationSeatCount(ctx.org._id);
  const refreshed = await Organization.findById(ctx.org._id).lean();
  const seatCount = refreshed?.usage?.seatCount ?? 0;
  const seatLimit = refreshed?.subscription?.seatLimit ?? 0;
  if (seatCount < seatLimit) return true;
  gateError(
    res,
    "seat_limit",
    `Seat limit reached (${seatCount}/${seatLimit}). Upgrade to invite more members.`,
    { seatCount, seatLimit }
  );
  return false;
}
