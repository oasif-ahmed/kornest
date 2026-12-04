import { motion, AnimatePresence } from "framer-motion";
import { WifiOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type MeetConnectionStatus = "connected" | "reconnecting" | "failed";

interface ConnectionBannerProps {
  status: MeetConnectionStatus;
  message?: string;
  className?: string;
}

export function ConnectionBanner({ status, message, className }: ConnectionBannerProps) {
  if (status === "connected") return null;

  const copy =
    message ??
    (status === "reconnecting"
      ? "Reconnecting to the meeting…"
      : "Connection lost — check your network or rejoin the meeting");

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        className={cn(
          "absolute top-3 left-1/2 z-50 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium shadow-lg sm:px-4 sm:py-2 sm:text-sm",
          status === "reconnecting"
            ? "bg-amber-500/95 text-white"
            : "bg-red-600/95 text-white",
          className
        )}
      >
        {status === "reconnecting" ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <WifiOff className="h-4 w-4" />
        )}
        <span className="truncate">{copy}</span>
        {status === "connected" && <Wifi className="h-4 w-4 opacity-0" aria-hidden />}
      </motion.div>
    </AnimatePresence>
  );
}
