import mongoose from "mongoose";
import { Meeting, MeetingSession } from "../models";
import {
  addVideoMinutesUsed,
  calculateBillableMinutes,
} from "../lib/videoUsage";

export async function recordMeetingSessionEnd(params: {
  roomId: string;
  startedAtMs: number;
  participantIds: Set<string>;
  videoEngine?: string;
}) {
  const engine = params.videoEngine === "sfu" ? "sfu" : "agora";
  if (engine !== "agora" && engine !== "sfu") return;

  const endedAtMs = Date.now();
  const durationSeconds = Math.max(
    1,
    Math.floor((endedAtMs - params.startedAtMs) / 1000)
  );
  const participantCount = Math.max(1, params.participantIds.size);
  const billableMinutes = calculateBillableMinutes(
    durationSeconds,
    participantCount,
    engine
  );

  const meetingIdStr = params.roomId.trim();
  let meeting: {
    _id: mongoose.Types.ObjectId;
    organizationId?: mongoose.Types.ObjectId;
    title?: string;
    endTime?: string;
  } | null = null;

  if (mongoose.Types.ObjectId.isValid(meetingIdStr)) {
    meeting = await Meeting.findById(meetingIdStr)
      .select("organizationId title endTime")
      .lean();
  }

  await MeetingSession.create({
    meetingId: meeting?._id,
    roomId: params.roomId,
    organizationId: meeting?.organizationId,
    meetingTitle: meeting?.title ?? params.roomId,
    startedAt: new Date(params.startedAtMs),
    endedAt: new Date(endedAtMs),
    durationSeconds,
    participantCount,
    videoEngine: engine,
  });

  if (meeting?.organizationId) {
    await addVideoMinutesUsed(meeting.organizationId, billableMinutes);
    console.log(
      `[MeetingSession] ${engine} room ${params.roomId}: ${billableMinutes} min billed (${participantCount} participants, ${durationSeconds}s)`
    );
  }

  if (meeting?._id) {
    const endMs = meeting.endTime ? new Date(meeting.endTime).getTime() : 0;
    const stillWithinSchedule = endMs > 0 && endedAtMs < endMs;
    await Meeting.updateOne(
      { _id: meeting._id },
      { status: stillWithinSchedule ? "scheduled" : "ended" }
    );
  }
}
