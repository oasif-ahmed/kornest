import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    filename: { type: String, required: true },
    mimeType: { type: String },
    size: { type: Number },
    fileId: { type: String },
  },
  { _id: false }
);

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String },
    icon: { type: String, default: "Users" },
    color: { type: String, default: "blue" },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    createdById: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    attachments: { type: [attachmentSchema], default: [] },
  },
  { timestamps: true }
);

teamSchema.index({ organizationId: 1 });

teamSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

if (mongoose.models.Team) {
  delete mongoose.models.Team;
  delete mongoose.connection.models.Team;
}

export const Team = mongoose.model("Team", teamSchema);
