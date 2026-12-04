/**
 * Shared audio level analyzer — one AudioContext + one rAF loop for all meeting tiles.
 */

type LevelListener = (level: number) => void;

type Entry = {
  stream: MediaStream;
  analyser: AnalyserNode;
  source: MediaStreamAudioSourceNode;
  dataArray: Uint8Array;
  listeners: Set<LevelListener>;
};

class AudioLevelAnalyzerService {
  private audioContext: AudioContext | null = null;
  private entries = new Map<string, Entry>();
  private rafId = 0;

  private ensureContext() {
    if (!this.audioContext || this.audioContext.state === "closed") {
      this.audioContext = new AudioContext();
    }
    if (this.audioContext.state === "suspended") {
      void this.audioContext.resume().catch(() => {});
    }
    return this.audioContext;
  }

  private stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private tick = () => {
    for (const entry of this.entries.values()) {
      entry.analyser.getByteFrequencyData(entry.dataArray);
      let sum = 0;
      for (let i = 0; i < entry.dataArray.length; i++) sum += entry.dataArray[i];
      const level = Math.min(1, sum / entry.dataArray.length / 128);
      entry.listeners.forEach((listener) => listener(level));
    }
    if (this.entries.size > 0) {
      this.rafId = requestAnimationFrame(this.tick);
    } else {
      this.rafId = 0;
    }
  };

  private ensureLoop() {
    if (!this.rafId && this.entries.size > 0) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  resume() {
    if (this.audioContext?.state === "suspended") {
      void this.audioContext.resume().catch(() => {});
    }
  }

  private removeEntry(participantId: string) {
    const entry = this.entries.get(participantId);
    if (!entry) return;
    try {
      entry.source.disconnect();
    } catch {
      /* ignore */
    }
    this.entries.delete(participantId);
    if (this.entries.size === 0) {
      this.stopLoop();
      if (this.audioContext && this.audioContext.state !== "closed") {
        void this.audioContext.close().catch(() => {});
      }
      this.audioContext = null;
    }
  }

  register(
    participantId: string,
    stream: MediaStream | null | undefined,
    enabled: boolean,
    listener: LevelListener
  ): () => void {
    this.removeEntry(participantId);
    listener(0);

    if (!enabled || !stream) {
      return () => this.removeEntry(participantId);
    }

    const hasLiveAudio = stream
      .getAudioTracks()
      .some((track) => track.enabled && track.readyState === "live");
    if (!hasLiveAudio) {
      return () => this.removeEntry(participantId);
    }

    try {
      const ctx = this.ensureContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const listeners = new Set<LevelListener>([listener]);
      this.entries.set(participantId, { stream, analyser, source, dataArray, listeners });
      this.ensureLoop();
    } catch {
      listener(0);
    }

    return () => {
      const entry = this.entries.get(participantId);
      if (!entry) return;
      entry.listeners.delete(listener);
      if (entry.listeners.size === 0) {
        this.removeEntry(participantId);
      }
    };
  }
}

export const audioLevelAnalyzer = new AudioLevelAnalyzerService();
