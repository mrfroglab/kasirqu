// Client-side Web Audio API beep utility for barcode scanning feedback.

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedAudioContext) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === "suspended") {
      void sharedAudioContext.resume().catch(() => {});
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  durationMs: number,
  startOffsetSec = 0,
  type: OscillatorType = "triangle",
  volume = 0.22
): void {
  const startTime = ctx.currentTime + startOffsetSec;
  const durationSec = durationMs / 1000;

  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startTime);

  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.exponentialRampToValueAtTime(volume, startTime + 0.008);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start(startTime);
  oscillator.stop(startTime + durationSec + 0.01);
}

/**
 * Crisp high-pitched POS beep for a successful scan.
 */
export function playScanSuccessBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 1800, 80, 0, "triangle", 0.24);
  } catch {
    // Ignore audio errors when autoplay/audio hardware is unavailable
  }
}

/**
 * Short double low-pitched beep for scan errors / unknown barcode.
 */
export function playScanErrorBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    playTone(ctx, 320, 90, 0, "sawtooth", 0.16);
    playTone(ctx, 320, 90, 0.13, "sawtooth", 0.16);
  } catch {
    // Ignore audio errors when autoplay/audio hardware is unavailable
  }
}
