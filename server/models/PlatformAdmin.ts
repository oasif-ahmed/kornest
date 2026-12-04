import mongoose from "mongoose";

const platformAdminSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["owner", "admin", "viewer"],
      default: "owner",
      required: true,
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: "platform_admins" }
);

platformAdminSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    return ret;
  },
});

// Re-register when schema changes (e.g. role field added) so hot reload persists updates.
if (mongoose.models.PlatformAdmin) {
  delete (mongoose.models as Record<string, unknown>).PlatformAdmin;
  delete (mongoose.connection.models as Record<string, unknown>).PlatformAdmin;
}

export const PlatformAdmin = mongoose.model("PlatformAdmin", platformAdminSchema);
