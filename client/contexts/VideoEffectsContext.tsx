import { createContext, useContext, ReactNode } from "react";
import { useVideoEffects, VideoEffectsSettings, FilterType, BackgroundType } from "@/hooks/useVideoEffects";

interface VideoEffectsContextType {
  settings: VideoEffectsSettings;
  updateSetting: <K extends keyof VideoEffectsSettings>(key: K, value: VideoEffectsSettings[K]) => void;
  processedVideoRef: React.RefObject<HTMLCanvasElement>;
  applyEffects: (videoElement: HTMLVideoElement) => void;
  stopEffects: () => void;
  isProcessing: boolean;
  getCSSFilter: () => string;
  hasActiveEffects: () => boolean;
  getFilterPresets: () => { id: FilterType; name: string; css: string }[];
  getBackgroundPresets: () => { id: BackgroundType; name: string; preview: string }[];
  segmentationReady: boolean;
  hasReceivedResult: boolean;
  startSegmentation: (videoElement: HTMLVideoElement, outputCanvas: HTMLCanvasElement, consumerId?: string) => void;
  stopSegmentation: (consumerId?: string) => void;
}

const VideoEffectsContext = createContext<VideoEffectsContextType | null>(null);

export function VideoEffectsProvider({ children }: { children: ReactNode }) {
  const effects = useVideoEffects();
  
  return (
    <VideoEffectsContext.Provider value={effects}>
      {children}
    </VideoEffectsContext.Provider>
  );
}

export function useVideoEffectsContext() {
  const context = useContext(VideoEffectsContext);
  if (!context) {
    throw new Error("useVideoEffectsContext must be used within a VideoEffectsProvider");
  }
  return context;
}

// Re-export types for convenience
export type { VideoEffectsSettings, FilterType, BackgroundType };
