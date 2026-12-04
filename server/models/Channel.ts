import mongoose from "mongoose";

const channelSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, sparse: true }, // unique scoped to org via index below
    description: { type: String, default: "" },
    isPinned: { type: Boolean, default: false },
    unread: { type: Number, default: 0 },
    type: { type: String, enum: ["public", "private"], default: "public" },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization" },
  },
  { timestamps: true }
);

channelSchema.index({ slug: 1, organizationId: 1 }, { unique: true });
channelSchema.index({ organizationId: 1 });

channelSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any).slug || (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

export const Channel = mongoose.models.Channel || mongoose.model("Channel", channelSchema);
