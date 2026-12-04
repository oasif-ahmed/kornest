import mongoose from "mongoose";

const meetingSessionSchema = new mongoose.Schema(
  {
    meetingId: { type: mongoose.Schema.Types.ObjectId, ref: "Meeting" },
    roomId: { type: String, required: true },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
    meetingTitle: { type: String, required: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, required: true },
    durationSeconds: { type: Number, required: true },
    participantCount: { type: Number, default: 0 },
    videoEngine: { type: String, enum: ["agora", "sfu"], default: "agora" },
  },
  { timestamps: true }
);

meetingSessionSchema.index({ organizationId: 1, endedAt: -1 });
meetingSessionSchema.index({ meetingId: 1, endedAt: -1 });

meetingSessionSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

export const MeetingSession =
  mongoose.models.MeetingSession ||
  mongoose.model("MeetingSession", meetingSessionSchema);
