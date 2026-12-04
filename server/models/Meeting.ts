import mongoose from "mongoose";

const participantSchema = new mongoose.Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  avatar: { type: String, required: true },
  status: { type: String, enum: ["pending", "accepted", "rejected"], default: "accepted" },
}, { _id: false });

const recurrenceSchema = new mongoose.Schema(
  {
    frequency: {
      type: String,
      enum: ["daily", "weekdays", "weekly"],
      required: true,
    },
    /** Optional end date (ISO). Null/undefined = no end. */
    until: { type: String, default: null },
  },
  { _id: false }
);

const meetingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    status: { type: String, enum: ["scheduled", "ongoing", "ended"], default: "scheduled" },
    type: { type: String, enum: ["meeting", "room"], default: "meeting" },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    participants: [participantSchema],
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
    isPublic: { type: Boolean, default: false },
    accessType: { type: String, enum: ["internal", "public", "invite-only"], default: "internal" },
    /** Standing series — join the same meeting every day/week without recreating */
    isRecurring: { type: Boolean, default: false },
    recurrence: { type: recurrenceSchema, default: null },
  },
  { timestamps: true }
);

meetingSchema.index({ organizationId: 1 });

meetingSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

// Force model re-registration if the schema is outdated (hot-reload can cache stale schemas)
const cachedMeeting = mongoose.models.Meeting;
const participantStatusPath = cachedMeeting?.schema?.path("participants")?.schema?.path("status");
if (
  cachedMeeting &&
  (!cachedMeeting.schema.path("type") ||
    !cachedMeeting.schema.path("accessType") ||
    !cachedMeeting.schema.path("isRecurring") ||
    !participantStatusPath)
) {
  mongoose.deleteModel("Meeting");
}
export const Meeting = mongoose.models.Meeting || mongoose.model("Meeting", meetingSchema);
