import mongoose from "mongoose";

const SUPPORT_CATEGORY_IDS = [
  "account",
  "billing",
  "api",
  "security",
  "workspace",
  "other",
] as const;

const supportArticleSchema = new mongoose.Schema(
  {
    categoryId: { type: String, enum: SUPPORT_CATEGORY_IDS, required: true },
    title: { type: String, required: true, maxlength: 200, trim: true },
    summary: { type: String, required: true, maxlength: 2000, trim: true },
    href: { type: String, maxlength: 2048, trim: true },
    isPublished: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

supportArticleSchema.index({ isPublished: 1, sortOrder: 1, createdAt: -1 });
supportArticleSchema.index({ categoryId: 1, isPublished: 1 });

supportArticleSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const SupportArticle =
  mongoose.models.SupportArticle ||
  mongoose.model("SupportArticle", supportArticleSchema);
