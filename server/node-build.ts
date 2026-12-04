import "dotenv/config";
import path from "path";
import { connectDB } from "./db/connection";
import { createServer as createExpressApp } from "./index";
import * as express from "express";
import { createServer as createHttpServer, Server as HttpServer } from "http";
import { setupSignaling, type SignalingHandle } from "./signaling";
import { mediasoupService } from "./services/mediasoup";
import { validateProductionEnv } from "./lib/validateProductionEnv";
import { SchedulerService } from "./services/SchedulerService";
import { TrialService } from "./services/TrialService";
import { VideoBillingService } from "./services/VideoBillingService";
import { AgileReminderService } from "./services/AgileReminderService";
import { LeaveReminderService } from "./services/LeaveReminderService";
import { LeaveAccrualService } from "./services/LeaveAccrualService";
import { NoticeSchedulerService } from "./services/NoticeSchedulerService";
import { meetLogger } from "./lib/meetLogger";
import { signalingState } from "./lib/signalingState";
import { isConsoleHost } from "./lib/consoleHost";

const SHUTDOWN_TIMEOUT_MS = 30_000;

let httpServer: HttpServer | null = null;
let signalingHandle: SignalingHandle | null = null;
let shuttingDown = false;

async function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  signalingState.setShuttingDown(true);

  meetLogger.info("server.shutdown.start", { signal });

  const forceExitTimer = setTimeout(() => {
    meetLogger.warn("server.shutdown.timeout", { timeoutMs: SHUTDOWN_TIMEOUT_MS });
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  try {
    if (signalingHandle) {
      await signalingHandle.shutdown();
    } else {
      await signalingState.shutdown();
    }

    await mediasoupService.shutdown();

    if (httpServer) {
      await new Promise<void>((resolve, reject) => {
        httpServer!.close((err) => (err ? reject(err) : resolve()));
      });
    }

    meetLogger.info("server.shutdown.complete", { signal });
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (err) {
    meetLogger.error("server.shutdown.failed", {
      signal,
      message: err instanceof Error ? err.message : String(err),
    });
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
}

async function main() {
  validateProductionEnv();
  await connectDB();
  await mediasoupService.init();
  SchedulerService.init();
  TrialService.init();
  VideoBillingService.init();
  AgileReminderService.init();
  LeaveReminderService.init();
  LeaveAccrualService.init();
  NoticeSchedulerService.init();
  const app = createExpressApp();
  httpServer = createHttpServer(app);
  signalingHandle = setupSignaling(httpServer);

  const port = process.env.PORT || 8000;

  const __dirname = import.meta.dirname;
  const spaPath = path.join(__dirname, "../spa");
  const consolePath = path.join(__dirname, "../platform-admin");

  app.use((req, res, next) => {
    const staticRoot = isConsoleHost(req.hostname) ? consolePath : spaPath;
    express.static(staticRoot)(req, res, next);
  });

  const sendSpaIndex = (req: express.Request, res: express.Response) => {
    const indexPath = path.join(
      isConsoleHost(req.hostname) ? consolePath : spaPath,
      "index.html"
    );
    res.sendFile(indexPath);
  };
  app.get("/", sendSpaIndex);
  app.get("/{*path}", (req, res) => {
    if (
      req.path.startsWith("/api/") ||
      req.path.startsWith("/health") ||
      req.path === "/metrics"
    ) {
      return res.status(404).json({ error: "API endpoint not found" });
    }
    sendSpaIndex(req, res);
  });

  httpServer.listen(port, () => {
    console.log(`🚀 Kornest server running on port ${port}`);
    console.log(`📱 Customer app: http://localhost:${port}`);
    console.log(`🎛️  Kornest Console hosts: CONSOLE_HOSTS (default console.kornest.com)`);
    console.log(`🔧 API: http://localhost:${port}/api`);
    console.log(`📡 Signaling: ws://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

process.on("SIGTERM", () => {
  void gracefulShutdown("SIGTERM");
});

process.on("SIGINT", () => {
  void gracefulShutdown("SIGINT");
});
