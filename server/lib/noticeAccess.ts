import { Request, Response } from "express";
import mongoose from "mongoose";
import { NoticeChannel } from "../models";
import {
  assertModule,
  assertWriteAccess,
  requireOrgContext,
  OrgContext,
} from "./featureGate";
import { isNoticeAdmin } from "./noticeAudience";

export type NoticeAccessContext = OrgContext & {
  userId: string;
  userRole: string;
  organizationId: string;
  userName: string;
};

/**
 * Auth + noticeboard plan module gate for all notice routes (NB-P1-012).
 */
export async function requireNoticeAccess(
  req: Request,
  res: Response,
  options: { write?: boolean } = {}
): Promise<NoticeAccessContext | null> {
  const ctx = await requireOrgContext(req, res);
  if (!ctx) return null;
  if (!assertModule(ctx, res, "noticeboard")) return null;
  if (options.write && !assertWriteAccess(ctx, res, req)) return null;

  const userId = ctx.user._id.toString();
  const organizationId = ctx.user.organizationId.toString();
  const userRole = ctx.user.role || "member";
  const userName = `${ctx.user.firstName || ""} ${ctx.user.lastName || ""}`.trim() || "Unknown";

  return {
    ...ctx,
    userId,
    userRole,
    organizationId,
    userName,
  };
}

export async function canPublishToChannel(
  userId: string,
  userRole: string,
  channelId: string,
  organizationId: string
): Promise<boolean> {
  if (isNoticeAdmin(userRole)) return true;
  if (!mongoose.Types.ObjectId.isValid(channelId)) return false;
  const channel = await NoticeChannel.findOne({ _id: channelId, organizationId })
    .select("publishers")
    .lean();
  if (!channel) return false;
  return ((channel as any).publishers || []).some((p: any) => p.toString() === userId);
}

export async function getPublishableChannelIds(
  userId: string,
  userRole: string,
  organizationId: string
): Promise<string[] | "all"> {
  if (isNoticeAdmin(userRole)) return "all";
  const channels = await NoticeChannel.find({
    organizationId,
    publishers: new mongoose.Types.ObjectId(userId),
  })
    .select("_id")
    .lean();
  return channels.map((c: any) => c._id.toString());
}
