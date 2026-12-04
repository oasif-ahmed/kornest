import mongoose from "mongoose";

const documentFavoriteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
    },
    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
    },
  },
  { timestamps: true }
);

documentFavoriteSchema.index(
  { userId: 1, documentId: 1 },
  { unique: true }
);
documentFavoriteSchema.index({ userId: 1, organizationId: 1 });

documentFavoriteSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

if (mongoose.models.DocumentFavorite) {
  delete mongoose.models.DocumentFavorite;
}
export const DocumentFavorite = mongoose.model(
  "DocumentFavorite",
  documentFavoriteSchema
);
