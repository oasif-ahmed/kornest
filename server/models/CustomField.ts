import mongoose from "mongoose";

const customFieldSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    key: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["text", "number", "select", "date"],
      default: "text",
    },
    options: [{ type: String }],
    appliesTo: [{ type: String }],
  },
  { timestamps: true }
);

customFieldSchema.index({ organizationId: 1, key: 1 }, { unique: true });

customFieldSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

if (mongoose.models.CustomField) {
  delete mongoose.models.CustomField;
}

export const CustomField = mongoose.model("CustomField", customFieldSchema);
