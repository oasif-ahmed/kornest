import mongoose from "mongoose";

const chatReadStateSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    /** DM key `userId1-userId2` (sorted) or `channel:<channelId>` */
    conversationKey: { type: String, required: true },
    lastReadAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

chatReadStateSchema.index({ userId: 1, conversationKey: 1 }, { unique: true });

chatReadStateSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    (ret as any).id = (ret as any)._id?.toString();
    delete (ret as any)._id;
    delete (ret as any).__v;
    return ret;
  },
});

if (mongoose.models.ChatReadState) {
  delete (mongoose as any).models.ChatReadState;
}

export const ChatReadState = mongoose.model("ChatReadState", chatReadStateSchema);
