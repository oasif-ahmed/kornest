import "dotenv/config";
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/dev-connect";

async function check() {
  await mongoose.connect(MONGODB_URI);
  
  // Define a temporary schema to read the data without validation
  const tempSchema = new mongoose.Schema({}, { strict: false });
  const TempMessage = mongoose.model("TempMessage", tempSchema, "messages"); // "messages" is the collection name
  
  const lastMsg = await TempMessage.findOne().sort({ createdAt: -1 }).lean();
  console.log("Last Message from DB:", JSON.stringify(lastMsg, null, 2));
  
  await mongoose.disconnect();
}

check().catch(console.error);
 bitumen
