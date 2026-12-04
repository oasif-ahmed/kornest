import mongoose from "mongoose";

const FILE_SOURCE_ENUM = [
  "task",
  "chat",
  "doc",
  "profile",
  "comment",
  "submission",
  "meeting",
  "leave",
  "notice",
  "other",
] as const;

const organizationFileSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    storageKey: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    mimeType: { type: String, default: "application/octet-stream" },
    originalName: { type: String, default: "upload" },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    source: {
      type: String,
      enum: [...FILE_SOURCE_ENUM],
      default: "other",
    },
    sourceId: { type: mongoose.Schema.Types.ObjectId },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

organizationFileSchema.index({ organizationId: 1, deletedAt: 1 });

organizationFileSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

// Hot reload may keep an old compiled model without "leave" in the enum.
// Drop and re-register so validation matches the current schema.
if (mongoose.models.OrganizationFile) {
  delete (mongoose.models as any).OrganizationFile;
  delete (mongoose.connection.models as any).OrganizationFile;
}

export const OrganizationFile = mongoose.model("OrganizationFile", organizationFileSchema);
