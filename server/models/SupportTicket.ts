import mongoose from "mongoose";

const SUPPORT_STATUSES = ["open", "in_progress", "waiting", "resolved", "closed"] as const;
const SUPPORT_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
const SUPPORT_CATEGORIES = ["account", "billing", "api", "security", "workspace", "other"] as const;
const MESSAGE_AUTHORS = ["user", "agent", "system"] as const;

const supportAttachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 255 },
    url: { type: String, required: true, maxlength: 2048 },
    fileId: { type: mongoose.Schema.Types.ObjectId, ref: "OrganizationFile" },
    mimeType: { type: String, maxlength: 255 },
    sizeBytes: { type: Number, min: 0 },
  },
  { _id: false }
);

const supportMessageSchema = new mongoose.Schema(
  {
    author: { type: String, enum: MESSAGE_AUTHORS, required: true },
    authorName: { type: String, required: true, maxlength: 120 },
    body: { type: String, required: true, maxlength: 10000 },
    attachments: { type: [supportAttachmentSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const supportTicketSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    number: { type: Number, required: true },
    subject: { type: String, required: true, maxlength: 120, trim: true },
    categoryId: { type: String, enum: SUPPORT_CATEGORIES, required: true },
    priority: { type: String, enum: SUPPORT_PRIORITIES, required: true, default: "normal" },
    status: { type: String, enum: SUPPORT_STATUSES, required: true, default: "open" },
    description: { type: String, required: true, maxlength: 10000, trim: true },
    attachments: { type: [supportAttachmentSchema], default: [] },
    messages: { type: [supportMessageSchema], default: [] },
  },
  { timestamps: true }
);

supportTicketSchema.index({ organizationId: 1, userId: 1, updatedAt: -1 });
supportTicketSchema.index({ organizationId: 1, number: 1 }, { unique: true });
supportTicketSchema.index({ organizationId: 1, status: 1, updatedAt: -1 });

supportTicketSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

// Recompile if schema changed (e.g. message.attachments added) while process is hot.
if (mongoose.models.SupportTicket) {
  mongoose.deleteModel("SupportTicket");
}

export const SupportTicket = mongoose.model("SupportTicket", supportTicketSchema);
