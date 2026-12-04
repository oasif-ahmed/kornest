import mongoose from "mongoose";

const noticeChannelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true },
    type: { type: String, enum: ["organization", "department"], required: true },
    description: { type: String },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "Team" },
    publishers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    quickResources: [
      {
        label: { type: String, required: true },
        url: { type: String, required: true },
        icon: { type: String, default: "Link" },
      },
    ],
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

noticeChannelSchema.index({ organizationId: 1 });
noticeChannelSchema.index({ slug: 1, organizationId: 1 }, { unique: true });

noticeChannelSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const NoticeChannel =
  mongoose.models.NoticeChannel || mongoose.model("NoticeChannel", noticeChannelSchema);
