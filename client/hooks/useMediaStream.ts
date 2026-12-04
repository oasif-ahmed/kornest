import { useState, useRef, useCallback, useEffect } from "react";
import { MicAudioProcessor, buildMicConstraints } from "@/lib/microphoneAudio";
import { audioLevelAnalyzer } from "@/lib/audioLevelAnalyzer";
import { registerMicAudioResume } from "@/lib/meetingAudioKeepAlive";

interface MediaState {
  isVideoOn: boolean;
  isAudioOn: boolean;
  isScreenSharing: boolean;
  isSpeaking: boolean;
}

interface UseMediaStreamReturn {
  localVideoRef: React.RefObject<HTMLVideoElement>;
  screenShareRef: React.RefObject<HTMLVideoElement>;
  stream: MediaStream | null;
  localStream: MediaStream | null;
  screenStream: MediaStream | null;
  mediaState: MediaState;
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  isScreenSharing: boolean;
  isSpeaking: boolean;
  error: string | null;
  isLoading: boolean;
  isInitializing: boolean;
  toggleVideo: () => Promise<void>;
  toggleAudio: () => void;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => void;
  initializeMedia: (options?: { startWithVideo?: boolean; startWithAudio?: boolean }) => Promise<void>;
  stopAllStreams: () => void;
  stopAllMedia: () => void;
  switchDevice: (type: "video" | "audio", deviceId: string) => Promise<void>;
}

function getStoredDevicePrefs(): { camera?: string; mic?: string; speaker?: string } {
  try {
    const raw = localStorage.getItem("meetingSettings");
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return {
      camera: parsed.camera,
      mic: parsed.mic,
      speaker: parsed.speaker,
    };
  } catch {
    return {};
  }
}

function videoConstraints(deviceId?: string): MediaTrackConstraints {
  const id = deviceId || getStoredDevicePrefs().camera;
  const base = {
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { max: 24 },
  };
  if (id) return { ...base, deviceId: { exact: id } };
  return { ...base, facingMode: "user" };
}

export function useMediaStream(): UseMediaStreamReturn {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const screenShareRef = useRef<HTMLVideoElement>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);
  const [mediaState, setMediaState] = useState<MediaState>({
    isVideoOn: false,
    isAudioOn: false,
    isScreenSharing: false,
    isSpeaking: false,
  });

  // Refs to track current streams for cleanup (avoids stale closures)
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Audio level detection for speaking indicator
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const micProcessorRef = useRef<MicAudioProcessor | null>(null);

  const finalizeLocalStream = useCallback((rawStream: MediaStream): MediaStream => {
    micProcessorRef.current?.dispose();
    const processor = new MicAudioProcessor();
    micProcessorRef.current = processor;
    return processor.process(rawStream);
  }, []);

  // Keep refs in sync with state
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    screenStreamRef.current = screenStream;
  }, [screenStream]);

  const detectSpeaking = useCallback(() => {
    if (!analyserRef.current) return;

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(dataArray);

    const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    const isSpeaking = average > 20;

    setMediaState((prev) => {
      if (prev.isSpeaking !== isSpeaking) {
        return { ...prev, isSpeaking };
      }
      return prev;
    });

    animationFrameRef.current = requestAnimationFrame(detectSpeaking);
  }, []);

  const setupAudioAnalyser = useCallback(
    (stream: MediaStream) => {
      try {
        // Close existing audio context to avoid overlaps and resource leaks
        if (audioContextRef.current) {
          audioContextRef.current.close().catch(() => {});
        }
        
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        analyserRef.current = audioContextRef.current.createAnalyser();
        const source = audioContextRef.current.createMediaStreamSource(stream);
        source.connect(analyserRef.current);
        analyserRef.current.fftSize = 256;
        detectSpeaking();
      } catch (err) {
        console.error("Failed to setup audio analyser:", err);
      }
    },
    [detectSpeaking]
  );

  const initializeMedia = useCallback(async (options?: { startWithVideo?: boolean; startWithAudio?: boolean }) => {
    setIsInitializing(true);
    setError(null);

    try {
      // Stop any existing stream first to release camera
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
        setLocalStream(null);
      }
      micProcessorRef.current?.dispose();
      micProcessorRef.current = null;

      // Small delay to ensure camera is released
      await new Promise(resolve => setTimeout(resolve, 100));

      // Apply initial video/audio state (default true when not specified, e.g. when user clicks camera in lobby)
      const startWithVideo = options?.startWithVideo ?? true;
      const startWithAudio = options?.startWithAudio ?? true;

      // If user wants to start with camera/mic off, do NOT acquire those devices yet
      // (prevents camera indicator from turning on before user explicitly enables it)
      const shouldAcquireVideo = startWithVideo;
      const shouldAcquireAudio = startWithAudio;

      let stream: MediaStream;
      if (!shouldAcquireVideo && !shouldAcquireAudio) {
        stream = new MediaStream();
      } else {
        const raw = await navigator.mediaDevices.getUserMedia({
          video: shouldAcquireVideo ? videoConstraints() : false,
          audio: shouldAcquireAudio ? buildMicConstraints() : false,
        });
        stream = shouldAcquireAudio ? finalizeLocalStream(raw) : raw;
      }

      // Ensure tracks reflect requested start state (extra safety)
      stream.getVideoTracks().forEach((t) => { t.enabled = startWithVideo; });
      stream.getAudioTracks().forEach((t) => { t.enabled = startWithAudio; });

      localStreamRef.current = stream;
      setLocalStream(stream);
      setMediaState({
        isVideoOn: startWithVideo,
        isAudioOn: startWithAudio,
        isScreenSharing: false,
        isSpeaking: false,
      });

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      if (startWithAudio && stream.getAudioTracks().length > 0) {
        setupAudioAnalyser(stream);
      }
    } catch (err: any) {
      console.error("Failed to get media:", err);
      let errorMessage = "Failed to access camera and microphone.";
      if (err.name === "NotAllowedError") {
        errorMessage = "Camera and microphone access denied. Please allow access to use video calling.";
      } else if (err.name === "NotFoundError") {
        errorMessage = "No camera or microphone found. Please connect a device.";
      } else if (err.name === "NotReadableError") {
        errorMessage = "Camera is in use by another application. Please close other apps using the camera.";
      }
      setError(errorMessage);
      throw new Error(errorMessage); // Re-throw so caller can catch
    } finally {
      setIsInitializing(false);
    }
  }, [setupAudioAnalyser, finalizeLocalStream]);

  const toggleVideo = useCallback(async () => {
    if (!localStreamRef.current) {
      await initializeMedia();
      return;
    }

    const videoTracks = localStreamRef.current.getVideoTracks();
    const currentlyOn = videoTracks.length > 0 && videoTracks[0].enabled && videoTracks[0].readyState === "live";

    if (currentlyOn) {
      // Turn video OFF: stop the track so the camera is released (light goes off)
      videoTracks.forEach((track) => track.stop());
      setMediaState((prev) => ({ ...prev, isVideoOn: false }));
      return;
    }

    // Turn video ON
    const hasLiveVideo = videoTracks.length > 0 && videoTracks[0].readyState === "live";
    if (hasLiveVideo) {
      videoTracks.forEach((track) => { track.enabled = true; });
      setMediaState((prev) => ({ ...prev, isVideoOn: true }));
      return;
    }

    // No live video track (was stopped earlier): re-acquire camera
    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints(),
        audio: false,
      });
      const newVideoTrack = videoStream.getVideoTracks()[0];
      const current = localStreamRef.current;
      const combined = new MediaStream([
        ...current.getAudioTracks(),
        newVideoTrack,
      ]);
      localStreamRef.current = combined;
      setLocalStream(combined);
      setMediaState((prev) => ({ ...prev, isVideoOn: true }));
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = combined;
      }
    } catch (err: any) {
      console.error("Failed to re-acquire camera:", err);
      setError("Failed to turn camera on. Please check permissions.");
    }
  }, [initializeMedia]);

  const toggleAudio = useCallback(async () => {
    if (!localStreamRef.current) {
      await initializeMedia({ startWithAudio: true, startWithVideo: false });
      return;
    }

    const audioTracks = localStreamRef.current.getAudioTracks();
    const hasLiveAudio = audioTracks.length > 0 && audioTracks[0].readyState === "live";

    if (hasLiveAudio) {
      const currentlyEnabled = audioTracks[0].enabled;
      audioTracks.forEach((track) => {
        track.enabled = !currentlyEnabled;
      });
      setMediaState((prev) => ({ ...prev, isAudioOn: !currentlyEnabled }));
      return;
    }

    // No live audio track (joined with mic off or disabled earlier): re-acquire microphone
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: buildMicConstraints(),
        video: false,
      });
      
      const newAudioTrack = audioStream.getAudioTracks()[0];
      const current = localStreamRef.current;
      const combined = finalizeLocalStream(
        new MediaStream([...current.getVideoTracks(), newAudioTrack])
      );
      
      localStreamRef.current = combined;
      setLocalStream(combined);
      setMediaState((prev) => ({ ...prev, isAudioOn: true }));
      
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = combined;
      }
      
      setupAudioAnalyser(combined);
    } catch (err: any) {
      console.error("[useMediaStream] Failed to re-acquire microphone:", err);
      setError("Failed to turn microphone on. Please check permissions.");
    }
  }, [initializeMedia, setupAudioAnalyser, finalizeLocalStream]);

  const startScreenShare = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920, max: 1920 },
          height: { ideal: 1080, max: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: true,
      });

      screenStreamRef.current = stream;
      setScreenStream(stream);
      setMediaState((prev) => ({ ...prev, isScreenSharing: true }));

      if (screenShareRef.current) {
        screenShareRef.current.srcObject = stream;
      }

      // Handle when user stops sharing via browser UI
      stream.getVideoTracks()[0].onended = () => {
        screenStreamRef.current = null;
        setScreenStream(null);
        setMediaState((prev) => ({ ...prev, isScreenSharing: false }));
      };
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Failed to share screen:", err);
        setError("Failed to share screen. Please try again.");
      }
    }
  }, []);

  const stopScreenShare = useCallback(() => {
    const active = screenStreamRef.current;
    if (active) {
      active.getTracks().forEach((track) => track.stop());
    }
    screenStreamRef.current = null;
    // Always clear state (ref can be null while React state is still stale)
    setScreenStream((current) => {
      current?.getTracks().forEach((track) => {
        if (track.readyState === "live") track.stop();
      });
      return null;
    });
    setMediaState((prev) => ({ ...prev, isScreenSharing: false }));
  }, []);

  const switchDevice = useCallback(async (type: "video" | "audio", deviceId: string) => {
    try {
      const existing = JSON.parse(localStorage.getItem("meetingSettings") || "{}");
      localStorage.setItem(
        "meetingSettings",
        JSON.stringify({
          ...existing,
          [type === "video" ? "camera" : "mic"]: deviceId,
        })
      );
    } catch {
      localStorage.setItem(
        "meetingSettings",
        JSON.stringify({ [type === "video" ? "camera" : "mic"]: deviceId })
      );
    }

    if (!localStreamRef.current) return;

    if (type === "video") {
      const videoTracks = localStreamRef.current.getVideoTracks();
      const wasOn =
        videoTracks.length > 0 && videoTracks[0].enabled && videoTracks[0].readyState === "live";
      videoTracks.forEach((t) => t.stop());
      if (!wasOn) return;

      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints(deviceId),
        audio: false,
      });
      const newTrack = videoStream.getVideoTracks()[0];
      const combined = new MediaStream([...localStreamRef.current.getAudioTracks(), newTrack]);
      localStreamRef.current = combined;
      setLocalStream(combined);
      if (localVideoRef.current) localVideoRef.current.srcObject = combined;
      return;
    }

    const audioTracks = localStreamRef.current.getAudioTracks();
    const wasOn =
      audioTracks.length > 0 && audioTracks[0].enabled && audioTracks[0].readyState === "live";
    audioTracks.forEach((t) => t.stop());
    if (!wasOn) return;

    const audioStream = await navigator.mediaDevices.getUserMedia({
      audio: buildMicConstraints(deviceId),
      video: false,
    });
    const newTrack = audioStream.getAudioTracks()[0];
    const combined = finalizeLocalStream(
      new MediaStream([...localStreamRef.current.getVideoTracks(), newTrack])
    );
    localStreamRef.current = combined;
    setLocalStream(combined);
    if (localVideoRef.current) localVideoRef.current.srcObject = combined;
    setupAudioAnalyser(combined);
  }, [setupAudioAnalyser, finalizeLocalStream]);

  const stopAllMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
    }

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }

    micProcessorRef.current?.dispose();
    micProcessorRef.current = null;

    setMediaState({
      isVideoOn: false,
      isAudioOn: false,
      isScreenSharing: false,
      isSpeaking: false,
    });
  }, []);

  // Cleanup on unmount - use refs to avoid stale closures
  useEffect(() => {
    return registerMicAudioResume(() => {
      micProcessorRef.current?.resume();
      if (audioContextRef.current?.state === "suspended") {
        void audioContextRef.current.resume().catch(() => {});
      }
      audioLevelAnalyzer.resume();
    });
  }, []);

  useEffect(() => {
    return () => {
      // Stop local stream tracks
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
        localStreamRef.current = null;
      }

      // Stop screen stream tracks
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => {
          track.stop();
        });
        screenStreamRef.current = null;
      }

      // Cancel animation frame
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }

      // Close audio context
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }

      micProcessorRef.current?.dispose();
      micProcessorRef.current = null;
    };
  }, []);

  return {
    localVideoRef,
    screenShareRef,
    stream: localStream,
    localStream,
    screenStream,
    mediaState,
    isVideoEnabled: mediaState.isVideoOn,
    isAudioEnabled: mediaState.isAudioOn,
    isScreenSharing: mediaState.isScreenSharing,
    isSpeaking: mediaState.isSpeaking,
    error,
    isLoading: isInitializing,
    isInitializing,
    toggleVideo,
    toggleAudio,
    startScreenShare,
    stopScreenShare,
    initializeMedia,
    stopAllStreams: stopAllMedia,
    stopAllMedia,
    switchDevice,
  };
}
