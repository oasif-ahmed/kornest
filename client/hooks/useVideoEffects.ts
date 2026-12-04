import { useState, useRef, useCallback, useEffect } from "react";
// @ts-ignore
import { SelfieSegmentation } from "@mediapipe/selfie_segmentation";

export type FilterType = 
  | 'none' 
  | 'blur-light' 
  | 'blur-strong' 
  | 'grayscale' 
  | 'sepia' 
  | 'vintage' 
  | 'warm' 
  | 'cool' 
  | 'saturate' 
  | 'contrast'
  | 'brightness'
  | 'neon'
  | 'sunset'
  | 'night-vision';

export type BackgroundType = 
  | 'none' 
  | 'blur' 
  | 'office' 
  | 'beach' 
  | 'mountain' 
  | 'space' 
  | 'abstract' 
  | 'gradient'
  | 'custom';

export interface VideoEffectsSettings {
  filter: FilterType;
  background: BackgroundType;
  customBackgroundUrl?: string;
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  blur: number;
  blurStrength: number; // Background blur strength (0-20)
  edgeSmoothing: number; // Edge smoothing level (1-10)
  temporalSmoothing: number; // Frames to average (1-10)
  faceTracking: boolean;
  beautify: boolean;
  lowLight: boolean;
  performanceMode: boolean;
}

export interface UseVideoEffectsReturn {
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
  startSegmentation: (videoElement: HTMLVideoElement, outputCanvas: HTMLCanvasElement) => void;
  stopSegmentation: () => void;
}

const defaultSettings: VideoEffectsSettings = {
  filter: 'none',
  background: 'none',
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  blur: 0,
  blurStrength: 12,
  edgeSmoothing: 5, // Default edge smoothing
  temporalSmoothing: 5, // Default temporal smoothing frames
  faceTracking: false,
  beautify: false,
  lowLight: false,
  performanceMode: true, // Default to true for better performance
};

// Filter presets with CSS
const filterPresets: { id: FilterType; name: string; css: string }[] = [
  { id: 'none', name: 'None', css: 'none' },
  { id: 'blur-light', name: 'Soft Focus', css: 'blur(1px)' },
  { id: 'blur-strong', name: 'Dream', css: 'blur(3px) brightness(1.1)' },
  { id: 'grayscale', name: 'Black & White', css: 'grayscale(100%)' },
  { id: 'sepia', name: 'Sepia', css: 'sepia(80%)' },
  { id: 'vintage', name: 'Vintage', css: 'sepia(30%) contrast(110%) brightness(90%)' },
  { id: 'warm', name: 'Warm', css: 'sepia(20%) saturate(140%) brightness(105%)' },
  { id: 'cool', name: 'Cool', css: 'saturate(80%) hue-rotate(20deg) brightness(105%)' },
  { id: 'saturate', name: 'Vivid', css: 'saturate(180%)' },
  { id: 'contrast', name: 'High Contrast', css: 'contrast(140%) saturate(110%)' },
  { id: 'brightness', name: 'Bright', css: 'brightness(130%)' },
  { id: 'neon', name: 'Neon', css: 'saturate(300%) contrast(150%) brightness(110%)' },
  { id: 'sunset', name: 'Sunset', css: 'sepia(25%) saturate(150%) hue-rotate(-10deg) brightness(105%)' },
  { id: 'night-vision', name: 'Night Vision', css: 'hue-rotate(90deg) saturate(200%) brightness(130%)' },
];

// Background presets with actual thumbnail images for preview
const backgroundPresets: { id: BackgroundType; name: string; preview: string; image?: string }[] = [
  { id: 'none', name: 'None', preview: 'linear-gradient(135deg, #1e293b, #334155)' },
  { id: 'blur', name: 'Blur', preview: 'linear-gradient(135deg, #667eea44, #764ba244)' },
  // High-resolution images (1920x1080) for professional quality backgrounds
  { id: 'office', name: 'Office', preview: 'linear-gradient(135deg, #2d3748, #4a5568)', image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1920&h=1080&fit=crop&q=90' },
  { id: 'beach', name: 'Beach', preview: 'linear-gradient(135deg, #48c6ef, #6f86d6)', image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&h=1080&fit=crop&q=90' },
  { id: 'mountain', name: 'Mountain', preview: 'linear-gradient(135deg, #667eea, #764ba2)', image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1920&h=1080&fit=crop&q=90' },
  { id: 'space', name: 'Space', preview: 'linear-gradient(135deg, #0f0c29, #302b63)', image: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1920&h=1080&fit=crop&q=90' },
  { id: 'abstract', name: 'Abstract', preview: 'linear-gradient(135deg, #f093fb, #f5576c)', image: 'https://images.unsplash.com/photo-1550859492-d5da9d8e45f3?w=1920&h=1080&fit=crop&q=90' },
  { id: 'gradient', name: 'Gradient', preview: 'linear-gradient(135deg, #06b6d4, #3b82f6)' },
  { id: 'custom', name: 'Custom', preview: 'linear-gradient(45deg, #374151 25%, #1f2937 25%, #1f2937 75%, #374151 75%)' },
];

export function useVideoEffects(): UseVideoEffectsReturn {
  const [settings, setSettings] = useState<VideoEffectsSettings>(() => {
    // Load from localStorage
    const saved = localStorage.getItem('videoEffectsSettings');
    if (saved) {
      try {
        return { ...defaultSettings, ...JSON.parse(saved) };
      } catch {
        return defaultSettings;
      }
    }
    return defaultSettings;
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [segmentationReady, setSegmentationReady] = useState(false);
  const [hasReceivedResult, setHasReceivedResult] = useState(false);
  const processedVideoRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const backgroundImageRef = useRef<HTMLImageElement | null>(null);
  
  // Segmentation refs
  const selfieSegmentationRef = useRef<SelfieSegmentation | null>(null);
  const segmentationCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const segmentationCtxRef = useRef<CanvasRenderingContext2D | null>(null);
  const smoothedMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const filterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElementRef = useRef<HTMLVideoElement | null>(null);
  const segmentationRunningRef = useRef(false);
  const settingsRef = useRef(settings);
  const consumerRefs = useRef<Set<string>>(new Set()); 
  const consumerCanvasesRef = useRef<Map<string, { canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }>>(new Map());
  const consumerVideosRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  
  // Keep settings ref updated
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Load background image
  useEffect(() => {
    const preset = backgroundPresets.find(p => p.id === settings.background);
    if (preset?.image || settings.customBackgroundUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = preset?.image || settings.customBackgroundUrl || '';
      img.onload = () => {
        backgroundImageRef.current = img;
      };
    } else {
      backgroundImageRef.current = null;
    }
  }, [settings.background, settings.customBackgroundUrl]);

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem('videoEffectsSettings', JSON.stringify(settings));
  }, [settings]);

  const updateSetting = useCallback(<K extends keyof VideoEffectsSettings>(
    key: K,
    value: VideoEffectsSettings[K]
  ) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  }, []);

  // Temporal mask smoothing buffers
  const maskHistoryRef = useRef<ImageData[]>([]);
  const MASK_HISTORY_SIZE = 8; // Number of frames to average for temporal smoothing

  // Initialize MediaPipe Selfie Segmentation with enhanced settings
  const initializeSegmentation = useCallback(async () => {
    if (selfieSegmentationRef.current || segmentationReady) {
      return;
    }
    try {
      console.log('Initializing MediaPipe Selfie Segmentation...');
      const selfieSegmentation = new SelfieSegmentation({
        locateFile: (file: string) => {
          console.log('Loading MediaPipe file:', file);
          return `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`;
        }
      });
      
      selfieSegmentation.setOptions({
        modelSelection: settingsRef.current.performanceMode ? 0 : 1, // 0 = general, 1 = landscape (faster)
        selfieMode: false, // Mirroring handled by CSS to keep background consistent
      });
      
      // Create smoothed mask canvas for temporal blending
      if (!smoothedMaskCanvasRef.current) {
        smoothedMaskCanvasRef.current = document.createElement('canvas');
      }
      
      let resultCount = 0;
      selfieSegmentation.onResults((results: any) => {
        if (!hasReceivedResult) setHasReceivedResult(true);
        resultCount++;
        if (resultCount === 1) {
          console.log('First segmentation result received!', {
            imageWidth: results.image?.width,
            imageHeight: results.image?.height,
            hasMask: !!results.segmentationMask
          });
        }
        
        if (!segmentationCtxRef.current || !segmentationCanvasRef.current || !videoElementRef.current || !results.image) {
          if (!results.image) console.warn('Missing image results from segmentation');
          else console.warn('Missing internal refs in onResults');
          return;
        }
        
        const mainCanvas = segmentationCanvasRef.current;
        const mainCtx = segmentationCtxRef.current;
        const currentSettings = settingsRef.current;
        const width = results.image.width;
        const height = results.image.height;
        
        mainCanvas.width = width;
        mainCanvas.height = height;
        
        // === STEP 1: Process and smooth the segmentation mask ===
        const maskCanvas = smoothedMaskCanvasRef.current!;
        maskCanvas.width = width;
        maskCanvas.height = height;
        const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true })!;
        
        // Draw raw mask
        maskCtx.drawImage(results.segmentationMask, 0, 0, width, height);
        const currentMaskData = maskCtx.getImageData(0, 0, width, height);
        
        // === STEP 3: Apply threshold and edge refinement ===
        let maskDataToUse: Uint8ClampedArray;

        if (currentSettings.performanceMode) {
          // In performance mode, skip heavy temporal averaging and erosion
          maskDataToUse = currentMaskData.data;
        } else {
          // === STEP 2: Temporal smoothing - blend with previous frames ===
          maskHistoryRef.current.push(currentMaskData);
          if (maskHistoryRef.current.length > MASK_HISTORY_SIZE) {
            maskHistoryRef.current.shift();
          }
          
          // Create averaged mask from history
          const smoothedData = new Uint8ClampedArray(currentMaskData.data.length);
          const historyLength = maskHistoryRef.current.length;
          
          for (let i = 0; i < currentMaskData.data.length; i += 4) {
            let sumA = 0;
            let totalWeight = 0;
            for (let j = 0; j < historyLength; j++) {
              const weight = (j + 1) / historyLength;
              sumA += maskHistoryRef.current[j].data[i] * weight;
              totalWeight += weight;
            }
            const val = sumA / totalWeight;
            smoothedData[i] = val;
            smoothedData[i + 1] = val;
            smoothedData[i + 2] = val;
            smoothedData[i + 3] = 255;
          }
          
          // Apply SIGMOID and erosion only in quality mode
          const erodedData = new Uint8ClampedArray(smoothedData.length);
          const erosionRadius = 1;
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const idx = (y * width + x) * 4;
              let minVal = 255;
              for (let dy = -erosionRadius; dy <= erosionRadius; dy++) {
                for (let dx = -erosionRadius; dx <= erosionRadius; dx++) {
                  const ny = y + dy;
                  const nx = x + dx;
                  if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
                    minVal = Math.min(minVal, smoothedData[(ny * width + nx) * 4]);
                  }
                }
              }
              const refined = 1 / (1 + Math.exp(-12 * (minVal / 255 - 0.5)));
              const finalVal = refined * 255;
              erodedData[idx] = finalVal;
              erodedData[idx + 1] = finalVal;
              erodedData[idx + 2] = finalVal;
              erodedData[idx + 3] = 255;
            }
          }
          maskDataToUse = erodedData;
        }
        
        const smoothedImageData = new ImageData(maskDataToUse as any, width, height);
        maskCtx.putImageData(smoothedImageData, 0, 0);
        
        // === STEP 4: Apply feathering ===
        if (!currentSettings.performanceMode) {
          maskCtx.filter = 'blur(2px)';
          maskCtx.drawImage(maskCanvas, 0, 0);
          maskCtx.filter = 'none';
        }
        
        // === STEP 5: Composite final image ===
        mainCtx.save();
        mainCtx.clearRect(0, 0, width, height);
        
        // Draw the processed mask
        mainCtx.drawImage(maskCanvas, 0, 0, width, height);
        
        // Use mask as alpha channel for person
        mainCtx.globalCompositeOperation = 'source-in';
        mainCtx.drawImage(results.image, 0, 0, width, height);
        
        // Draw background behind the person
        mainCtx.globalCompositeOperation = 'destination-over';
        
        if (currentSettings.background === 'blur') {
          // Draw heavily blurred version of the video as background
          mainCtx.filter = `blur(${currentSettings.blurStrength || 12}px)`;
          mainCtx.drawImage(results.image, 0, 0, width, height);
          mainCtx.filter = 'none';
        } else if (backgroundImageRef.current && ['office', 'beach', 'mountain', 'space', 'abstract', 'custom'].includes(currentSettings.background)) {
          // Draw the background image with proper aspect ratio
          const bgImg = backgroundImageRef.current;
          const imgRatio = bgImg.width / bgImg.height;
          const canvasRatio = width / height;
          
          let drawWidth, drawHeight, drawX, drawY;
          if (imgRatio > canvasRatio) {
            drawHeight = height;
            drawWidth = height * imgRatio;
            drawX = -(drawWidth - width) / 2;
            drawY = 0;
          } else {
            drawWidth = width;
            drawHeight = width / imgRatio;
            drawX = 0;
            drawY = -(drawHeight - height) / 2;
          }
          
          mainCtx.drawImage(bgImg, drawX, drawY, drawWidth, drawHeight);
        } else if (currentSettings.background === 'gradient') {
          const gradient = mainCtx.createLinearGradient(0, 0, width, height);
          gradient.addColorStop(0, '#06b6d4');
          gradient.addColorStop(1, '#3b82f6');
          mainCtx.fillStyle = gradient;
          mainCtx.fillRect(0, 0, width, height);
        } else {
          mainCtx.drawImage(results.image, 0, 0, width, height);
        }
        
        mainCtx.restore();
        
        // Apply additional CSS filters - OPTIMIZED: Reuse temp canvas
        const cssFilter = getCSSFilter();
        if (cssFilter !== 'none') {
          if (!filterCanvasRef.current) {
            filterCanvasRef.current = document.createElement('canvas');
          }
          const tempCanvas = filterCanvasRef.current;
          tempCanvas.width = width;
          tempCanvas.height = height;
          const tempCtx = tempCanvas.getContext('2d');
          if (tempCtx) {
            tempCtx.drawImage(mainCanvas, 0, 0);
            mainCtx.clearRect(0, 0, width, height);
            mainCtx.filter = cssFilter;
            mainCtx.drawImage(tempCanvas, 0, 0);
            mainCtx.filter = 'none';
          }
        }

        // === STEP 6: Broadcast to all consumers ===
        consumerCanvasesRef.current.forEach(({ canvas: targetCanvas, ctx: targetCtx }) => {
          if (targetCanvas.width !== width || targetCanvas.height !== height) {
            targetCanvas.width = width;
            targetCanvas.height = height;
          }
          targetCtx.drawImage(mainCanvas, 0, 0);
        });
      });
      
      selfieSegmentationRef.current = selfieSegmentation;
      
      // Initialize the model - this downloads and loads the WASM/model files
      // Note: initialize() may not exist in all versions, so we handle that gracefully
      if (typeof selfieSegmentation.initialize === 'function') {
        console.log('Calling initialize()...');
        await selfieSegmentation.initialize();
        console.log('initialize() completed');
      } else {
        console.log('initialize() not available, model will load on first send()');
      }
      
      setSegmentationReady(true);
      console.log('MediaPipe Selfie Segmentation initialized (Enhanced Quality Mode)');
      
    } catch (error) {
      console.error('Failed to initialize segmentation:', error);
    }
  }, []);

  // Initialize on mount
  useEffect(() => {
    initializeSegmentation();
    
    // Clear mask history on unmount
    return () => {
      maskHistoryRef.current = [];
      if (selfieSegmentationRef.current) {
        selfieSegmentationRef.current.close();
      }
    };
  }, [initializeSegmentation]);

  // Start segmentation processing
  // Start segmentation for a specific consumer
  const startSegmentation = useCallback(async (
    videoElement: HTMLVideoElement, 
    outputCanvas: HTMLCanvasElement,
    consumerId: string = 'default'
  ) => {
    // Register consumer elements
    consumerRefs.current.add(consumerId);
    if (videoElement) {
      consumerVideosRef.current.set(consumerId, videoElement);
    }
    const ctx = outputCanvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      consumerCanvasesRef.current.set(consumerId, { canvas: outputCanvas, ctx });
    }
    
    console.log(`[AI Effects] Start requested by ${consumerId}. Total consumers: ${consumerRefs.current.size}`);

    // Update active video ref - prefer the new one, but always pick something active
    const activeVideo = consumerVideosRef.current.get('settings') || 
                       consumerVideosRef.current.get('video-grid') || 
                       videoElement ||
                       Array.from(consumerVideosRef.current.values())[0];
                       
    if (activeVideo) {
       videoElementRef.current = activeVideo;
    }
    
    // Internal scratch canvas initialization
    if (!segmentationCanvasRef.current) {
       segmentationCanvasRef.current = document.createElement('canvas');
       segmentationCtxRef.current = segmentationCanvasRef.current.getContext('2d', { willReadFrequently: true });
    }
    
    // If already running, we just updated the refs, so the existing loop will pick up the new elements
    if (segmentationRunningRef.current) {
      console.log(`[AI Effects] Loop already running, switched to new elements for ${consumerId}`);
      return;
    }

    try {
      if (!selfieSegmentationRef.current) {
        await initializeSegmentation();
      }

      if (!selfieSegmentationRef.current) return;

      console.log(`[AI Effects] Starting new loop for ${consumerId}`);
      segmentationRunningRef.current = true;
      setIsProcessing(true);
    let frameCount = 0;
    const processFrame = async () => {
      if (!segmentationRunningRef.current || !videoElementRef.current || !selfieSegmentationRef.current) {
        return;
      }
      
      // Use the best available video source
      const currentVideo = consumerVideosRef.current.get('settings') || 
                          consumerVideosRef.current.get('video-grid') || 
                          Array.from(consumerVideosRef.current.values())[0];
      
      if (currentVideo && currentVideo.readyState >= 2) {
        try {
          await selfieSegmentationRef.current.send({ image: currentVideo });
          frameCount++;
          if (frameCount % 60 === 0) {
            console.log(`Processed ${frameCount} frames`);
          }
        } catch (e) {
          console.error('Segmentation send error:', e);
        }
      }
      
      if (segmentationRunningRef.current) {
        animationFrameRef.current = requestAnimationFrame(processFrame);
      }
    };

    processFrame();
    } catch (error) {
      console.error('[AI Effects] Failed to start segmentation loop:', error);
      segmentationRunningRef.current = false;
      setIsProcessing(false);
    }
  }, [initializeSegmentation]);
  
  const stopSegmentation = useCallback((consumerId: string = 'default') => {
    consumerRefs.current.delete(consumerId);
    consumerCanvasesRef.current.delete(consumerId);
    consumerVideosRef.current.delete(consumerId);
    
    // Update active video ref to remaining source
    const remainingVideo = consumerVideosRef.current.get('settings') || 
                          consumerVideosRef.current.get('video-grid') || 
                          Array.from(consumerVideosRef.current.values())[0];
    
    if (remainingVideo) {
      videoElementRef.current = remainingVideo;
    }
    
    // Only stop the actual loop if no consumers are left
    if (consumerRefs.current.size > 0) {
      return;
    }
    segmentationRunningRef.current = false;
    setHasReceivedResult(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setIsProcessing(false);
  }, []);

  // Get CSS filter string for current settings
  const getCSSFilter = useCallback(() => {
    const parts: string[] = [];
    
    // Get preset filter
    const preset = filterPresets.find(p => p.id === settings.filter);
    if (preset && preset.css !== 'none') {
      parts.push(preset.css);
    }
    
    // Add custom adjustments
    if (settings.brightness !== 100) {
      parts.push(`brightness(${settings.brightness}%)`);
    }
    if (settings.contrast !== 100) {
      parts.push(`contrast(${settings.contrast}%)`);
    }
    if (settings.saturation !== 100) {
      parts.push(`saturate(${settings.saturation}%)`);
    }
    if (settings.hue !== 0) {
      parts.push(`hue-rotate(${settings.hue}deg)`);
    }
    if (settings.blur > 0) {
      parts.push(`blur(${settings.blur}px)`);
    }
    
    // Beautify effect (slight softening and brightness)
    if (settings.beautify) {
      parts.push('brightness(105%) contrast(95%)');
    }
    
    // Low light enhancement
    if (settings.lowLight) {
      parts.push('brightness(140%) contrast(90%)');
    }
    
    return parts.length > 0 ? parts.join(' ') : 'none';
  }, [settings]);

  // Check if any effect is active
  const hasActiveEffects = useCallback(() => {
    return settings.filter !== 'none' ||
           settings.background !== 'none' ||
           settings.brightness !== 100 ||
           settings.contrast !== 100 ||
           settings.saturation !== 100 ||
           settings.hue !== 0 ||
           settings.blur > 0 ||
           settings.beautify ||
           settings.lowLight;
  }, [settings]);

  // Apply real-time video effects (for more complex processing)
  const applyEffects = useCallback((videoElement: HTMLVideoElement) => {
    if (!processedVideoRef.current) return;
    
    const canvas = processedVideoRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    setIsProcessing(true);

    const processFrame = () => {
      if (!videoElement.paused && !videoElement.ended) {
        // Set canvas size to match video
        canvas.width = videoElement.videoWidth || 640;
        canvas.height = videoElement.videoHeight || 480;
        
        // Apply CSS filter to context
        ctx.filter = getCSSFilter();
        
        // Draw video frame
        ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);
        
        // If we have a gradient background, add overlay
        if (settings.background === 'gradient') {
          ctx.globalCompositeOperation = 'destination-over';
          const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
          gradient.addColorStop(0, '#06b6d4');
          gradient.addColorStop(1, '#3b82f6');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.globalCompositeOperation = 'source-over';
        }
        
        animationFrameRef.current = requestAnimationFrame(processFrame);
      }
    };
    
    processFrame();
  }, [getCSSFilter, settings.background]);

  const stopEffects = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setIsProcessing(false);
  }, []);

  // Cleanup on unmount - no longer stop all effects here as they are shared via context
  /*
  useEffect(() => {
    return () => {
      stopEffects();
    };
  }, [stopEffects]);
  */

  const getFilterPresets = useCallback(() => filterPresets, []);
  const getBackgroundPresets = useCallback(() => backgroundPresets, []);

  return {
    settings,
    updateSetting,
    processedVideoRef,
    applyEffects,
    stopEffects,
    isProcessing,
    getCSSFilter,
    hasActiveEffects,
    getFilterPresets,
    getBackgroundPresets,
    segmentationReady,
    hasReceivedResult,
    startSegmentation: (video: HTMLVideoElement, canvas: HTMLCanvasElement, cid?: string) => startSegmentation(video, canvas, cid),
    stopSegmentation: (cid?: string) => stopSegmentation(cid),
  };
}
