import mongoose from "mongoose";

const noticeAuditLogSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    noticeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Notice",
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    actorName: { type: String },
    action: {
      type: String,
      enum: [
        "created",
        "updated",
        "published",
        "scheduled",
        "archived",
        "restored",
        "deleted",
        "pinned",
        "unpinned",
        "acknowledged",
        "read",
      ],
      required: true,
    },
    /** Optional field-level diff or snapshot metadata */
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

noticeAuditLogSchema.index({ noticeId: 1, createdAt: -1 });
noticeAuditLogSchema.index({ organizationId: 1, createdAt: -1 });
// Retention handled by NoticeSchedulerService.purgeOldAuditLogs (configurable days)

noticeAuditLogSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const NoticeAuditLog =
  mongoose.models.NoticeAuditLog || mongoose.model("NoticeAuditLog", noticeAuditLogSchema);
