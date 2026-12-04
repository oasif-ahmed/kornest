import { RequestHandler } from "express";
import pkg from "agora-token";
import {
  requireOrgContext,
  assertWriteAccess,
  assertModule,
  gateError,
  GateErrorCode,
} from "../lib/featureGate";
import { getEffectiveLimits } from "../lib/subscriptionAccess";
import { checkOrgVideoAccess, getOrgForVideoCheck } from "../lib/videoUsage";

const { RtcTokenBuilder, RtcRole } = pkg;

export const handleGetAgoraToken: RequestHandler = async (req, res) => {
  const ctx = await requireOrgContext(req, res);
  if (!ctx) return;
  if (!assertWriteAccess(ctx, res, req)) return;
  if (!assertModule(ctx, res, "rooms")) return;

  const refreshed = await getOrgForVideoCheck(ctx.org._id.toString());
  const videoCheck = checkOrgVideoAccess(refreshed ?? ctx.org);
  if (!videoCheck.allowed) {
    return gateError(
      res,
      (videoCheck.reason ?? "upgrade_required") as GateErrorCode,
      videoCheck.message ?? "Video not available.",
      { module: "rooms" }
    );
  }

  const limits = getEffectiveLimits(ctx.org);
  if (limits.videoMinutesPerMonth <= 0) {
    return gateError(
      res,
      "upgrade_required",
      "Video is not included on your plan. Upgrade to Team or Business.",
      { module: "rooms" }
    );
  }

  const appId = process.env.AGORA_APP_ID;
  const appCertificate = process.env.AGORA_APP_CERTIFICATE;

  const channelName = req.query.channelName as string;
  const uid = parseInt(req.query.uid as string) || 0;

  if (!appId || !appCertificate) {
    return res.status(500).json({ error: "Agora credentials not configured" });
  }

  if (!channelName) {
    return res.status(400).json({ error: "channelName is required" });
  }

  const role = RtcRole.PUBLISHER;
  const expirationTimeInSeconds = 3600 * 2;
  const currentTimestamp = Math.floor(Date.now() / 1000);
  const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

  try {
    const token = RtcTokenBuilder.buildTokenWithUid(
      appId,
      appCertificate,
      channelName,
      uid,
      role,
      privilegeExpiredTs,
      privilegeExpiredTs
    );

    res.json({ token, appId });
  } catch (error) {
    console.error("Error generating Agora token:", error);
    res.status(500).json({ error: "Failed to generate token" });
  }
};
