import mongoose from "mongoose";

const leaveBalanceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    annualTotal: { type: Number, default: 10 },
    annualUsed: { type: Number, default: 0 },
    sickTotal: { type: Number, default: 10 },
    sickUsed: { type: Number, default: 0 },
    casualTotal: { type: Number, default: 5 },
    casualUsed: { type: Number, default: 0 },
    parentalTotal: { type: Number, default: 90 },
    parentalUsed: { type: Number, default: 0 },
    extraEntitlements: [{
      policyKey: { type: String, required: true },
      policyId: { type: mongoose.Schema.Types.ObjectId, ref: "LeavePolicy" },
      label: { type: String, required: true },
      totalDays: { type: Number, default: 0 },
      usedDays: { type: Number, default: 0 },
    }],
    policyAssignments: [{
      policyId: { type: mongoose.Schema.Types.ObjectId, ref: "LeavePolicy", required: true },
      policyKey: { type: String, required: true },
      policyLabel: { type: String, required: true },
      category: { type: String, enum: ["annual", "sick", "casual", "parental", "other"], required: true },
      totalDays: { type: Number, default: 0 },
      assignedAt: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true }
);

leaveBalanceSchema.index({ organizationId: 1 });

leaveBalanceSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const LeaveBalance = mongoose.models.LeaveBalance || mongoose.model("LeaveBalance", leaveBalanceSchema);
