import { useState, useRef, useCallback } from "react";
import { fixWebmDuration } from "@fix-webm-duration/fix";
import { meetRecordingLog } from "@/lib/meetRecordingLog";
import { MEET_RECORDING_AUDIO_BPS } from "@/lib/meetAudioProfile";

interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  blob: Blob | null;
  error: string | null;
}

export interface MeetingRecordingParticipant {
  stream: MediaStream | null;
  screenStream?: MediaStream | null;
  isVideoOn?: boolean;
  isScreenShare?: boolean;
}

export interface StartMeetingRecordingOptions {
  participants: MeetingRecordingParticipant[];
  screenShareStream?: MediaStream | null;
  layout?: "grid" | "screen-share";
  /** Snapshot at start — used as fallback if getSourceVideos is unavailable. */
  sourceVideos?: HTMLVideoElement[];
  /** Re-query live <video> elements each frame (survives React re-renders). */
  getSourceVideos?: () => HTMLVideoElement[];
}

interface UseRecordingOptions {
  mimeType?: string;
  audioBitsPerSecond?: number;
  videoBitsPerSecond?: number;
}

interface UseRecordingReturn {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  recordedBlob: Blob | null;
  savedRecordings: SavedMeetingRecording[];
  error: string | null;
  startRecording: (input: MediaStream[] | StartMeetingRecordingOptions) => Promise<boolean>;
  stopRecording: () => Promise<SavedMeetingRecording | null>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  downloadRecording: (filename?: string, blobOverride?: Blob | null) => boolean;
  downloadSavedRecording: (recordingId: string, title?: string) => boolean;
  markRecordingSavedLocally: (recordingId: string) => void;
  markRecordingSavedToServer: (
    recordingId: string,
    serverFile: NonNullable<SavedMeetingRecording["serverFile"]>
  ) => void;
  uploadToYouTube: (
    title: string,
    description: string,
    isPrivate?: boolean
  ) => Promise<{ success: boolean; videoId?: string; error?: string }>;
}

type VideoTile = { video: HTMLVideoElement; isScreen: boolean };

type CompositorState = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  videos: HTMLVideoElement[];
  ownsVideos: boolean;
  audioContext: AudioContext | null;
  rafId: number;
  drawIntervalId: ReturnType<typeof setInterval> | null;
  canvasVideoTrack: MediaStreamTrack | null;
  chunkTimerId: ReturnType<typeof setInterval> | null;
  layout: "grid" | "screen-share";
  getSourceVideos?: () => HTMLVideoElement[];
  videoTiles?: VideoTile[];
  useScreenLayout?: boolean;
  drawLoopCleanup?: () => void;
};

async function resumeAudioContext(ctx: AudioContext) {
  if (ctx.state === "suspended") {
    await ctx.resume().catch(() => {});
  }
}

function mixAudioIntoDestination(
  audioContext: AudioContext,
  destination: MediaStreamAudioDestinationNode,
  streams: (MediaStream | null | undefined)[]
) {
  for (const stream of streams) {
    stream?.getAudioTracks().forEach((track) => {
      if (track.readyState !== "live") return;
      try {
        const source = audioContext.createMediaStreamSource(new MediaStream([track]));
        source.connect(destination);
      } catch {
        /* ignore */
      }
    });
  }
}

function cloneLiveTrack(track: MediaStreamTrack | null): MediaStreamTrack | null {
  if (!track || track.readyState !== "live") return null;
  try {
    return track.clone();
  } catch {
    return track;
  }
}

/** Recording encode targets — lower = smaller files, faster uploads. */
const RECORDING_VIDEO_BPS = 1_000_000;
const RECORDING_AUDIO_BPS = MEET_RECORDING_AUDIO_BPS;

function createRecorderForStream(stream: MediaStream, preferredMime: string): MediaRecorder {
  const hasAudio = stream.getAudioTracks().some((t) => t.readyState === "live");
  const videoOnly = toVideoOnlyStream(stream);

  const candidates = hasAudio
    ? [
        { stream, mime: "video/webm;codecs=vp8,opus" },
        { stream, mime: "video/webm;codecs=vp9,opus" },
        { stream, mime: preferredMime },
        { stream, mime: "video/webm" },
        { stream: videoOnly, mime: "video/webm;codecs=vp8" },
        { stream: videoOnly, mime: "video/webm" },
        { stream: videoOnly, mime: "" },
      ]
    : [
        { stream: videoOnly, mime: "video/webm;codecs=vp8" },
        { stream: videoOnly, mime: "video/webm;codecs=vp9" },
        { stream: videoOnly, mime: preferredMime },
        { stream: videoOnly, mime: "video/webm" },
        { stream: videoOnly, mime: "" },
      ];

  for (const { stream: s, mime } of candidates) {
    if (!s.getVideoTracks().length) continue;
    try {
      const bits: MediaRecorderOptions = {
        videoBitsPerSecond: RECORDING_VIDEO_BPS,
        ...(hasAudio && s.getAudioTracks().length ? { audioBitsPerSecond: RECORDING_AUDIO_BPS } : {}),
      };
      if (mime && MediaRecorder.isTypeSupported(mime)) {
        return new MediaRecorder(s, { ...bits, mimeType: mime });
      }
      if (!mime) {
        return new MediaRecorder(s, bits);
      }
    } catch {
      /* try next */
    }
  }
  return new MediaRecorder(videoOnly, { videoBitsPerSecond: RECORDING_VIDEO_BPS });
}

function toVideoOnlyStream(stream: MediaStream): MediaStream {
  return new MediaStream(stream.getVideoTracks());
}

async function patchWebmBlobDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!blob.size || durationMs <= 0 || !blob.type.includes("webm")) return blob;
  try {
    return await fixWebmDuration(blob, durationMs, { logger: false });
  } catch (err) {
    meetRecordingLog.warn("recorder.duration_fix_failed", {
      message: err instanceof Error ? err.message : String(err),
      durationMs,
    });
    return blob;
  }
}

async function attachMeetingAudioMix(
  input: StartMeetingRecordingOptions,
  compositor: CompositorState | null
): Promise<MediaStreamTrack | null> {
  const { participants, screenShareStream } = input;
  const streamSet = new Set<MediaStream>();
  if (screenShareStream) streamSet.add(screenShareStream);
  for (const p of participants) {
    if (p.stream) streamSet.add(p.stream);
    if (p.screenStream) streamSet.add(p.screenStream);
  }

  const hasLiveAudio = [...streamSet].some((s) =>
    s.getAudioTracks().some((t) => t.readyState === "live" && t.enabled)
  );
  if (!hasLiveAudio) return null;

  const audioContext = new AudioContext();
  await resumeAudioContext(audioContext);
  const destination = audioContext.createMediaStreamDestination();
  mixAudioIntoDestination(audioContext, destination, [...streamSet]);

  const audioTrack = destination.stream.getAudioTracks()[0];
  if (!audioTrack) {
    await audioContext.close().catch(() => {});
    return null;
  }

  if (compositor) compositor.audioContext = audioContext;

  meetRecordingLog.info("audio_mix.ready", {
    sourceStreams: streamSet.size,
    trackId: audioTrack.id,
  });
  return audioTrack;
}

async function warmUpRecorderStream(
  stream: MediaStream,
  compositor: CompositorState | null
): Promise<void> {
  const track = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
  if (!track) return;
  for (let i = 0; i < 12; i++) {
    compositor?.canvasVideoTrack &&
      (compositor.canvasVideoTrack as MediaStreamTrack & { requestFrame?: () => void }).requestFrame?.();
    track.requestFrame?.();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
  await new Promise<void>((resolve) => window.setTimeout(resolve, 350));
}

function collectLiveVideos(
  getSourceVideos?: () => HTMLVideoElement[],
  fallback: HTMLVideoElement[] = []
): HTMLVideoElement[] {
  const fromGetter = getSourceVideos?.() ?? [];
  const live = fromGetter.filter(
    (v) =>
      v.isConnected &&
      v.videoWidth > 0 &&
      v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
  );
  if (live.length > 0) return live;
  return fallback.filter(
    (v) =>
      v.isConnected &&
      v.videoWidth > 0 &&
      v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
  );
}

function drawVideoTilesToCanvas(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  videoTiles: VideoTile[],
  useScreenLayout: boolean
) {
  for (const tile of videoTiles) {
    if (tile.video.paused) void tile.video.play().catch(() => {});
  }

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (videoTiles.length === 0) return;

  const stage = useScreenLayout
    ? videoTiles.find((t) => t.isScreen) ?? videoTiles[0]
    : null;
  const sidebar = stage ? videoTiles.filter((t) => t !== stage) : videoTiles;

  if (stage && sidebar.length > 0) {
    ctx.drawImage(stage.video, 0, 0, canvas.width, canvas.height);
    const thumbW = 240;
    const thumbH = 135;
    sidebar.slice(0, 6).forEach((tile, i) => {
      const x = canvas.width - thumbW - 16;
      const y = 16 + i * (thumbH + 8);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x - 2, y - 2, thumbW + 4, thumbH + 4);
      ctx.drawImage(tile.video, x, y, thumbW, thumbH);
    });
  } else if (videoTiles.length === 1) {
    ctx.drawImage(videoTiles[0].video, 0, 0, canvas.width, canvas.height);
  } else {
    const cols = Math.ceil(Math.sqrt(videoTiles.length));
    const rows = Math.ceil(videoTiles.length / cols);
    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;
    videoTiles.forEach((tile, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.drawImage(tile.video, col * cellW, row * cellH, cellW, cellH);
    });
  }
}

/** rAF when tab visible; setInterval when hidden — rAF pauses in background tabs. */
function startBackgroundSafeDrawLoop(
  isActive: () => boolean,
  drawFrame: () => void
): () => void {
  let rafId = 0;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  const stopRaf = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  };
  const stopInterval = () => {
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
  };

  const startRaf = () => {
    stopInterval();
    const loop = () => {
      if (!isActive()) return;
      drawFrame();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
  };

  const startInterval = () => {
    stopRaf();
    intervalId = setInterval(() => {
      if (!isActive()) return;
      drawFrame();
    }, 100);
  };

  const onVisibility = () => {
    if (!isActive()) return;
    if (document.hidden) startInterval();
    else startRaf();
  };

  document.addEventListener("visibilitychange", onVisibility);
  if (document.hidden) startInterval();
  else startRaf();

  return () => {
    stopRaf();
    stopInterval();
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

function drawVideosToCanvas(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  videos: HTMLVideoElement[],
  layout: "grid" | "screen-share"
) {
  for (const video of videos) {
    if (video.paused) void video.play().catch(() => {});
  }

  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (videos.length === 0) return;

  const sorted = [...videos].sort(
    (a, b) => b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight
  );
  const stageVideo = layout === "screen-share" ? sorted[0] : null;
  const sidebarVideos = stageVideo ? sorted.filter((v) => v !== stageVideo) : sorted;

  if (stageVideo && sidebarVideos.length > 0) {
    ctx.drawImage(stageVideo, 0, 0, canvas.width, canvas.height);
    const thumbW = 240;
    const thumbH = 135;
    sidebarVideos.slice(0, 6).forEach((video, i) => {
      const x = canvas.width - thumbW - 16;
      const y = 16 + i * (thumbH + 8);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x - 2, y - 2, thumbW + 4, thumbH + 4);
      ctx.drawImage(video, x, y, thumbW, thumbH);
    });
  } else if (sorted.length === 1) {
    ctx.drawImage(sorted[0], 0, 0, canvas.width, canvas.height);
  } else {
    const cols = Math.ceil(Math.sqrt(sorted.length));
    const rows = Math.ceil(sorted.length / cols);
    const cellW = canvas.width / cols;
    const cellH = canvas.height / rows;
    sorted.forEach((video, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.drawImage(video, col * cellW, row * cellH, cellW, cellH);
    });
  }
}

function getLiveVideoTrack(stream: MediaStream | null | undefined): MediaStreamTrack | null {
  if (!stream) return null;
  const track = stream.getVideoTracks().find((t) => t.readyState === "live" && t.enabled);
  return track ?? null;
}

async function attachVideoTrack(track: MediaStreamTrack): Promise<HTMLVideoElement> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.setAttribute("playsinline", "true");
  video.srcObject = new MediaStream([track]);
  document.body.appendChild(video);
  video.style.cssText =
    "position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
  await video.play().catch(() => {});
  if (video.readyState >= 2 && video.videoWidth > 0) return video;
  await new Promise<void>((resolve) => {
    const done = () => resolve();
    video.addEventListener("loadeddata", done, { once: true });
    video.addEventListener("loadedmetadata", done, { once: true });
    window.setTimeout(done, 2000);
  });
  return video;
}

export interface SavedMeetingRecording {
  id: string;
  blob: Blob;
  durationSeconds: number;
  createdAt: number;
  fileName: string;
  savedLocallyAt?: number;
  serverFile?: {
    fileId: string;
    url: string;
    name: string;
    sizeBytes: number;
  };
}

function buildRecordingFileName(title?: string) {
  const safeTitle = (title || "meeting-recording")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
  return `${safeTitle}-${new Date().toISOString().slice(0, 10)}.webm`;
}

function triggerBrowserDownload(blob: Blob, filename: string): boolean {
  if (!blob.size) return false;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 250);
  return true;
}

function isMeetingRecordingOptions(
  input: MediaStream[] | StartMeetingRecordingOptions
): input is StartMeetingRecordingOptions {
  return !Array.isArray(input) && "participants" in input;
}

export function useRecording(options: UseRecordingOptions = {}): UseRecordingReturn {
  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    isPaused: false,
    duration: 0,
    blob: null,
    error: null,
  });
  const [savedRecordings, setSavedRecordings] = useState<SavedMeetingRecording[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const durationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const compositorRef = useRef<CompositorState | null>(null);
  const visibilityHandlerRef = useRef<(() => void) | null>(null);
  const trackEndedCleanupRef = useRef<(() => void) | null>(null);
  const recorderChunkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const getMimeType = useCallback(() => {
    // VP8 is more reliable for canvas / screen capture than VP9 in Chrome.
    const types = [
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9,opus",
      "video/webm",
      "video/mp4",
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return "video/webm";
  }, []);

  const cleanupCompositor = useCallback(() => {
    if (visibilityHandlerRef.current) {
      document.removeEventListener("visibilitychange", visibilityHandlerRef.current);
      visibilityHandlerRef.current = null;
    }
    trackEndedCleanupRef.current?.();
    trackEndedCleanupRef.current = null;
    if (recorderChunkTimerRef.current) {
      clearInterval(recorderChunkTimerRef.current);
      recorderChunkTimerRef.current = null;
    }

    const comp = compositorRef.current;
    if (!comp) return;
    comp.drawLoopCleanup?.();
    cancelAnimationFrame(comp.rafId);
    if (comp.drawIntervalId) clearInterval(comp.drawIntervalId);
    if (comp.chunkTimerId) clearInterval(comp.chunkTimerId);
    if (comp.ownsVideos) {
      comp.videos.forEach((v) => {
        v.srcObject = null;
        v.remove();
      });
    }
    comp.canvas.remove();
    comp.audioContext?.close().catch(() => {});
    compositorRef.current = null;
  }, []);

  const buildStreamFromVideoCapture = useCallback(
    async (input: StartMeetingRecordingOptions): Promise<MediaStream | null> => {
      const domVideos = (input.sourceVideos ?? []).filter(
        (v) => v.videoWidth > 0 && v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
      );
      if (domVideos.length === 0) return null;

      const sorted = [...domVideos].sort(
        (a, b) => b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight
      );
      const primary = sorted[0];
      type VideoWithCapture = HTMLVideoElement & {
        captureStream?: (frameRate?: number) => MediaStream;
        mozCaptureStream?: (frameRate?: number) => MediaStream;
      };
      const el = primary as VideoWithCapture;

      try {
        const captured =
          typeof el.captureStream === "function"
            ? el.captureStream(30)
            : typeof el.mozCaptureStream === "function"
              ? el.mozCaptureStream(30)
              : null;

        const videoTrack = captured?.getVideoTracks().find((t) => t.readyState === "live");
        if (videoTrack) {
          meetRecordingLog.info("video_capture.ready", {
            w: primary.videoWidth,
            h: primary.videoHeight,
            trackId: videoTrack.id,
          });
          return new MediaStream([videoTrack]);
        }
      } catch (err) {
        meetRecordingLog.warn("video_capture.failed", {
          message: err instanceof Error ? err.message : String(err),
        });
      }
      return null;
    },
    []
  );

  const buildStreamFromWebRtcTracks = useCallback(
    async (input: StartMeetingRecordingOptions): Promise<MediaStream | null> => {
      const layout = input.layout ?? "grid";
      const { participants, screenShareStream } = input;

      const stageStream =
        screenShareStream ??
        participants.find((p) => p.isScreenShare && getLiveVideoTrack(p.screenStream))
          ?.screenStream ??
        null;
      const stageTrack = getLiveVideoTrack(stageStream);
      const useScreenLayout = layout === "screen-share" && !!stageTrack;

      const videoTiles: VideoTile[] = [];
      const videos: HTMLVideoElement[] = [];

      if (useScreenLayout && stageTrack) {
        const cloned = cloneLiveTrack(stageTrack);
        if (cloned) {
          const el = await attachVideoTrack(cloned);
          videos.push(el);
          videoTiles.push({ video: el, isScreen: true });
        }
      }

      for (const p of participants) {
        if (useScreenLayout && p.screenStream === stageStream) continue;
        const camTrack =
          p.isVideoOn !== false ? cloneLiveTrack(getLiveVideoTrack(p.stream)) : null;
        if (camTrack) {
          const el = await attachVideoTrack(camTrack);
          videos.push(el);
          videoTiles.push({ video: el, isScreen: false });
        }
      }

      if (videoTiles.length === 0) return null;

      // Single WebRTC source: record the cloned track directly (survives tab switches).
      if (videoTiles.length === 1) {
        const src = videoTiles[0].video.srcObject as MediaStream | null;
        const cloned = cloneLiveTrack(src?.getVideoTracks()[0] ?? null);
        if (cloned) {
          meetRecordingLog.info("webrtc_track.direct", {
            trackId: cloned.id,
            tabIndependent: true,
          });
          compositorRef.current = {
            canvas: document.createElement("canvas"),
            ctx: document.createElement("canvas").getContext("2d")!,
            videos,
            ownsVideos: true,
            audioContext: null,
            rafId: 0,
            drawIntervalId: null,
            canvasVideoTrack: null,
            chunkTimerId: null,
            layout,
            videoTiles,
            useScreenLayout: false,
          };
          return new MediaStream([cloned]);
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = 1920;
      canvas.height = 1080;
      canvas.style.cssText =
        "position:fixed;left:-9999px;top:0;width:1920px;height:1080px;opacity:0;pointer-events:none;";
      document.body.appendChild(canvas);
      const ctx = canvas.getContext("2d")!;
      const canvasStream = canvas.captureStream(30);
      const canvasVideoTrack = canvasStream.getVideoTracks()[0] ?? null;

      meetRecordingLog.info("webrtc_track.composite", {
        tiles: videoTiles.length,
        useScreenLayout,
        tabIndependent: true,
      });

      compositorRef.current = {
        canvas,
        ctx,
        videos,
        ownsVideos: true,
        audioContext: null,
        rafId: 0,
        drawIntervalId: null,
        canvasVideoTrack,
        chunkTimerId: null,
        layout,
        videoTiles,
        useScreenLayout,
      };

      const drawFrame = () => {
        const comp = compositorRef.current;
        if (!comp?.videoTiles) return;
        drawVideoTilesToCanvas(
          comp.ctx,
          comp.canvas,
          comp.videoTiles,
          comp.useScreenLayout ?? false
        );
        const track = comp.canvasVideoTrack as MediaStreamTrack & { requestFrame?: () => void };
        track?.requestFrame?.();
      };

      compositorRef.current.drawLoopCleanup = startBackgroundSafeDrawLoop(
        () => compositorRef.current !== null,
        drawFrame
      );

      return new MediaStream([...canvasStream.getVideoTracks()]);
    },
    []
  );

  const buildStreamFromDomVideos = useCallback(
    async (input: StartMeetingRecordingOptions): Promise<MediaStream | null> => {
      const layout = input.layout ?? "grid";
      const fallbackVideos = (input.sourceVideos ?? []).filter(
        (v) => v.videoWidth > 0 && v.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
      );
      const initialVideos = collectLiveVideos(input.getSourceVideos, fallbackVideos);
      if (initialVideos.length === 0) return null;

      const canvas = document.createElement("canvas");
      canvas.width = 1920;
      canvas.height = 1080;
      canvas.style.cssText =
        "position:fixed;left:-9999px;top:0;width:1920px;height:1080px;opacity:0;pointer-events:none;";
      document.body.appendChild(canvas);
      const ctx = canvas.getContext("2d")!;

      meetRecordingLog.info("dom_video.ready", {
        count: initialVideos.length,
        layout,
        liveRefresh: !!input.getSourceVideos,
        dimensions: initialVideos.map((v) => ({ w: v.videoWidth, h: v.videoHeight })),
      });

      const canvasStream = canvas.captureStream(30);
      const canvasVideoTrack = canvasStream.getVideoTracks()[0] ?? null;

      compositorRef.current = {
        canvas,
        ctx,
        videos: initialVideos,
        ownsVideos: false,
        audioContext: null,
        rafId: 0,
        drawIntervalId: null,
        canvasVideoTrack,
        chunkTimerId: null,
        layout,
        getSourceVideos: input.getSourceVideos,
      };

      const drawFrame = () => {
        if (!compositorRef.current) return;
        const activeVideos = collectLiveVideos(
          compositorRef.current.getSourceVideos,
          compositorRef.current.videos
        );
        if (activeVideos.length > 0) {
          compositorRef.current.videos = activeVideos;
        }
        drawVideosToCanvas(
          ctx,
          canvas,
          compositorRef.current.videos,
          compositorRef.current.layout
        );
        const track = compositorRef.current.canvasVideoTrack as MediaStreamTrack & {
          requestFrame?: () => void;
        };
        track?.requestFrame?.();
      };

      compositorRef.current.drawLoopCleanup = startBackgroundSafeDrawLoop(
        () => compositorRef.current !== null,
        drawFrame
      );

      return new MediaStream([...canvasStream.getVideoTracks()]);
    },
    []
  );

  /** Record a single live video track directly (screen or camera) — cloned, video-only. */
  const buildDirectStream = useCallback(
    async (input: StartMeetingRecordingOptions): Promise<MediaStream | null> => {
      const { participants, screenShareStream, layout = "screen-share" } = input;
      const stageStream =
        screenShareStream ??
        participants.find((p) => p.isScreenShare && getLiveVideoTrack(p.screenStream))
          ?.screenStream ??
        null;

      const tracks: MediaStreamTrack[] = [];
      const stageTrack = cloneLiveTrack(getLiveVideoTrack(stageStream));
      if (stageTrack) tracks.push(stageTrack);

      for (const p of participants) {
        if (p.screenStream === stageStream) continue;
        const cam = cloneLiveTrack(
          p.isVideoOn !== false ? getLiveVideoTrack(p.stream) : null
        );
        if (cam) tracks.push(cam);
      }

      if (tracks.length !== 1) return null;

      meetRecordingLog.info("direct_stream.ready", {
        kind: layout === "screen-share" && stageTrack ? "screen" : "camera",
        videoTrackId: tracks[0].id,
        tabIndependent: true,
      });

      compositorRef.current = {
        canvas: document.createElement("canvas"),
        ctx: document.createElement("canvas").getContext("2d")!,
        videos: [],
        ownsVideos: false,
        audioContext: null,
        rafId: 0,
        drawIntervalId: null,
        canvasVideoTrack: null,
        chunkTimerId: null,
        layout,
      };

      return new MediaStream([tracks[0]]);
    },
    []
  );

  const buildCompositeStream = useCallback(
    async (input: MediaStream[] | StartMeetingRecordingOptions): Promise<MediaStream> => {
      cleanupCompositor();

      if (isMeetingRecordingOptions(input)) {
        const fromWebRtc = await buildStreamFromWebRtcTracks(input);
        if (fromWebRtc) return fromWebRtc;

        const direct = await buildDirectStream(input);
        if (direct) return direct;

        const fromDom = await buildStreamFromDomVideos(input);
        if (fromDom) return fromDom;

        const fromCapture = await buildStreamFromVideoCapture(input);
        if (fromCapture) {
          meetRecordingLog.warn("video_capture.fallback", {
            reason: "webrtc_direct_dom_unavailable",
          });
          return fromCapture;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = 1920;
      canvas.height = 1080;
      canvas.style.cssText =
        "position:fixed;left:-9999px;top:0;width:1920px;height:1080px;opacity:0;pointer-events:none;";
      document.body.appendChild(canvas);
      const ctx = canvas.getContext("2d")!;
      const audioContext = new AudioContext();
      await resumeAudioContext(audioContext);
      const destination = audioContext.createMediaStreamDestination();

      const videos: HTMLVideoElement[] = [];
      const videoTiles: VideoTile[] = [];
      let useScreenLayout = false;

      const addStreamAudio = (stream: MediaStream | null | undefined) => {
        mixAudioIntoDestination(audioContext, destination, [stream]);
      };

      if (isMeetingRecordingOptions(input)) {
        const { participants, screenShareStream, layout = "screen-share" } = input;
        const stageStream =
          screenShareStream ??
          participants.find((p) => p.isScreenShare && getLiveVideoTrack(p.screenStream))
            ?.screenStream ??
          null;
        const stageTrack = getLiveVideoTrack(stageStream);

        if (layout === "screen-share" && stageTrack) {
          useScreenLayout = true;
          const cloned = cloneLiveTrack(stageTrack);
          if (cloned) {
            const stageVideo = await attachVideoTrack(cloned);
            videos.push(stageVideo);
            videoTiles.push({ video: stageVideo, isScreen: true });
          }
          addStreamAudio(stageStream);
        }

        for (const p of participants) {
          if (useScreenLayout && p.screenStream === stageStream) continue;
          const camTrack =
            p.isVideoOn !== false ? cloneLiveTrack(getLiveVideoTrack(p.stream)) : null;
          if (camTrack) {
            const el = await attachVideoTrack(camTrack);
            videos.push(el);
            videoTiles.push({ video: el, isScreen: false });
          }
          addStreamAudio(p.stream);
        }
      } else {
        for (const stream of input) {
          const track = cloneLiveTrack(getLiveVideoTrack(stream));
          if (track) {
            const el = await attachVideoTrack(track);
            videos.push(el);
            videoTiles.push({ video: el, isScreen: false });
          }
          addStreamAudio(stream);
        }
      }

      if (videoTiles.length === 0) {
        cleanupCompositor();
        meetRecordingLog.warn("composite.no_video_tiles");
        throw new Error("No live video tracks available to record");
      }

      meetRecordingLog.info("composite.ready", {
        videoTiles: videoTiles.length,
        layout: isMeetingRecordingOptions(input) ? input.layout ?? "grid" : "streams",
        tabIndependent: true,
        dimensions: videoTiles.map((t) => ({
          w: t.video.videoWidth,
          h: t.video.videoHeight,
          isScreen: t.isScreen,
        })),
      });

      const canvasStream = canvas.captureStream(30);
      const canvasVideoTrack = canvasStream.getVideoTracks()[0] ?? null;

      compositorRef.current = {
        canvas,
        ctx,
        videos,
        ownsVideos: true,
        audioContext,
        rafId: 0,
        drawIntervalId: null,
        canvasVideoTrack,
        chunkTimerId: null,
        layout: isMeetingRecordingOptions(input) ? input.layout ?? "grid" : "grid",
        videoTiles,
        useScreenLayout,
      };

      const drawFrame = () => {
        const comp = compositorRef.current;
        if (!comp?.videoTiles) return;
        drawVideoTilesToCanvas(
          comp.ctx,
          comp.canvas,
          comp.videoTiles,
          comp.useScreenLayout ?? false
        );
        const track = comp.canvasVideoTrack as MediaStreamTrack & { requestFrame?: () => void };
        track?.requestFrame?.();
      };

      compositorRef.current.drawLoopCleanup = startBackgroundSafeDrawLoop(
        () => compositorRef.current !== null,
        drawFrame
      );

      return new MediaStream([...canvasStream.getVideoTracks()]);
    },
    [
      cleanupCompositor,
      buildStreamFromWebRtcTracks,
      buildDirectStream,
      buildStreamFromDomVideos,
      buildStreamFromVideoCapture,
    ]
  );

  const startRecording = useCallback(
    (input: MediaStream[] | StartMeetingRecordingOptions): Promise<boolean> => {
      return (async () => {
        if (mediaRecorderRef.current?.state === "recording") {
          meetRecordingLog.warn("recorder.start_skipped", { reason: "already_recording" });
          return false;
        }
        if (mediaRecorderRef.current?.state !== "inactive") {
          try {
            mediaRecorderRef.current?.stop();
          } catch {
            /* ignore */
          }
          mediaRecorderRef.current = null;
          cleanupCompositor();
        }

        try {
          const baseStream = await buildCompositeStream(input);
          const videoTrack = baseStream.getVideoTracks()[0];
          if (!videoTrack || videoTrack.readyState !== "live") {
            throw new Error("No live video track available to record");
          }

          let streamToRecord = baseStream;
          if (isMeetingRecordingOptions(input)) {
            const audioTrack = await attachMeetingAudioMix(input, compositorRef.current);
            if (audioTrack) {
              streamToRecord = new MediaStream([videoTrack, audioTrack]);
            } else {
              streamToRecord = toVideoOnlyStream(baseStream);
            }
          } else {
            const audioTracks = input
              .flatMap((s) => s.getAudioTracks())
              .filter((t) => t.readyState === "live" && t.enabled);
            streamToRecord =
              audioTracks.length > 0
                ? new MediaStream([videoTrack, ...audioTracks.slice(0, 1)])
                : toVideoOnlyStream(baseStream);
          }

          await warmUpRecorderStream(streamToRecord, compositorRef.current);

          trackEndedCleanupRef.current?.();
          const onTrackEnded = () => {
            meetRecordingLog.warn("recorder.track_ended", {
              elapsedSec: Math.floor((Date.now() - startTimeRef.current) / 1000),
              usedCanvas: !!compositorRef.current?.canvasVideoTrack,
            });
          };
          videoTrack.addEventListener("ended", onTrackEnded);
          trackEndedCleanupRef.current = () =>
            videoTrack.removeEventListener("ended", onTrackEnded);

          if (visibilityHandlerRef.current) {
            document.removeEventListener("visibilitychange", visibilityHandlerRef.current);
          }
          const onVisibilityChange = () => {
            if (document.visibilityState !== "visible") return;
            const videos = compositorRef.current
              ? collectLiveVideos(
                  compositorRef.current.getSourceVideos,
                  compositorRef.current.videos
                )
              : [];
            videos.forEach((v) => void v.play().catch(() => {}));
          };
          visibilityHandlerRef.current = onVisibilityChange;
          document.addEventListener("visibilitychange", onVisibilityChange);

          chunksRef.current = [];
          const mimeType = options.mimeType || getMimeType();
          const recorder = createRecorderForStream(streamToRecord, mimeType);

          recorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
              chunksRef.current.push(event.data);
              if (chunksRef.current.length === 1) {
                meetRecordingLog.info("recorder.first_chunk", { sizeBytes: event.data.size });
              }
            }
          };

          recorder.onstop = () => {
            void (async () => {
              cleanupCompositor();
              const resolvedMime = recorder.mimeType || mimeType;
              const rawBlob = new Blob(chunksRef.current, { type: resolvedMime });
              const durationMs = Math.max(0, Date.now() - startTimeRef.current);
              const blob = await patchWebmBlobDuration(rawBlob, durationMs);
              mediaRecorderRef.current = null;
              setState((prev) => ({
                ...prev,
                isRecording: false,
                isPaused: false,
                blob,
              }));
              if (durationTimerRef.current) clearInterval(durationTimerRef.current);
            })();
          };

          recorder.onerror = (event: Event) => {
            cleanupCompositor();
            const msg = (event as any).error?.message || "Recording failed";
            meetRecordingLog.error("recorder.error", { message: msg });
            setState((prev) => ({ ...prev, error: msg, isRecording: false }));
          };

          recorder.start(1000);
          recorderChunkTimerRef.current = window.setInterval(() => {
            if (recorder.state === "recording" && typeof recorder.requestData === "function") {
              recorder.requestData();
            }
          }, 2000);
          mediaRecorderRef.current = recorder;
          startTimeRef.current = Date.now();
          durationTimerRef.current = setInterval(() => {
            setState((prev) => ({
              ...prev,
              duration: Math.floor((Date.now() - startTimeRef.current) / 1000),
            }));
          }, 1000);

          setState((prev) => ({
            ...prev,
            isRecording: true,
            isPaused: false,
            duration: 0,
            error: null,
            blob: null,
          }));
          meetRecordingLog.info("recorder.started", {
            mimeType: recorder.mimeType || mimeType,
            videoTracks: streamToRecord.getVideoTracks().length,
            audioTracks: streamToRecord.getAudioTracks().length,
            trackState: videoTrack.readyState,
          });
          return true;
        } catch (err: any) {
          cleanupCompositor();
          meetRecordingLog.error("recorder.start_failed", {
            message: err?.message ?? String(err),
          });
          setState((prev) => ({
            ...prev,
            error: err.message || "Failed to start recording",
          }));
          return false;
        }
      })();
    },
    [options, getMimeType, buildCompositeStream, cleanupCompositor]
  );

  const registerSavedRecording = useCallback((blob: Blob, durationSeconds: number, title?: string) => {
    const entry: SavedMeetingRecording = {
      id: crypto.randomUUID(),
      blob,
      durationSeconds,
      createdAt: Date.now(),
      fileName: buildRecordingFileName(title),
    };
    setSavedRecordings((prev) => [entry, ...prev]);
    setState((prev) => ({ ...prev, blob }));
    return entry;
  }, []);

  const stopRecording = useCallback(async (): Promise<SavedMeetingRecording | null> => {
    const durationSeconds = Math.max(
      state.duration,
      Math.floor((Date.now() - startTimeRef.current) / 1000)
    );

    return new Promise((resolve) => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        meetRecordingLog.info("recorder.stopping", { durationSeconds });
        const recorder = mediaRecorderRef.current;

        const finalizeStop = async () => {
          const mimeType = recorder.mimeType || "video/webm";
          const rawBlob = new Blob(chunksRef.current, { type: mimeType });
          cleanupCompositor();
          mediaRecorderRef.current = null;

          const blob = await patchWebmBlobDuration(rawBlob, durationSeconds * 1000);

          setState((prev) => ({
            ...prev,
            isRecording: false,
            isPaused: false,
            blob,
          }));
          if (durationTimerRef.current) clearInterval(durationTimerRef.current);

          if (!blob.size) {
            meetRecordingLog.warn("recorder.empty_blob", {
              durationSeconds,
              chunks: chunksRef.current.length,
              recorderState: recorder.state,
            });
            resolve(null);
            return;
          }
          meetRecordingLog.info("recorder.stopped", {
            durationSeconds,
            sizeBytes: blob.size,
            mimeType,
            chunks: chunksRef.current.length,
          });
          const entry = registerSavedRecording(blob, durationSeconds);
          resolve(entry);
        };

        recorder.onstop = () => {
          void finalizeStop();
        };

        void (async () => {
          if (recorder.state === "recording" && typeof recorder.requestData === "function") {
            recorder.requestData();
            await new Promise((r) => window.setTimeout(r, 200));
            recorder.requestData();
          }
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
          if (durationTimerRef.current) clearInterval(durationTimerRef.current);
        })();
      } else {
        cleanupCompositor();
        mediaRecorderRef.current = null;
        meetRecordingLog.warn("recorder.stop_skipped", { reason: "not_active" });
        resolve(null);
      }
    });
  }, [cleanupCompositor, registerSavedRecording, state.duration]);

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.pause();
      setState((prev) => ({ ...prev, isPaused: true }));
      if (durationTimerRef.current) clearInterval(durationTimerRef.current);
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "paused") {
      mediaRecorderRef.current.resume();
      setState((prev) => ({ ...prev, isPaused: false }));
      const pausedDuration = state.duration;
      startTimeRef.current = Date.now() - pausedDuration * 1000;
      durationTimerRef.current = setInterval(() => {
        setState((prev) => ({
          ...prev,
          duration: Math.floor((Date.now() - startTimeRef.current) / 1000),
        }));
      }, 1000);
    }
  }, [state.duration]);

  const downloadRecording = useCallback(
    (filename = "meeting-recording", blobOverride?: Blob | null) => {
      const blob = blobOverride ?? state.blob;
      if (!blob || !blob.size) return false;
      return triggerBrowserDownload(blob, buildRecordingFileName(filename));
    },
    [state.blob]
  );

  const downloadSavedRecording = useCallback(
    (recordingId: string, title?: string) => {
      const entry = savedRecordings.find((r) => r.id === recordingId);
      if (!entry?.blob.size) return false;
      const saved = triggerBrowserDownload(
        entry.blob,
        title ? buildRecordingFileName(title) : entry.fileName
      );
      if (saved) {
        setSavedRecordings((prev) =>
          prev.map((r) =>
            r.id === recordingId ? { ...r, savedLocallyAt: Date.now() } : r
          )
        );
      }
      return saved;
    },
    [savedRecordings]
  );

  const markRecordingSavedLocally = useCallback((recordingId: string) => {
    setSavedRecordings((prev) =>
      prev.map((r) => (r.id === recordingId ? { ...r, savedLocallyAt: Date.now() } : r))
    );
  }, []);

  const markRecordingSavedToServer = useCallback(
    (recordingId: string, serverFile: NonNullable<SavedMeetingRecording["serverFile"]>) => {
      setSavedRecordings((prev) =>
        prev.map((r) => (r.id === recordingId ? { ...r, serverFile } : r))
      );
    },
    []
  );

  const uploadToYouTube = useCallback(
    async (
      title: string,
      description: string,
      isPrivate = true
    ): Promise<{ success: boolean; videoId?: string; error?: string }> => {
      if (!state.blob) return { success: false, error: "No recording to upload" };
      try {
        const formData = new FormData();
        formData.append("video", state.blob, `${title}.webm`);
        formData.append("title", title);
        formData.append("description", description);
        formData.append("privacy", isPrivate ? "private" : "public");
        const response = await fetch("/api/youtube/upload", {
          method: "POST",
          body: formData,
        });
        if (!response.ok) {
          const error = await response.json();
          return { success: false, error: error.message || "Upload failed" };
        }
        const data = await response.json();
        return { success: true, videoId: data.videoId };
      } catch (err: any) {
        return { success: false, error: err.message || "Upload failed" };
      }
    },
    [state.blob]
  );

  return {
    isRecording: state.isRecording,
    isPaused: state.isPaused,
    duration: state.duration,
    recordedBlob: state.blob,
    savedRecordings,
    error: state.error,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    downloadRecording,
    downloadSavedRecording,
    markRecordingSavedLocally,
    markRecordingSavedToServer,
    uploadToYouTube,
  };
}
