import mongoose from "mongoose";

const attachmentSchema = new mongoose.Schema({
  type: { type: String, enum: ["image", "video", "audio", "file"], required: true },
  url: { type: String, required: true },
  name: { type: String },
}, { _id: false });

const messageSchema = new mongoose.Schema(
  {
    content: { type: String, default: "" },
    type: { type: String, enum: ["channel", "dm"], required: true },
    channelId: { type: mongoose.Schema.Types.ObjectId, ref: "Channel" },
    conversationKey: { type: String }, // for DMs: "userId1-userId2" sorted
    senderId: { type: String, required: true },
    userName: { type: String, required: true },
    userAvatar: { type: String, default: "" },
    attachments: [attachmentSchema],
    reactions: { type: Map, of: [String], default: {} }, // emoji -> [userId]
    edited: { type: Boolean, default: false },
  },
  { timestamps: true }
);

messageSchema.index({ channelId: 1, createdAt: 1 });
messageSchema.index({ conversationKey: 1, createdAt: 1 });

messageSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret: any) => {
    ret.id = ret._id.toString();
    ret.userId = ret.senderId;
    ret.timestamp = ret.createdAt;
    
    // Extremely robust reactions conversion
    // Pull from _doc if ret.reactions is missing or not a Map
    const reactionsSource = ret.reactions || (_doc as any).reactions;
    
    if (reactionsSource) {
      if (typeof reactionsSource.get === 'function' && typeof reactionsSource.forEach === 'function') {
        // It's a Map-like object (Mongoose Map)
        const reactionsObj: Record<string, string[]> = {};
        reactionsSource.forEach((v: any, k: string) => { 
          reactionsObj[k] = Array.isArray(v) ? v : []; 
        });
        ret.reactions = reactionsObj;
      } else if (typeof reactionsSource === 'object' && !Array.isArray(reactionsSource)) {
        // It's already an object, just ensure it's not null
        ret.reactions = { ...reactionsSource };
      } else {
        ret.reactions = {};
      }
    } else {
      ret.reactions = {};
    }

    delete ret._id;
    delete ret.__v;
    delete ret.senderId;
    return ret;
  },
});

if (mongoose.models.Message) {
  delete (mongoose as any).models.Message;
}
export const Message = mongoose.model("Message", messageSchema);
