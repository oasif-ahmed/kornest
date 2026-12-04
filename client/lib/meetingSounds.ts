/** Two-note chime when someone joins a meeting (Web Audio — no external file). */
export function playJoinSound() {
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.18, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    gainNode.connect(audioCtx.destination);

    const playNote = (freq: number, start: number, duration: number) => {
      const osc = audioCtx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      osc.connect(gainNode);
      osc.start(start);
      osc.stop(start + duration);
    };

    const start = audioCtx.currentTime;
    if (audioCtx.state === "suspended") {
      void audioCtx.resume().then(() => {
        playNote(523.25, audioCtx.currentTime, 0.12);
        playNote(659.25, audioCtx.currentTime + 0.14, 0.2);
      });
    } else {
      playNote(523.25, start, 0.12);
      playNote(659.25, start + 0.14, 0.2);
    }
  } catch (e) {
    console.warn("Failed to play join sound:", e);
  }
}
