import mongoose from "mongoose";

const approvalFlowSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  role: { type: String, enum: ["manager", "hr"], required: true },
  status: { type: String, enum: ["done", "pending", "waiting"], default: "waiting" },
  delegatedFromId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  updatedAt: { type: Date }
}, { _id: false });

const leaveRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    leaveType: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    totalDays: { type: Number, required: true },
    halfDay: { type: Boolean, default: false },
    halfDayPeriod: { type: String, enum: ["am", "pm"], required: false },
    reason: { type: String, required: true },
    handoverTo: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    /** Approver selected on Apply Leave ("Report to") */
    reportTo: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ["pending", "approved", "rejected", "cancelled", "draft"], default: "pending" },
    supportingDocumentUrl: { type: String },
    approvedBy: { type: String },
    rejectReason: { type: String },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    approvalFlow: [approvalFlowSchema]
  },
  { timestamps: true }
);

leaveRequestSchema.index({ userId: 1 });
leaveRequestSchema.index({ organizationId: 1 });
leaveRequestSchema.index({ status: 1 });
leaveRequestSchema.index({ organizationId: 1, status: 1, startDate: -1 });
leaveRequestSchema.index({ organizationId: 1, userId: 1, startDate: 1, endDate: 1 });

leaveRequestSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const LeaveRequest = mongoose.models.LeaveRequest || mongoose.model("LeaveRequest", leaveRequestSchema);
