import { Request, Response } from "express";
import { requireOrgContext, assertWriteAccess, assertModule, OrgContext } from "./featureGate";

export async function requireLeaveContext(
  req: Request,
  res: Response,
  options?: { write?: boolean }
): Promise<OrgContext | null> {
  const ctx = await requireOrgContext(req, res);
  if (!ctx) return null;
  if (options?.write && !assertWriteAccess(ctx, res, req)) return null;
  if (!assertModule(ctx, res, "leave")) return null;
  return ctx;
}
