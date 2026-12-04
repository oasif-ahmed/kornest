import mongoose from "mongoose";

const blockSchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { 
    type: String, 
    enum: ["paragraph", "heading1", "heading2", "heading3", "checklist", "callout", "divider", "quote", "code", "bulletList", "numberedList"],
    default: "paragraph"
  },
  content: { type: String, default: "" },
  checked: { type: Boolean, default: false },
  level: { type: Number },
}, { _id: false });

const linkedItemSchema = new mongoose.Schema({
  itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
  itemType: { type: String, enum: ["task", "sprint", "doc", "project"], required: true },
  title: { type: String },
}, { _id: false });

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, default: "Untitled" },
    icon: { type: String, default: "📄" },
    coverImage: { type: String },
    // TipTap stores content as JSON
    content: { type: mongoose.Schema.Types.Mixed, default: null },
    // Denormalized plain text for full-text search (DOCS-P0-002)
    contentText: { type: String, default: "" },
    // Legacy block-based content (for simple mode)
    blocks: [blockSchema],
    status: { 
      type: String, 
      enum: ["draft", "in-progress", "published", "archived"], 
      default: "draft" 
    },
    // Sidebar section: All / Planning / Specs (Archived uses status)
    category: {
      type: String,
      enum: ["general", "planning", "specs"],
      default: "general",
    },
    isCollection: { type: Boolean, default: false },
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: "Document", default: null },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    linkedItems: [linkedItemSchema],
    position: { type: Number, default: 0 },
    isPrivate: { type: Boolean, default: false },
    template: { type: String },
    tags: [{ type: String }],
    // Soft delete (DOCS-P1-008). Null/absent = active.
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

documentSchema.index({ organizationId: 1 });
documentSchema.index({ parentId: 1 });
documentSchema.index({ organizationId: 1, parentId: 1 });
documentSchema.index({ organizationId: 1, category: 1, status: 1 });
documentSchema.index({ organizationId: 1, deletedAt: 1 });
documentSchema.index(
  { title: "text", tags: "text", contentText: "text" },
  {
    name: "docs_full_text",
    weights: { title: 10, tags: 5, contentText: 1 },
  }
);

documentSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

if (mongoose.models.Document) {
  delete mongoose.models.Document;
}
export const Document = mongoose.model("Document", documentSchema);
