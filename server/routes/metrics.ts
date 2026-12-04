import { RequestHandler } from "express";
import { mediasoupService } from "../services/mediasoup";
import { signalingState } from "../lib/signalingState";
import { metricsRegister, refreshMeetGauges } from "../lib/meetMetrics";

function isMetricsAuthorized(req: { headers: { authorization?: string } }): boolean {
  const token = process.env.METRICS_BEARER_TOKEN?.trim();
  if (!token) {
    return process.env.NODE_ENV !== "production";
  }
  const auth = req.headers.authorization;
  return auth === `Bearer ${token}`;
}

export const handleMetrics: RequestHandler = async (req, res) => {
  if (!isMetricsAuthorized(req)) {
    res.status(process.env.METRICS_BEARER_TOKEN ? 401 : 503).json({
      error: process.env.METRICS_BEARER_TOKEN
        ? "Unauthorized"
        : "METRICS_BEARER_TOKEN is required in production",
    });
    return;
  }

  try {
    const sfStats = mediasoupService.getStats();
    const sessionStats = signalingState.getSessionStats();
    refreshMeetGauges(sfStats, sessionStats);

    res.set("Content-Type", metricsRegister.contentType);
    res.end(await metricsRegister.metrics());
  } catch (error) {
    res.status(500).json({
      error: "Failed to collect metrics",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
