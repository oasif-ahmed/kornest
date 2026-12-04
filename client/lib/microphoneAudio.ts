/**
 * Meeting microphone capture — always uses the same optimized profile.
 * See meetAudioProfile.ts for the full Opus / capture spec.
 */

import { MEET_AUDIO_PROFILE } from "@/lib/meetAudioProfile";

/** Browser capture: EC + NS on, AGC off, mono 48 kHz. */
const OPTIMAL_CAPTURE: MediaTrackConstraints = {
  echoCancellation: { ideal: MEET_AUDIO_PROFILE.echoCancellation },
  noiseSuppression: { ideal: MEET_AUDIO_PROFILE.noiseSuppression },
  autoGainControl: { ideal: MEET_AUDIO_PROFILE.autoGainControl },
  channelCount: { ideal: 1 },
  sampleRate: { ideal: MEET_AUDIO_PROFILE.sampleRateHz },
  sampleSize: { ideal: 16 },
  googEchoCancellation: MEET_AUDIO_PROFILE.echoCancellation,
  googNoiseSuppression: MEET_AUDIO_PROFILE.noiseSuppression,
  googAutoGainControl: MEET_AUDIO_PROFILE.autoGainControl,
  googHighpassFilter: true,
  googTypingNoiseDetection: true,
  voiceIsolation: { ideal: true },
} as MediaTrackConstraints;

export interface MicAudioPrefs {
  noiseSuppression: boolean;
  echoCancellation: boolean;
  autoGainControl: boolean;
}

/** For settings preview only — meetings use MEET_AUDIO_PROFILE. */
export function getMicAudioPrefs(): MicAudioPrefs {
  return {
    noiseSuppression: MEET_AUDIO_PROFILE.noiseSuppression,
    echoCancellation: MEET_AUDIO_PROFILE.echoCancellation,
    autoGainControl: MEET_AUDIO_PROFILE.autoGainControl,
  };
}

function resolveMicDeviceId(deviceId?: string): string | undefined {
  if (deviceId) return deviceId;
  try {
    const parsed = JSON.parse(localStorage.getItem("meetingSettings") || "{}");
    return typeof parsed.mic === "string" ? parsed.mic : undefined;
  } catch {
    return undefined;
  }
}

/** Optimal mic constraints for every meeting join / unmute. */
export function buildMicConstraints(deviceId?: string): MediaTrackConstraints {
  const id = resolveMicDeviceId(deviceId);
  if (id) return { ...OPTIMAL_CAPTURE, deviceId: { exact: id } };
  return { ...OPTIMAL_CAPTURE };
}

/**
 * Web Audio cleanup sent to peers: high-pass → compressor → soft noise gate.
 */
export class MicAudioProcessor {
  private context: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private destination: MediaStreamAudioDestinationNode | null = null;
  private gateGain: GainNode | null = null;
  private gateAnalyser: AnalyserNode | null = null;
  private gateFrame = 0;
  private gateIntervalId: ReturnType<typeof setInterval> | null = null;
  private gateData: Uint8Array | null = null;
  private nodes: AudioNode[] = [];
  private visibilityCleanup: (() => void) | null = null;
  private tabHidden = false;

  process(rawStream: MediaStream): MediaStream {
    this.dispose();

    const rawAudio = rawStream.getAudioTracks()[0];
    if (!rawAudio) return rawStream;

    try {
      this.context = new AudioContext({ sampleRate: MEET_AUDIO_PROFILE.sampleRateHz });
      this.source = this.context.createMediaStreamSource(new MediaStream([rawAudio]));

      const highpass = this.context.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 200;
      highpass.Q.value = 0.85;

      const lowpass = this.context.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 9000;
      lowpass.Q.value = 0.7;

      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -24;
      compressor.knee.value = 14;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.22;

      this.gateGain = this.context.createGain();
      this.gateGain.gain.value = 1;

      this.gateAnalyser = this.context.createAnalyser();
      this.gateAnalyser.fftSize = 512;
      this.gateAnalyser.smoothingTimeConstant = 0.4;
      this.gateData = new Uint8Array(this.gateAnalyser.fftSize);

      this.destination = this.context.createMediaStreamDestination();
      this.destination.channelCount = 1;

      this.source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(compressor);
      compressor.connect(this.gateGain);
      this.gateGain.connect(this.destination);
      compressor.connect(this.gateAnalyser);
      this.nodes = [highpass, lowpass, compressor, this.gateGain, this.gateAnalyser];

      this.runNoiseGate();

      void this.context.resume().catch(() => {});

      const processedAudio = this.destination.stream.getAudioTracks()[0];
      if (!processedAudio) {
        this.dispose();
        return new MediaStream([...rawStream.getVideoTracks(), rawAudio]);
      }

      return new MediaStream([...rawStream.getVideoTracks(), processedAudio]);
    } catch {
      this.dispose();
      return new MediaStream([...rawStream.getVideoTracks(), rawAudio]);
    }
  }

  /** Call when tab becomes visible — resumes Web Audio after browser suspend. */
  resume() {
    if (this.context?.state === "suspended") {
      void this.context.resume().catch(() => {});
    }
    if (this.tabHidden && this.gateGain) {
      this.gateGain.gain.value = 1;
    }
  }

  private runNoiseGate() {
    const gateGain = this.gateGain;
    const analyser = this.gateAnalyser;
    const data = this.gateData;
    if (!gateGain || !analyser || !data) return;

    const threshold = 0.018;
    const floor = 0;
    const openSpeed = 0.28;
    const closeSpeed = 0.12;

    const tick = () => {
      if (!this.gateGain || !this.gateAnalyser || !this.gateData) return;
      if (this.tabHidden) {
        this.gateGain.gain.value = 1;
        return;
      }
      this.gateAnalyser.getByteTimeDomainData(this.gateData as Uint8Array<ArrayBuffer>);
      let sum = 0;
      for (let i = 0; i < this.gateData.length; i++) {
        const sample = (this.gateData[i] - 128) / 128;
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / this.gateData.length);
      const target = rms > threshold ? 1 : floor;
      const current = this.gateGain.gain.value;
      const speed = target > current ? openSpeed : closeSpeed;
      this.gateGain.gain.value = current + (target - current) * speed;
    };

    const stopRaf = () => {
      if (this.gateFrame) cancelAnimationFrame(this.gateFrame);
      this.gateFrame = 0;
    };
    const stopInterval = () => {
      if (this.gateIntervalId) clearInterval(this.gateIntervalId);
      this.gateIntervalId = null;
    };

    const startRaf = () => {
      stopInterval();
      const loop = () => {
        tick();
        this.gateFrame = requestAnimationFrame(loop);
      };
      this.gateFrame = requestAnimationFrame(loop);
    };

    const startInterval = () => {
      stopRaf();
      this.gateIntervalId = setInterval(tick, 100);
    };

    const onVisibility = () => {
      this.tabHidden = document.hidden;
      if (document.hidden) {
        if (this.gateGain) this.gateGain.gain.value = 1;
        startInterval();
      } else {
        this.resume();
        startRaf();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    this.tabHidden = document.hidden;
    if (document.hidden) startInterval();
    else startRaf();

    this.visibilityCleanup = () => {
      stopRaf();
      stopInterval();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }

  dispose() {
    this.visibilityCleanup?.();
    this.visibilityCleanup = null;
    if (this.gateFrame) {
      cancelAnimationFrame(this.gateFrame);
      this.gateFrame = 0;
    }
    if (this.gateIntervalId) {
      clearInterval(this.gateIntervalId);
      this.gateIntervalId = null;
    }
    this.gateGain = null;
    this.gateAnalyser = null;
    this.gateData = null;

    for (const node of this.nodes) {
      try {
        node.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.nodes = [];
    try {
      this.source?.disconnect();
    } catch {
      /* ignore */
    }
    this.source = null;
    this.destination = null;
    if (this.context && this.context.state !== "closed") {
      void this.context.close().catch(() => {});
    }
    this.context = null;
  }
}
