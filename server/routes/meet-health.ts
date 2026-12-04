import { RequestHandler } from "express";
import { mediasoupService } from "../services/mediasoup";

export const handleMeetHealth: RequestHandler = (_req, res) => {
  try {
    const stats = mediasoupService.getStats();
    const status = stats.workers > 0 ? "ok" : "degraded";
    res.json({ status, ...stats });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "meet.health.error",
        time: new Date().toISOString(),
        message: error instanceof Error ? error.message : String(error),
      })
    );
    res.status(500).json({ status: "error", message: "Failed to read Meet health" });
  }
};
