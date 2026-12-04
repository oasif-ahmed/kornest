import "dotenv/config";
import mongoose from "mongoose";

import { seedDatabase } from "./seed";

// Support both MONGODB_URI and DATABASE_URL (e.g. from .env)
const MONGODB_URI =
  process.env.MONGODB_URI ||
  process.env.DATABASE_URL ||
  "mongodb://127.0.0.1:27017/dev-connect";

let connectPromise: Promise<void> | null = null;
let hasSeeded = false;

export async function connectDB(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    try {
      await mongoose.connect(MONGODB_URI);
      console.log("✅ MongoDB connected to", mongoose.connection.host);

      // Seed only once per process — Vite restarts re-run configureServer without killing Node
      if (!hasSeeded) {
        hasSeeded = true;
        await seedDatabase();
      }
    } catch (error) {
      connectPromise = null;
      console.error("❌ MongoDB connection error:", error);
      throw error;
    }
  })();

  return connectPromise;
}

mongoose.connection.on("disconnected", () => {
  console.log("MongoDB disconnected");
});

mongoose.connection.on("error", (err) => {
  console.error("MongoDB error:", err);
});
