import mongoose from "mongoose";

/**
 * Per-organization sequence for human-readable support ticket numbers.
 * Upsert + $inc keeps allocation atomic without seeding.
 */
const supportTicketCounterSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      unique: true,
    },
    /** Increments from 0; ticket number = 1000 + seq */
    seq: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

export const SupportTicketCounter =
  mongoose.models.SupportTicketCounter ||
  mongoose.model("SupportTicketCounter", supportTicketCounterSchema);

export async function nextSupportTicketNumber(
  organizationId: mongoose.Types.ObjectId | string
): Promise<number> {
  const orgId =
    typeof organizationId === "string"
      ? new mongoose.Types.ObjectId(organizationId)
      : organizationId;

  const counter = await SupportTicketCounter.findOneAndUpdate(
    { organizationId: orgId },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  ).lean();

  const seq = typeof counter?.seq === "number" ? counter.seq : 1;
  return 1000 + seq;
}
