import mongoose from "mongoose";

const noticeCommentSchema = new mongoose.Schema(
  {
    noticeId: { type: mongoose.Schema.Types.ObjectId, ref: "Notice", required: true },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, maxlength: 2000 },
  },
  { timestamps: true }
);

noticeCommentSchema.index({ noticeId: 1, createdAt: 1 });
noticeCommentSchema.index({ organizationId: 1 });

noticeCommentSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const NoticeComment =
  mongoose.models.NoticeComment || mongoose.model("NoticeComment", noticeCommentSchema);
