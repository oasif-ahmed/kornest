import mongoose from "mongoose";

const platformSettingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "global" },
    hiddenNavRoutes: { type: [String], default: [] },
    /** Default Business trial length (days) for new signups. */
    trialLengthDays: { type: Number, default: 45, min: 1, max: 365 },
  },
  { timestamps: true, collection: "platform_settings" }
);

platformSettingsSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const PlatformSettings =
  mongoose.models.PlatformSettings ||
  mongoose.model("PlatformSettings", platformSettingsSchema);
