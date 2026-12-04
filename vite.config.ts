import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { getAppBaseUrl } from "./shared/appUrl";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8000,
    allowedHosts: [
      "localhost",
      ".ngrok-free.dev",
      ".ngrok.io",
      ".ngrok.app",
    ],
    fs: {
      allow: [".", "./client", "./shared"],
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "server/**"],
    },
  },
  build: {
    outDir: "dist/spa",
  },
  plugins: [react(), expressPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./client"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
}));

let signalingIo: { close: () => void } | null = null;

function expressPlugin(): Plugin {
  return {
    // Forced restart to pick up schema and default channel changes
    name: "express-plugin",
    apply: "serve",
    async configureServer(server) {
      const { connectDB } = await import("./server/db/connection");
      const { mediasoupService } = await import("./server/services/mediasoup");

      await connectDB();

      if (process.env.SKIP_MEDIASOUP === "true") {
        console.warn("⚠️  SKIP_MEDIASOUP=true — custom video meetings disabled for this session");
      } else {
        try {
          await mediasoupService.init();
        } catch (err) {
          console.error("⚠️  mediasoup failed to start (custom meetings unavailable):", err);
          console.error(
            "   Fix: pnpm postinstall   (or: cd node_modules/mediasoup && node npm-scripts.mjs postinstall)"
          );
          console.error("   Then restart: pnpm dev");
          console.error("   Or set SKIP_MEDIASOUP=true to start without video SFU");
        }
      }

      const { TrialService } = await import("./server/services/TrialService");
      const { VideoBillingService } = await import("./server/services/VideoBillingService");
      const { AgileReminderService } = await import("./server/services/AgileReminderService");
      const { LeaveReminderService } = await import("./server/services/LeaveReminderService");
      const { LeaveAccrualService } = await import("./server/services/LeaveAccrualService");
      const { NoticeSchedulerService } = await import("./server/services/NoticeSchedulerService");
      TrialService.init();
      VideoBillingService.init();
      AgileReminderService.init();
      LeaveReminderService.init();
      LeaveAccrualService.init();
      NoticeSchedulerService.init();

      const { createServer } = await import("./server");
      const app = createServer();
      server.middlewares.use(app);
      console.log(`✅ App URL (this session): ${getAppBaseUrl()}`);
      console.log(
        "✅ API billing: GET /api/billing/plan · POST /api/billing/checkout · POST /api/billing/checkout/confirm · POST /api/billing/portal · POST /api/billing/webhook"
      );
      console.log(
        "   Restart pnpm dev after changing server/ files (API routes are not hot-reloaded)"
      );

      // Initialize signaling server for real-time meetings/chat (once per httpServer)
      if (server.httpServer && !signalingIo) {
        const { setupSignaling } = await import("./server/signaling");
        signalingIo = setupSignaling(server.httpServer as any);
      }

      return () => {
        if (signalingIo) {
          signalingIo.close();
          signalingIo = null;
        }
      };
    },
  };
}
