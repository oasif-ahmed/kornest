import mongoose from "mongoose";

const labelSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    /** Lowercase unique key within org (AGILE-P1-009). */
    nameKey: { type: String, required: true },
    color: { type: String, default: "#64748b" },
  },
  { timestamps: true }
);

labelSchema.index({ organizationId: 1, nameKey: 1 }, { unique: true });

labelSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

if (mongoose.models.Label) {
  delete mongoose.models.Label;
}

export const Label = mongoose.model("Label", labelSchema);
