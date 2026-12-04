import mongoose from "mongoose";

const platformAuditLogSchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: "PlatformAdmin", required: true },
    adminEmail: { type: String, required: true },
    action: { type: String, required: true }, // e.g. "change_plan", "change_status", "extend_trial", "update_notes"
    details: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

platformAuditLogSchema.index({ createdAt: -1 });
platformAuditLogSchema.index({ organizationId: 1, createdAt: -1 });
platformAuditLogSchema.index({ action: 1, createdAt: -1 });

platformAuditLogSchema.virtual("id").get(function () {
  return this._id.toString();
});

platformAuditLogSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const PlatformAuditLog =
  mongoose.models.PlatformAuditLog || mongoose.model("PlatformAuditLog", platformAuditLogSchema);
