import mongoose from "mongoose";

const leaveBalanceEventSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    leaveType: { type: String, required: true },
    eventType: {
      type: String,
      enum: ["deduction", "adjustment", "policy_sync", "reversal", "accrual", "carry_forward"],
      required: true,
    },
    delta: { type: Number, required: true },
    balanceAfter: { type: Number },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: "LeaveRequest" },
    note: { type: String },
  },
  { timestamps: true }
);

leaveBalanceEventSchema.index({ organizationId: 1, userId: 1, createdAt: -1 });

leaveBalanceEventSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: Record<string, unknown>) => {
    ret.id = (ret._id as { toString(): string })?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const LeaveBalanceEvent =
  mongoose.models.LeaveBalanceEvent ||
  mongoose.model("LeaveBalanceEvent", leaveBalanceEventSchema);
