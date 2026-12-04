import mongoose from "mongoose";

const leavePolicySchema = new mongoose.Schema(
  {
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    key: { type: String, required: true },
    category: {
      type: String,
      enum: ["annual", "sick", "casual", "parental", "other"],
      default: "other",
    },
    label: { type: String, required: true },
    totalDays: { type: Number, required: true },
    description: { type: String },
    carryOverDays: { type: Number, default: 0 },
    approvalType: { type: String, enum: ["manager", "auto", "hr"], default: "manager" },
    rules: [{ type: String }],
    /** Structured enforcement fields (LEAVE-P2-003 / P2-007) */
    isUnpaid: { type: Boolean, default: false },
    minNoticeDays: { type: Number, default: 0 },
    maxConsecutiveDays: { type: Number, default: 0 },
    requireDocumentAfterDays: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

leavePolicySchema.index({ organizationId: 1, key: 1 }, { unique: true });

leavePolicySchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const LeavePolicy = mongoose.models.LeavePolicy || mongoose.model("LeavePolicy", leavePolicySchema);
