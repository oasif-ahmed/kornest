import mongoose from "mongoose";

export const NOTICE_TYPES = [
  "general",
  "hr",
  "policy",
  "emergency",
  "event",
  "recognition",
  "compliance",
  "maintenance",
] as const;

export type NoticeType = (typeof NOTICE_TYPES)[number];

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    filename: { type: String, required: true },
    mimeType: { type: String },
    size: { type: Number },
    fileId: { type: String },
  },
  { _id: false }
);

const noticeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    content: { type: String, required: true },
    /** plain = legacy text; html = TipTap/HTML body (NB-P2-001) */
    contentFormat: { type: String, enum: ["plain", "html"], default: "plain" },
    noticeType: {
      type: String,
      enum: NOTICE_TYPES,
      default: "general",
    },
    channelId: { type: mongoose.Schema.Types.ObjectId, ref: "NoticeChannel", required: true },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    priority: { type: String, enum: ["normal", "urgent"], default: "normal" },
    status: {
      type: String,
      enum: ["draft", "scheduled", "published", "archived"],
      default: "published",
    },

    isPinned: { type: Boolean, default: false },
    actionRequired: { type: Boolean, default: false },
    actionLabel: { type: String, default: "Acknowledge" },
    actionUrl: { type: String },
    tags: [{ type: String }],
    attachments: { type: [attachmentSchema], default: [] },

    audience: {
      type: String,
      enum: ["all_staff", "full_time", "team", "custom"],
      default: "all_staff",
    },
    audienceTeamIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Team" }],

    expiresAt: { type: Date },
    publishedAt: { type: Date, default: Date.now },
    sendEmailOnPublish: { type: Boolean, default: false },
    sendAckReminders: { type: Boolean, default: false },

    /**
     * Legacy receipts — kept for dual-write during NB-P2-007 migration.
     * Prefer NoticeReceipt collection for new reads.
     */
    seenBy: { type: [mongoose.Schema.Types.Mixed], default: [] },
    acknowledgedBy: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

noticeSchema.index({ organizationId: 1, channelId: 1, createdAt: -1 });
noticeSchema.index({ organizationId: 1, status: 1, publishedAt: 1 });
noticeSchema.index({ status: 1, publishedAt: 1 });
noticeSchema.index({ status: 1, expiresAt: 1 });
noticeSchema.index({ organizationId: 1, noticeType: 1, createdAt: -1 });
noticeSchema.index({ title: "text", content: "text", tags: "text" });

noticeSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

// Hot reload can keep an older compiled model compiled before `attachments`
// (and other fields) existed — unknown paths are then stripped on save.
if (mongoose.models.Notice) {
  delete (mongoose.models as any).Notice;
  delete (mongoose.connection.models as any).Notice;
}

export const Notice = mongoose.model("Notice", noticeSchema);
