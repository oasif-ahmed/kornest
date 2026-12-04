import mongoose from "mongoose";

const orgActivityLogSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    actorEmail: { type: String },
    actorName: { type: String },
    action: { type: String, required: true },
    targetUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    targetEmail: { type: String },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    source: {
      type: String,
      enum: ["user", "system", "stripe"],
      default: "user",
    },
  },
  { timestamps: true }
);

orgActivityLogSchema.index({ organizationId: 1, createdAt: -1 });
orgActivityLogSchema.index({ action: 1, createdAt: -1 });

orgActivityLogSchema.virtual("id").get(function () {
  return this._id.toString();
});

orgActivityLogSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const OrgActivityLog =
  mongoose.models.OrgActivityLog || mongoose.model("OrgActivityLog", orgActivityLogSchema);
