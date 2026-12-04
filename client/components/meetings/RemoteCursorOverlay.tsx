import { motion, AnimatePresence } from "framer-motion";
import { MousePointer2 } from "lucide-react";

interface CursorPosition {
  x: number;
  y: number;
  clicking: boolean;
}

interface Annotation {
  x: number;
  y: number;
  id: string;
}

interface RemoteCursorOverlayProps {
  isActive: boolean;
  cursor: CursorPosition | null;
  annotations: Annotation[];
  controllerName?: string | null;
  containerRef: React.RefObject<HTMLElement>;
}

export function RemoteCursorOverlay({
  isActive,
  cursor,
  annotations,
  controllerName,
  containerRef,
}: RemoteCursorOverlayProps) {
  if (!isActive) return null;

  const getNormalizedStyle = (normalizedX: number, normalizedY: number) => {
    if (!containerRef.current) return { left: "0%", top: "0%" };
    
    const containerRect = containerRef.current.getBoundingClientRect();
    const video = containerRef.current.querySelector("video");
    
    if (!video || !video.videoWidth || !video.videoHeight) {
      return {
        left: `${normalizedX * 100}%`,
        top: `${normalizedY * 100}%`,
      };
    }

    // Calculate actual video display rect within container (object-contain logic)
    const videoRatio = video.videoWidth / video.videoHeight;
    const containerRatio = containerRect.width / containerRect.height;
    
    let displayWidth, displayHeight, leftOffset, topOffset;
    
    if (containerRatio > videoRatio) {
      // Container is wider than video (pillarbox)
      displayHeight = containerRect.height;
      displayWidth = displayHeight * videoRatio;
      leftOffset = (containerRect.width - displayWidth) / 2;
      topOffset = 0;
    } else {
      // Container is taller than video (letterbox)
      displayWidth = containerRect.width;
      displayHeight = displayWidth / videoRatio;
      leftOffset = 0;
      topOffset = (containerRect.height - displayHeight) / 2;
    }

    // Convert normalized (0-1) to absolute pixels relative to container
    const absX = (normalizedX * displayWidth) + leftOffset;
    const absY = (normalizedY * displayHeight) + topOffset;

    // Convert back to percentage for container-based styling
    return {
      left: `${(absX / containerRect.width) * 100}%`,
      top: `${(absY / containerRect.height) * 100}%`,
    };
  };

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-50">
      {/* Remote Cursor */}
      <AnimatePresence>
        {cursor && (
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ 
              opacity: 1, 
              scale: 1,
              ...getNormalizedStyle(cursor.x, cursor.y)
            }}
            exit={{ opacity: 0, scale: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="absolute -translate-x-1 -translate-y-1"
            style={getNormalizedStyle(cursor.x, cursor.y)}
          >
            {/* Cursor Icon */}
            <div className={`relative ${cursor.clicking ? "scale-90" : "scale-100"} transition-transform`}>
              <MousePointer2 
                size={24} 
                className="text-purple-500 drop-shadow-lg"
                style={{ filter: "drop-shadow(0 0 4px rgba(168, 85, 247, 0.5))" }}
              />
              
              {/* Click ripple effect */}
              {cursor.clicking && (
                <motion.div
                  initial={{ scale: 0.5, opacity: 1 }}
                  animate={{ scale: 2, opacity: 0 }}
                  transition={{ duration: 0.4 }}
                  className="absolute top-0 left-0 w-6 h-6 rounded-lg bg-purple-500/50"
                />
              )}
            </div>
            
            {/* Controller name label */}
            {controllerName && (
              <div className="absolute top-6 left-2 bg-purple-600 text-white text-sm px-2 py-1 rounded-lg whitespace-nowrap shadow-lg">
                {controllerName}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Click Annotations */}
      <AnimatePresence>
        {annotations.map((annotation) => (
          <motion.div
            key={annotation.id}
            initial={{ scale: 0, opacity: 1 }}
            animate={{ scale: 2.5, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            className="absolute pointer-events-none"
            style={getNormalizedStyle(annotation.x, annotation.y)}
          >
            <div className="w-8 h-8 -translate-x-4 -translate-y-4 rounded-lg border-4 border-purple-500 bg-purple-500/30" />
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Control active indicator */}
      {isActive && (
        <div className="absolute top-3 left-3 flex items-center gap-2 bg-purple-600/90 backdrop-blur-sm text-white text-sm px-3 py-1.5 rounded-full shadow-lg">
          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-2 h-2 rounded-lg bg-white"
          />
          <span>
            {controllerName ? `${controllerName} is controlling` : "Remote control active"}
          </span>
        </div>
      )}
    </div>
  );
}
