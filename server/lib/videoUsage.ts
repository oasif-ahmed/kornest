import mongoose from "mongoose";
import { Meeting, Organization } from "../models";
import { ensureOrganizationBilling } from "./orgSubscription";
import {
  getEffectiveLimits,
  hasModule,
  isReadOnlyOrg,
} from "./subscriptionAccess";

export type VideoJoinDenyReason =
  | "upgrade_required"
  | "read_only"
  | "video_limit"
  | "participant_limit"
  | "room_limit"
  | "unauthorized";

export interface VideoJoinCheckResult {
  allowed: boolean;
  reason?: VideoJoinDenyReason;
  message?: string;
  organizationId?: string;
}

/**
 * Billable minutes by video engine:
 * - **sfu** (custom Meetings / mediasoup): wall-clock duration only
 * - **agora** (Room): participant-minutes = duration × unique participants
 */
export function calculateBillableMinutes(
  durationSeconds: number,
  participantCount: number,
  videoEngine: "agora" | "sfu" = "agora"
): number {
  const durationMinutes = durationSeconds / 60;
  if (videoEngine === "sfu") {
    return Math.max(1, Math.ceil(durationMinutes));
  }
  const participants = Math.max(1, participantCount);
  return Math.max(1, Math.ceil(durationMinutes * participants));
}

export async function resolveOrgIdFromRoomId(
  roomId: string
): Promise<string | null> {
  const id = roomId.trim().toLowerCase();
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const meeting = await Meeting.findById(id).select("organizationId").lean();
  return meeting?.organizationId?.toString() ?? null;
}

export async function getOrgForVideoCheck(
  organizationId: string
): Promise<any | null> {
  const org = await Organization.findById(organizationId);
  if (!org) return null;
  await ensureOrganizationBilling(org);
  return org;
}

export function checkOrgVideoAccess(org: any): VideoJoinCheckResult {
  if (isReadOnlyOrg(org)) {
    return {
      allowed: false,
      reason: "read_only",
      message: "Organization is in read-only mode.",
      organizationId: org._id?.toString(),
    };
  }
  if (!hasModule(org, "rooms")) {
    return {
      allowed: false,
      reason: "upgrade_required",
      message: "Upgrade your plan to access video.",
      organizationId: org._id?.toString(),
    };
  }
  const limits = getEffectiveLimits(org);
  if (limits.videoMinutesPerMonth <= 0) {
    return {
      allowed: false,
      reason: "upgrade_required",
      message: "Video is not included on your plan.",
      organizationId: org._id?.toString(),
    };
  }
  const used = org.usage?.videoMinutesUsed ?? 0;
  if (used >= limits.videoMinutesPerMonth) {
    return {
      allowed: false,
      reason: "video_limit",
      message: `Monthly video limit reached (${used}/${limits.videoMinutesPerMonth} min).`,
      organizationId: org._id?.toString(),
    };
  }
  return { allowed: true, organizationId: org._id?.toString() };
}

export function checkParticipantCapacity(
  org: any,
  currentUniqueParticipants: number,
  isNewParticipant: boolean
): VideoJoinCheckResult {
  const max = getEffectiveLimits(org).maxMeetingParticipants;
  if (max <= 0) {
    return {
      allowed: false,
      reason: "upgrade_required",
      message: "Video participants not available on your plan.",
      organizationId: org._id?.toString(),
    };
  }
  const afterJoin = isNewParticipant
    ? currentUniqueParticipants + 1
    : currentUniqueParticipants;
  if (afterJoin > max) {
    return {
      allowed: false,
      reason: "participant_limit",
      message: `Participant limit reached (${max} max on your plan).`,
      organizationId: org._id?.toString(),
    };
  }
  return { allowed: true, organizationId: org._id?.toString() };
}

export async function assertVideoJoinAllowed(params: {
  organizationId: string;
  currentUniqueParticipants: number;
  isNewParticipant: boolean;
}): Promise<VideoJoinCheckResult> {
  const org = await getOrgForVideoCheck(params.organizationId);
  if (!org) {
    return { allowed: false, reason: "unauthorized", message: "Organization not found." };
  }
  const access = checkOrgVideoAccess(org);
  if (!access.allowed) return access;
  return checkParticipantCapacity(
    org,
    params.currentUniqueParticipants,
    params.isNewParticipant
  );
}

export async function addVideoMinutesUsed(
  organizationId: mongoose.Types.ObjectId | string,
  minutes: number
): Promise<void> {
  if (minutes <= 0) return;
  await Organization.updateOne(
    { _id: organizationId },
    { $inc: { "usage.videoMinutesUsed": minutes } }
  );
}

export async function countActiveRooms(organizationId: string): Promise<number> {
  return Meeting.countDocuments({
    organizationId,
    type: "room",
    status: { $in: ["scheduled", "ongoing"] },
  });
}

export async function assertRoomCreateAllowed(org: any): Promise<VideoJoinCheckResult> {
  const access = checkOrgVideoAccess(org);
  if (!access.allowed) return access;

  const maxRooms = getEffectiveLimits(org).maxRooms;
  if (maxRooms <= 0) {
    return {
      allowed: false,
      reason: "upgrade_required",
      message: "Corporate rooms are not included on your plan.",
      organizationId: org._id?.toString(),
    };
  }
  const active = await countActiveRooms(org._id.toString());
  if (active >= maxRooms) {
    return {
      allowed: false,
      reason: "room_limit",
      message: `Room limit reached (${active}/${maxRooms}). Upgrade or end an existing room.`,
      organizationId: org._id?.toString(),
    };
  }
  return { allowed: true, organizationId: org._id?.toString() };
}
