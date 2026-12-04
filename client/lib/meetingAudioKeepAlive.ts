/**
 * Keeps meeting remote audio playing after tab switches / window blur.
 * Browsers often pause `<audio>` and suspend AudioContext in background tabs.
 */

type ResumeHandler = () => void;

const micResumeHandlers = new Set<ResumeHandler>();

export function registerMicAudioResume(handler: ResumeHandler): () => void {
  micResumeHandlers.add(handler);
  return () => micResumeHandlers.delete(handler);
}

function resumeRemoteAudioElements() {
  document.querySelectorAll("audio[data-meet-audio]").forEach((node) => {
    const el = node as HTMLAudioElement;
    if (el.srcObject) void el.play().catch(() => {});
  });
}

function resumeMicProcessors() {
  micResumeHandlers.forEach((handler) => {
    try {
      handler();
    } catch {
      /* ignore */
    }
  });
}

function resumeMeetingAudio() {
  resumeMicProcessors();
  resumeRemoteAudioElements();
}

let started = false;

export function startMeetingAudioKeepAlive(): () => void {
  if (started) return () => {};
  started = true;

  const onVisible = () => {
    if (!document.hidden) resumeMeetingAudio();
  };

  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", resumeMeetingAudio);

  return () => {
    started = false;
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", resumeMeetingAudio);
  };
}
