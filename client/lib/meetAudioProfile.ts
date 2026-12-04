/**
 * Kornest Meet — unified Opus audio profile (live SFU + recording).
 *
 * Codec: Opus · 48 kHz · Mono · VBR · DTX off
 * Bitrate target: 96–128 kbps (avg 112 kbps) · min 64 · max 128
 * Frame: 20 ms (Opus default for VoIP)
 * Capture: EC on · NS on · AGC off
 */

export const MEET_AUDIO_PROFILE = {
  codec: "opus" as const,
  sampleRateHz: 48_000,
  channels: "mono" as const,
  bitrateTargetKbps: { min: 96, max: 128 },
  bitrateLimitKbps: { min: 64, max: 128 },
  frameMs: 20,
  vbr: true,
  dtx: false,
  echoCancellation: true,
  noiseSuppression: true,
  /** Off (light AGC still adds room noise on many devices). */
  autoGainControl: false,
} as const;

/** Midpoint of 96–128 kbps target for Opus VBR. */
export const MEET_OPUS_AVERAGE_BPS = 112_000;

/**
 * mediasoup-client produce() codecOptions for microphone audio.
 * Opus RTP is always 2ch in SDP; opusStereo: false keeps capture mono on the wire.
 */
export const MEET_OPUS_PRODUCE_OPTIONS = {
  opusStereo: false,
  opusDtx: MEET_AUDIO_PROFILE.dtx,
  opusFec: true,
  opusMaxPlaybackRate: 48000 as const,
  opusMaxAverageBitrate: MEET_OPUS_AVERAGE_BPS,
};

/** MediaRecorder meeting audio bitrate (within 96–128 kbps). */
export const MEET_RECORDING_AUDIO_BPS = MEET_OPUS_AVERAGE_BPS;
