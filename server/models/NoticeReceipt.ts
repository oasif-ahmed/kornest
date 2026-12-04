import mongoose from "mongoose";

const noticeReceiptSchema = new mongoose.Schema(
  {
    noticeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Notice",
      required: true,
      index: true,
    },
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
    readAt: { type: Date },
    ackAt: { type: Date },
  },
  { timestamps: true }
);

noticeReceiptSchema.index({ noticeId: 1, userId: 1 }, { unique: true });
noticeReceiptSchema.index({ organizationId: 1, userId: 1 });

noticeReceiptSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const NoticeReceipt =
  mongoose.models.NoticeReceipt || mongoose.model("NoticeReceipt", noticeReceiptSchema);
