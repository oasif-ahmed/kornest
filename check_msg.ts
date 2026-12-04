import "dotenv/config";
import mongoose from "mongoose";
import { Message } from "./server/models/Message.js"; // Try .js if it's compiled or .ts

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/dev-connect";

async function check() {
  await mongoose.connect(MONGODB_URI);
  const lastMsg = await mongoose.model("Message").findOne().sort({ createdAt: -1 });
  console.log("Last Message:", JSON.stringify(lastMsg, null, 2));
  await mongoose.disconnect();
}

check();
