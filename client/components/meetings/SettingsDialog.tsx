import { useState, useEffect, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Video, 
  Mic, 
  Volume2, 
  Settings2, 
  Monitor,
  RefreshCw,
  Check,
  AlertCircle,
  Sparkles,
  Sun,
  Contrast,
  Palette,
  Image,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useVideoEffectsContext, FilterType, BackgroundType } from "@/contexts/VideoEffectsContext";
import { buildMicConstraints } from "@/lib/microphoneAudio";

interface MediaDevice {
  deviceId: string;
  label: string;
  kind: MediaDeviceKind;
}

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentStream?: MediaStream | null;
  onDeviceChange?: (type: "video" | "audio" | "speaker", deviceId: string) => void;
  effectsPerformanceWarning?: string | null;
}

export function SettingsDialog({ 
  open, 
  onOpenChange, 
  currentStream,
  onDeviceChange,
  effectsPerformanceWarning = null,
}: SettingsDialogProps) {
  const [devices, setDevices] = useState<MediaDevice[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>("");
  const [selectedMic, setSelectedMic] = useState<string>("");
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [testStream, setTestStream] = useState<MediaStream | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isTesting, setIsTesting] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("video");
  
  // Video settings
  const [videoQuality, setVideoQuality] = useState<'720p' | '1080p' | '480p'>('720p');
  
  // Audio settings (preview uses same optimized profile as meetings)
  const [inputVolume, setInputVolume] = useState([100]);
  const [outputVolume, setOutputVolume] = useState([100]);
  
  const videoPreviewRef = useRef<HTMLVideoElement>(null);
  const effectsPreviewRef = useRef<HTMLVideoElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Video effects from context (shared across app)
  const {
    settings: effectSettings,
    updateSetting: updateEffectSetting,
    getCSSFilter,
    getFilterPresets,
    getBackgroundPresets,
    segmentationReady,
    hasReceivedResult,
    startSegmentation,
    stopSegmentation,
  } = useVideoEffectsContext();

  // Canvas ref for segmentation output
  const segmentationCanvasRef = useRef<HTMLCanvasElement>(null);
  const effectsSegmentationCanvasRef = useRef<HTMLCanvasElement>(null);


  // Sync effects system with backgroundBlur toggle
  // Start/stop segmentation based on background effect
  useEffect(() => {
    const needsSegmentation = effectSettings.background !== 'none' && segmentationReady && testStream;
    
    if (needsSegmentation) {
        // Use refs based on active tab
        const videoElement = activeTab === 'video' ? videoPreviewRef.current : effectsPreviewRef.current;
        const canvasElement = activeTab === 'video' ? segmentationCanvasRef.current : effectsSegmentationCanvasRef.current;
        
        if (videoElement && canvasElement) {
          // Ensure video has stream before starting segmentation
          if (!videoElement.srcObject && testStream) {
            videoElement.srcObject = testStream;
          }
          
          // Wait for video to be ready
          const startWhenReady = () => {
            if (videoElement.readyState >= 2) {
              console.log(`Starting segmentation on ${activeTab} - video ready`);
              startSegmentation(videoElement, canvasElement, 'settings');
            } else {
              console.log(`Waiting for video to be ready on ${activeTab}...`);
              videoElement.addEventListener('loadeddata', () => {
                console.log(`Video loaded on ${activeTab}, starting segmentation`);
                startSegmentation(videoElement, canvasElement, 'settings');
              }, { once: true });
            }
          };
          
          startWhenReady();
        }
    } else {
      stopSegmentation('settings');
    }
    
    return () => {
      stopSegmentation('settings');
    };
  }, [effectSettings.background, segmentationReady, testStream, startSegmentation, stopSegmentation]);

  const filterPresets = getFilterPresets();
  const backgroundPresets = getBackgroundPresets();

  useEffect(() => {
    if (!open) return;
    try {
      const saved = JSON.parse(localStorage.getItem("meetingSettings") || "{}");
      if (typeof saved.camera === "string") setSelectedCamera(saved.camera);
      if (typeof saved.mic === "string") setSelectedMic(saved.mic);
      if (typeof saved.speaker === "string") setSelectedSpeaker(saved.speaker);
      if (saved.videoQuality === "480p" || saved.videoQuality === "720p" || saved.videoQuality === "1080p") {
        setVideoQuality(saved.videoQuality);
      }
      if (typeof saved.inputVolume === "number") setInputVolume([saved.inputVolume]);
      if (typeof saved.outputVolume === "number") setOutputVolume([saved.outputVolume]);
    } catch {
      /* ignore */
    }
  }, [open]);

  // Get available devices
  const getDevices = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // Request permission first to get device labels
      await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        .then(stream => {
          stream.getTracks().forEach(track => track.stop());
        })
        .catch(() => {});
      
      const deviceList = await navigator.mediaDevices.enumerateDevices();
      const formattedDevices: MediaDevice[] = deviceList.map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || `${device.kind === 'videoinput' ? 'Camera' : device.kind === 'audioinput' ? 'Microphone' : 'Speaker'} ${index + 1}`,
        kind: device.kind,
      }));
      
      setDevices(formattedDevices);
      
      // Set defaults
      const cameras = formattedDevices.filter(d => d.kind === 'videoinput');
      const mics = formattedDevices.filter(d => d.kind === 'audioinput');
      const speakers = formattedDevices.filter(d => d.kind === 'audiooutput');
      
      if (cameras.length > 0 && !selectedCamera) {
        setSelectedCamera(cameras[0].deviceId);
      }
      if (mics.length > 0 && !selectedMic) {
        setSelectedMic(mics[0].deviceId);
      }
      if (speakers.length > 0 && !selectedSpeaker) {
        setSelectedSpeaker(speakers[0].deviceId);
      }
    } catch (err) {
      console.error("Failed to get devices:", err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedCamera, selectedMic, selectedSpeaker]);

  // Start test stream for preview
  const startTestStream = useCallback(async () => {
    try {
      setIsTesting(true);
      
      // Stop existing test stream
      if (testStream) {
        testStream.getTracks().forEach(track => track.stop());
      }
      
      const constraints: MediaStreamConstraints = {
        video: selectedCamera ? { 
          deviceId: { exact: selectedCamera },
          width: videoQuality === '1080p' ? 1920 : videoQuality === '720p' ? 1280 : 640,
          height: videoQuality === '1080p' ? 1080 : videoQuality === '720p' ? 720 : 480,
        } : true,
        audio: buildMicConstraints(selectedMic || undefined),
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setTestStream(stream);
      
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
      if (effectsPreviewRef.current) {
        effectsPreviewRef.current.srcObject = stream;
      }
      
      // Setup audio level meter
      setupAudioMeter(stream);
      
    } catch (err) {
      console.error("Failed to start test stream:", err);
    } finally {
      setIsTesting(false);
    }
  }, [selectedCamera, selectedMic, videoQuality, testStream]);

  // Audio level meter
  const setupAudioMeter = useCallback((stream: MediaStream) => {
    try {
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      
      audioContextRef.current = new AudioContext();
      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      analyserRef.current.fftSize = 256;
      
      const updateLevel = () => {
        if (!analyserRef.current) return;
        
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        
        const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setAudioLevel(Math.min(100, average * 2));
        
        animationFrameRef.current = requestAnimationFrame(updateLevel);
      };
      
      updateLevel();
    } catch (err) {
      console.error("Failed to setup audio meter:", err);
    }
  }, []);

  // Play test sound
  const playTestSound = useCallback(async () => {
    try {
      const audioContext = new AudioContext();
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      
      osc.connect(gain);
      gain.connect(audioContext.destination);
      
      osc.frequency.value = 440;
      gain.gain.value = (outputVolume[0] / 100) * 0.3;
      
      osc.start();
      setTimeout(() => {
        osc.stop();
        audioContext.close();
      }, 200);
    } catch (err) {
      console.error("Failed to play test sound:", err);
    }
  }, [outputVolume]);

  // Cleanup on close
  useEffect(() => {
    if (!open) {
      if (testStream) {
        testStream.getTracks().forEach(track => track.stop());
        setTestStream(null);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    }
  }, [open, testStream]);

  // Load devices and auto-start camera when dialog opens
  useEffect(() => {
    if (open) {
      getDevices().then(() => {
        // Auto-start camera preview after devices are loaded
        setTimeout(() => startTestStream(), 500);
      });
    }
  }, [open]);

  // Update test stream when device changes
  useEffect(() => {
    if (open && (selectedCamera || selectedMic)) {
      const timer = setTimeout(() => {
        startTestStream();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [selectedCamera, selectedMic, open]);

  // Restart stream when video quality changes
  useEffect(() => {
    if (open && testStream) {
      const timer = setTimeout(() => {
        startTestStream();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [videoQuality]);

  // Sync stream to effects preview ref when stream or ref changes
  useEffect(() => {
    if (testStream && effectsPreviewRef.current) {
      effectsPreviewRef.current.srcObject = testStream;
    }
  }, [testStream]);

  // Also sync when effects tab becomes visible
  useEffect(() => {
    if (testStream) {
      // Re-sync video refs to handle tab switching
      if (videoPreviewRef.current && !videoPreviewRef.current.srcObject) {
        videoPreviewRef.current.srcObject = testStream;
      }
      if (effectsPreviewRef.current && !effectsPreviewRef.current.srcObject) {
        effectsPreviewRef.current.srcObject = testStream;
      }
    }
  });

  const cameras = devices.filter(d => d.kind === 'videoinput');
  const mics = devices.filter(d => d.kind === 'audioinput');
  const speakers = devices.filter(d => d.kind === 'audiooutput');

  const handleApply = () => {
    localStorage.setItem('meetingSettings', JSON.stringify({
      camera: selectedCamera,
      mic: selectedMic,
      speaker: selectedSpeaker,
      videoQuality,
      backgroundBlur: effectSettings.background === 'blur',
      inputVolume: inputVolume[0],
      outputVolume: outputVolume[0],
    }));

    if (onDeviceChange) {
      if (selectedCamera) onDeviceChange("video", selectedCamera);
      if (selectedMic) onDeviceChange("audio", selectedMic);
      if (selectedSpeaker) onDeviceChange("speaker", selectedSpeaker);
    }
    
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-md:max-h-[90dvh] max-h-[85vh] max-w-2xl flex-col gap-0 overflow-hidden border-border bg-background p-0 text-foreground max-md:w-[calc(100vw-1rem)] max-md:max-w-[calc(100vw-1rem)]">
        <DialogHeader className="sticky top-0 z-10 shrink-0 border-b border-border/40 bg-background/95 px-4 py-3 backdrop-blur-sm md:px-6 md:py-4">
          <DialogTitle className="flex items-center gap-2 text-lg text-foreground md:text-xl">
            <Settings2 className="size-5 text-primary" />
            Meeting Settings
          </DialogTitle>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex min-h-0 flex-1 flex-col px-4 md:px-6"
        >
          <TabsList className="mt-3 grid w-full shrink-0 grid-cols-4 gap-1 bg-muted max-lg:h-auto max-lg:overflow-x-auto max-lg:[-ms-overflow-style:none] max-lg:[scrollbar-width:none] max-lg:[&::-webkit-scrollbar]:hidden md:mt-4">
            <TabsTrigger
              value="video"
              className="gap-1.5 px-2 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground max-lg:shrink-0 md:gap-2 md:text-sm"
            >
              <Video className="size-3.5 md:size-4" />
              Video
            </TabsTrigger>
            <TabsTrigger
              value="effects"
              className="gap-1.5 px-2 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground max-lg:shrink-0 md:gap-2 md:text-sm"
            >
              <Sparkles className="size-3.5 md:size-4" />
              Effects
            </TabsTrigger>
            <TabsTrigger
              value="audio"
              className="gap-1.5 px-2 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground max-lg:shrink-0 md:gap-2 md:text-sm"
            >
              <Mic className="size-3.5 md:size-4" />
              Audio
            </TabsTrigger>
            <TabsTrigger
              value="advanced"
              className="gap-1.5 px-2 text-xs data-[state=active]:bg-primary data-[state=active]:text-primary-foreground max-lg:shrink-0 md:gap-2 md:text-sm"
            >
              <Monitor className="size-3.5 md:size-4" />
              Advanced
            </TabsTrigger>
          </TabsList>

          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto pb-4 pt-3 md:pt-4">
          {/* Video Tab */}
          <TabsContent value="video" className="mt-0 flex-1 data-[state=inactive]:hidden">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
              {/* Video Preview */}
              <div className="flex flex-col gap-3">
                <Label className="text-muted-foreground">Camera Preview</Label>
                <div className="relative aspect-video overflow-hidden rounded-lg border border-border/60 bg-muted">
                  {/* Original video (hidden when segmentation is active, but still needed for processing) */}
                  <video
                    ref={videoPreviewRef}
                    autoPlay
                    playsInline
                    muted
                    className={cn(
                      "absolute inset-0 h-full w-full object-cover transform -scale-x-100",
                      (effectSettings.background !== 'none' && hasReceivedResult) && "opacity-0 pointer-events-none"
                    )}
                    style={{ filter: effectSettings.background === 'none' ? getCSSFilter() : 'none' }}
                  />
                  {/* Segmentation canvas (shown when background effect is active) */}
                  <canvas
                    ref={segmentationCanvasRef}
                    className={cn(
                      "absolute inset-0 h-full w-full object-contain transform -scale-x-100",
                      effectSettings.background === 'none' && "opacity-0 pointer-events-none"
                    )}
                  />
                  {!testStream && (
                    <div className="absolute inset-0 flex items-center justify-center bg-muted/80">
                      <div className="text-center">
                        <Video className="mx-auto mb-2 size-10 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">No camera preview</p>
                      </div>
                    </div>
                  )}
                  {isTesting && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
                      <RefreshCw className="size-8 animate-spin text-primary" />
                    </div>
                  )}
                  {/* Effect indicator badge */}
                  {testStream && (effectSettings.background !== 'none' || effectSettings.filter !== 'none') && (
                    <div className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-lg bg-primary px-2 py-1 text-xs font-medium text-primary-foreground shadow-sm">
                      <Sparkles className="size-3" />
                      Effects Active
                    </div>
                  )}
                </div>
              </div>

              {/* Video Settings */}
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">Camera</Label>
                  <Select value={selectedCamera} onValueChange={setSelectedCamera}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select camera" />
                    </SelectTrigger>
                    <SelectContent>
                      {cameras.map(camera => (
                        <SelectItem key={camera.deviceId} value={camera.deviceId}>
                          {camera.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">Video Quality</Label>
                  <Select value={videoQuality} onValueChange={(v: any) => setVideoQuality(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="480p">480p (Low bandwidth)</SelectItem>
                      <SelectItem value="720p">720p HD (Recommended)</SelectItem>
                      <SelectItem value="1080p">1080p Full HD</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border/50 bg-card px-3 py-2.5">
                  <div>
                    <Label className="text-foreground">Background blur</Label>
                    <p className="text-sm text-muted-foreground">Blur your background</p>
                  </div>
                  <Switch
                    checked={effectSettings.background === 'blur'}
                    onCheckedChange={(checked) => updateEffectSetting('background', checked ? 'blur' : 'none')}
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Effects Tab */}
          <TabsContent value="effects" className="mt-0 flex flex-1 flex-col gap-4 data-[state=inactive]:hidden">
            {effectsPerformanceWarning && (
              <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning-foreground">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" />
                <p>{effectsPerformanceWarning}</p>
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Effects Preview */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm text-muted-foreground">Preview</Label>
                  {segmentationReady && effectSettings.background !== 'none' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                      <span className="size-1.5 rounded-full bg-success" />
                      AI Active
                    </span>
                  )}
                </div>
                <div className="relative aspect-video overflow-hidden rounded-lg border border-border/60 bg-muted">
                  {/* Original video - hidden when background effect is active */}
                  <video
                    ref={(el) => {
                      // Store ref and sync stream when element mounts
                      (effectsPreviewRef as React.MutableRefObject<HTMLVideoElement | null>).current = el;
                      if (el && testStream && !el.srcObject) {
                        el.srcObject = testStream;
                      }
                    }}
                    autoPlay
                    playsInline
                    muted
                    className={cn(
                      "absolute inset-0 h-full w-full object-cover transform -scale-x-100",
                      (effectSettings.background !== 'none' && hasReceivedResult) && "opacity-0 pointer-events-none"
                    )}
                    style={{ filter: getCSSFilter() }}
                  />
                  {/* Segmentation canvas - always rendered, visibility controlled via opacity */}
                  <canvas
                    ref={effectsSegmentationCanvasRef}
                    className={cn(
                      "absolute inset-0 h-full w-full object-contain transform -scale-x-100",
                      effectSettings.background === 'none' && "opacity-0 pointer-events-none"
                    )}
                  />
                  {!testStream && (
                    <div className="absolute inset-0 flex items-center justify-center bg-muted/80">
                      <div className="text-center">
                        <Sparkles className="mx-auto mb-1 size-8 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">Loading camera...</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => startTestStream()}
                          className="mt-2 text-primary hover:text-primary"
                        >
                          <RefreshCw className="mr-1 size-3" />
                          Retry
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Adjustments */}
              <div className="flex flex-col gap-2 rounded-lg border border-border/50 bg-card p-3">
                <Label className="text-sm text-muted-foreground">Adjustments</Label>

                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm text-foreground">
                        <Sun className="size-3 text-warning" />
                        Brightness
                      </span>
                      <span className="text-sm text-muted-foreground">{effectSettings.brightness}%</span>
                    </div>
                    <Slider
                      value={[effectSettings.brightness]}
                      onValueChange={([v]) => updateEffectSetting('brightness', v)}
                      min={50}
                      max={150}
                      step={1}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm text-foreground">
                        <Contrast className="size-3 text-primary" />
                        Contrast
                      </span>
                      <span className="text-sm text-muted-foreground">{effectSettings.contrast}%</span>
                    </div>
                    <Slider
                      value={[effectSettings.contrast]}
                      onValueChange={([v]) => updateEffectSetting('contrast', v)}
                      min={50}
                      max={150}
                      step={1}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm text-foreground">
                        <Palette className="size-3 text-primary" />
                        Saturation
                      </span>
                      <span className="text-sm text-muted-foreground">{effectSettings.saturation}%</span>
                    </div>
                    <Slider
                      value={[effectSettings.saturation]}
                      onValueChange={([v]) => updateEffectSetting('saturation', v)}
                      min={0}
                      max={200}
                      step={1}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm text-foreground">
                        <Sparkles className="size-3 text-primary" />
                        Hue
                      </span>
                      <span className="text-sm text-muted-foreground">{effectSettings.hue}°</span>
                    </div>
                    <Slider
                      value={[effectSettings.hue]}
                      onValueChange={([v]) => updateEffectSetting('hue', v)}
                      min={-180}
                      max={180}
                      step={1}
                    />
                  </div>
                </div>

                {/* Quick toggles */}
                <div className="flex flex-col gap-1 border-t border-border/50 pt-2">
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-sm text-foreground">Beautify</span>
                    <Switch
                      checked={effectSettings.beautify}
                      onCheckedChange={(v) => updateEffectSetting('beautify', v)}
                    />
                  </div>
                  <div className="flex items-center justify-between py-0.5">
                    <span className="text-sm text-foreground">Low Light Boost</span>
                    <Switch
                      checked={effectSettings.lowLight}
                      onCheckedChange={(v) => updateEffectSetting('lowLight', v)}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Filters Grid */}
            <div className="flex flex-col gap-2">
              <Label className="text-muted-foreground">Video Filters</Label>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 lg:grid-cols-7">
                {filterPresets.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => updateEffectSetting('filter', filter.id)}
                    className={cn(
                      "rounded-lg border p-1.5 text-center transition-all",
                      effectSettings.filter === filter.id
                        ? "border-primary bg-primary/10"
                        : "border-border/60 bg-card hover:border-primary/40"
                    )}
                  >
                    <div
                      className="aspect-square w-full rounded-md bg-gradient-to-br from-primary/80 to-primary"
                      style={{ filter: filter.css }}
                    />
                    <span className="mt-1 block text-[10px] leading-tight text-foreground">{filter.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Backgrounds Grid */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label className="text-muted-foreground">Virtual Backgrounds</Label>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    updateEffectSetting('filter', 'none');
                    updateEffectSetting('background', 'none');
                    updateEffectSetting('brightness', 100);
                    updateEffectSetting('contrast', 100);
                    updateEffectSetting('saturation', 100);
                    updateEffectSetting('hue', 0);
                    updateEffectSetting('beautify', false);
                    updateEffectSetting('lowLight', false);
                  }}
                  className="h-6 px-2 text-sm text-muted-foreground hover:text-foreground"
                >
                  <RefreshCw className="mr-1 size-3" />
                  Reset
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                {backgroundPresets.map((bg: any) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => updateEffectSetting('background', bg.id)}
                    className={cn(
                      "relative aspect-video overflow-hidden rounded-lg border-2 transition-all",
                      effectSettings.background === bg.id
                        ? "border-primary ring-2 ring-primary/40"
                        : "border-border/60 hover:border-primary/40"
                    )}
                  >
                    {bg.image ? (
                      <img
                        src={bg.image}
                        alt={bg.name}
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className="absolute inset-0"
                        style={{ background: bg.preview }}
                      />
                    )}
                    <span className="absolute bottom-0 left-0 right-0 truncate bg-background/80 px-1 py-0.5 text-center text-[10px] text-foreground backdrop-blur-sm">
                      {bg.name}
                    </span>
                    {bg.id === 'custom' && (
                      <div className="absolute inset-0 flex items-center justify-center bg-card">
                        <Upload className="size-4 text-muted-foreground" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
              {effectSettings.background === 'custom' && (
                <input
                  type="text"
                  placeholder="Enter image URL..."
                  value={effectSettings.customBackgroundUrl || ''}
                  onChange={(e) => updateEffectSetting('customBackgroundUrl', e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              )}
              {effectSettings.background === 'blur' && (
                <div className="flex flex-col gap-1 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Blur Strength</span>
                    <span className="text-sm text-muted-foreground">{effectSettings.blurStrength || 10}px</span>
                  </div>
                  <Slider
                    value={[effectSettings.blurStrength || 10]}
                    onValueChange={([v]) => updateEffectSetting('blurStrength', v)}
                    min={5}
                    max={25}
                    step={1}
                  />
                </div>
              )}
            </div>
          </TabsContent>

          {/* Audio Tab */}
          <TabsContent value="audio" className="mt-0 flex flex-1 flex-col gap-4 data-[state=inactive]:hidden">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
              {/* Microphone Settings */}
              <div className="flex flex-col gap-4 rounded-lg border border-border/50 bg-card p-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">Microphone</Label>
                  <Select value={selectedMic} onValueChange={setSelectedMic}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select microphone" />
                    </SelectTrigger>
                    <SelectContent>
                      {mics.map(mic => (
                        <SelectItem key={mic.deviceId} value={mic.deviceId}>
                          {mic.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Audio Level Meter */}
                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">Input Level</Label>
                  <div className="h-3 overflow-hidden rounded-lg bg-muted">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-success transition-all duration-75"
                      style={{ width: `${audioLevel}%` }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">Speak to test your microphone</p>
                </div>

                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">Input Volume</Label>
                  <div className="flex items-center gap-3">
                    <Mic className="size-4 text-muted-foreground" />
                    <Slider
                      value={inputVolume}
                      onValueChange={setInputVolume}
                      max={100}
                      step={1}
                      className="flex-1"
                    />
                    <span className="w-8 text-sm text-muted-foreground">{inputVolume[0]}%</span>
                  </div>
                </div>
              </div>

              {/* Speaker Settings */}
              <div className="flex flex-col gap-4 rounded-lg border border-border/50 bg-card p-4">
                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">Speaker</Label>
                  <Select value={selectedSpeaker} onValueChange={setSelectedSpeaker}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select speaker" />
                    </SelectTrigger>
                    <SelectContent>
                      {speakers.length > 0 ? speakers.map(speaker => (
                        <SelectItem key={speaker.deviceId} value={speaker.deviceId}>
                          {speaker.label}
                        </SelectItem>
                      )) : (
                        <SelectItem value="default">Default Speaker</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-2">
                  <Label className="text-muted-foreground">Output Volume</Label>
                  <div className="flex items-center gap-3">
                    <Volume2 className="size-4 text-muted-foreground" />
                    <Slider
                      value={outputVolume}
                      onValueChange={setOutputVolume}
                      max={100}
                      step={1}
                      className="flex-1"
                    />
                    <span className="w-8 text-sm text-muted-foreground">{outputVolume[0]}%</span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  onClick={playTestSound}
                  className="w-full"
                >
                  <Volume2 className="mr-2 size-4" />
                  Test Speakers
                </Button>
              </div>
            </div>

            {/* Meeting audio is always optimized — no toggles required */}
            <div className="border-t border-border/50 pt-4">
              <Label className="mb-3 block text-muted-foreground">Meeting Audio</Label>
              <div className="flex flex-col gap-2 rounded-lg border border-border/50 bg-card p-4">
                <p className="text-sm font-medium text-foreground">Optimized automatically in every meeting</p>
                <p className="text-sm text-muted-foreground">
                  Noise suppression, echo cancellation, voice isolation (when supported), and background-noise gating are always on. Auto gain stays off to avoid amplifying fan and AC hiss.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {["Noise suppression", "Echo cancellation", "Voice cleanup", "Noise gate"].map((label) => (
                    <span
                      key={label}
                      className="rounded-lg border border-primary/20 bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Advanced Tab */}
          <TabsContent value="advanced" className="mt-0 flex flex-1 flex-col gap-4 data-[state=inactive]:hidden">
            <div className="flex flex-col gap-4">
              <div className="rounded-lg border border-border/50 bg-card p-4">
                <h3 className="mb-3 flex items-center gap-2 font-medium text-foreground">
                  <Monitor className="size-4 text-primary" />
                  Display Settings
                </h3>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm text-foreground">Show self view</p>
                      <p className="text-sm text-muted-foreground">See your own video during the meeting</p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm text-foreground">Hide non-video participants</p>
                      <p className="text-sm text-muted-foreground">Only show participants with video on</p>
                    </div>
                    <Switch />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border/50 bg-card p-4">
                <h3 className="mb-3 flex items-center gap-2 font-medium text-foreground">
                  <Settings2 className="size-4 text-primary" />
                  Performance
                </h3>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm text-foreground">Hardware acceleration</p>
                      <p className="text-sm text-muted-foreground">Use GPU for video processing</p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm text-foreground">Low bandwidth mode</p>
                      <p className="text-sm text-muted-foreground">Reduce quality for slower connections</p>
                    </div>
                    <Switch />
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-primary">Effect Performance Mode</p>
                      <p className="text-sm text-muted-foreground">Enable for smoother experience on older devices</p>
                    </div>
                    <Switch
                      checked={effectSettings.performanceMode}
                      onCheckedChange={(v) => updateEffectSetting('performanceMode', v)}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-warning/40 bg-warning/10 p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 size-5 shrink-0 text-warning" />
                  <div>
                    <h3 className="font-medium text-warning-foreground">Troubleshooting</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      If you're having issues with your camera or microphone, try refreshing the device list or restarting your browser.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={getDevices}
                      className="mt-3 border-warning/50 text-warning-foreground hover:bg-warning/20"
                    >
                      <RefreshCw className="mr-2 size-4" />
                      Refresh Devices
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
          </div>
        </Tabs>

        {/* Footer */}
        <div className="sticky bottom-0 z-10 flex shrink-0 justify-end gap-2 border-t border-border/50 bg-background/95 px-4 py-3 backdrop-blur-sm md:gap-3 md:px-6 md:py-4">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 flex-1 md:h-11 md:flex-none"
          >
            Cancel
          </Button>
          <Button onClick={handleApply} className="h-10 flex-1 md:h-11 md:flex-none">
            <Check className="mr-2 size-4" />
            Apply Settings
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
