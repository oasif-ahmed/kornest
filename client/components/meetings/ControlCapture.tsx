import { useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { MousePointer2, Keyboard, Move } from "lucide-react";

interface ControlCaptureProps {
  isControlling: boolean;
  onCursorMove: (x: number, y: number, clicking?: boolean) => void;
  onClick: (x: number, y: number, button?: number) => void;
  onScroll: (deltaX: number, deltaY: number) => void;
  onKeyboard: (key: string, type: "keydown" | "keyup") => void;
  onRelease: () => void;
  containerRef: React.RefObject<HTMLElement>;
}

export function ControlCapture({
  isControlling,
  onCursorMove,
  onClick,
  onScroll,
  onKeyboard,
  onRelease,
  containerRef,
}: ControlCaptureProps) {
  const isMouseDown = useRef(false);

  // Convert absolute position to normalized (0-1) relative to video content
  const getNormalizedPosition = useCallback((clientX: number, clientY: number) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    
    const containerRect = containerRef.current.getBoundingClientRect();
    const video = containerRef.current.querySelector("video");
    
    if (!video || !video.videoWidth || !video.videoHeight) {
      return {
        x: Math.max(0, Math.min(1, (clientX - containerRect.left) / containerRect.width)),
        y: Math.max(0, Math.min(1, (clientY - containerRect.top) / containerRect.height)),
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

    const relX = clientX - containerRect.left - leftOffset;
    const relY = clientY - containerRect.top - topOffset;

    return {
      x: Math.max(0, Math.min(1, relX / displayWidth)),
      y: Math.max(0, Math.min(1, relY / displayHeight)),
    };
  }, [containerRef]);

  // Mouse move handler
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isControlling || !containerRef.current) return;
    
    const { x, y } = getNormalizedPosition(e.clientX, e.clientY);
    onCursorMove(x, y, isMouseDown.current);
  }, [isControlling, containerRef, getNormalizedPosition, onCursorMove]);

  // Mouse down handler
  const handleMouseDown = useCallback((e: MouseEvent) => {
    if (!isControlling || !containerRef.current) return;
    
    isMouseDown.current = true;
    const { x, y } = getNormalizedPosition(e.clientX, e.clientY);
    onCursorMove(x, y, true);
  }, [isControlling, containerRef, getNormalizedPosition, onCursorMove]);

  // Mouse up handler
  const handleMouseUp = useCallback((e: MouseEvent) => {
    if (!isControlling || !containerRef.current) return;
    
    const wasMouseDown = isMouseDown.current;
    isMouseDown.current = false;
    
    const { x, y } = getNormalizedPosition(e.clientX, e.clientY);
    onCursorMove(x, y, false);
    
    if (wasMouseDown) {
      onClick(x, y, e.button);
    }
  }, [isControlling, containerRef, getNormalizedPosition, onCursorMove, onClick]);

  // Wheel handler
  const handleWheel = useCallback((e: WheelEvent) => {
    if (!isControlling) return;
    e.preventDefault();
    onScroll(e.deltaX, e.deltaY);
  }, [isControlling, onScroll]);

  // Keyboard handlers
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isControlling) return;
    
    // Escape to release control
    if (e.key === "Escape") {
      onRelease();
      return;
    }
    
    // Prevent default for most keys while controlling
    if (document.activeElement === document.body) {
      e.preventDefault();
      onKeyboard(e.key, "keydown");
    }
  }, [isControlling, onKeyboard, onRelease]);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    if (!isControlling) return;
    
    if (document.activeElement === document.body) {
      onKeyboard(e.key, "keyup");
    }
  }, [isControlling, onKeyboard]);

  // Attach/detach event listeners
  useEffect(() => {
    if (!isControlling) return;

    const container = containerRef.current;
    if (!container) return;

    // Add listeners to container for mouse events
    container.addEventListener("mousemove", handleMouseMove);
    container.addEventListener("mousedown", handleMouseDown);
    container.addEventListener("mouseup", handleMouseUp);
    container.addEventListener("wheel", handleWheel, { passive: false });
    
    // Keep keyboard listeners on window
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      container.removeEventListener("mousemove", handleMouseMove);
      container.removeEventListener("mousedown", handleMouseDown);
      container.removeEventListener("mouseup", handleMouseUp);
      container.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [
    isControlling,
    containerRef,
    handleMouseMove,
    handleMouseDown,
    handleMouseUp,
    handleWheel,
    handleKeyDown,
    handleKeyUp,
  ]);

  if (!isControlling) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50"
    >
      <div className="bg-purple-600/95 backdrop-blur-xl text-white px-6 py-3 rounded-lg shadow-2xl flex items-center gap-4">
        <div className="flex items-center gap-2">
          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-3 h-3 rounded-lg bg-white"
          />
          <span className="font-medium">Remote Control Active</span>
        </div>
        
        <div className="w-px h-6 bg-white/30" />
        
        <div className="flex items-center gap-3 text-sm text-white/80">
          <div className="flex items-center gap-1">
            <Move size={14} />
            <span>Move</span>
          </div>
          <div className="flex items-center gap-1">
            <MousePointer2 size={14} />
            <span>Click</span>
          </div>
          <div className="flex items-center gap-1">
            <Keyboard size={14} />
            <span>Type</span>
          </div>
        </div>
        
        <div className="w-px h-6 bg-white/30" />
        
        <button
          onClick={onRelease}
          className="text-sm bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full transition-colors"
        >
          Press ESC or click to release
        </button>
      </div>
    </motion.div>
  );
}
