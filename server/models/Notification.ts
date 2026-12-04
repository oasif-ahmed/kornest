import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        "task_assigned",
        "task_updated",
        "task_comment",
        "leave_submitted",
        "leave_approved",
        "leave_rejected",
        "leave_pending",
        "leave_cancelled",
        "notice_published",
        "notice_ack_required",
        "notice_ack_reminder",
        "chat_dm",
        "chat_channel",
        "meeting_invite",
        "meeting_reminder",
        "team_invite_accepted",
        "system",
      ],
    },
    title: { type: String, required: true },
    body: { type: String, required: true, maxlength: 500 },
    read: { type: Boolean, default: false },
    dismissed: { type: Boolean, default: false },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    actorName: { type: String },
    entityType: {
      type: String,
      enum: ["task", "leave", "notice", "message", "meeting", "user", "channel"],
    },
    entityId: { type: String },
    href: { type: String },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    readAt: { type: Date },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, dismissed: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, read: 1 });
notificationSchema.index({ userId: 1, entityType: 1, entityId: 1, type: 1 });

notificationSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Notification =
  mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
