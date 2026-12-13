const SOUND_MUTE_STORAGE_KEY = 'kheimtna_notif_sounds_muted';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedCtx;
}

export function isNotifSoundsMuted(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === '1';
}

export function setNotifSoundsMutedStorage(muted: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_MUTE_STORAGE_KEY, muted ? '1' : '0');
}

export function unlockWebAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function playTone(
  freq: number,
  durationSec: number,
  delaySec = 0,
  type: OscillatorType = 'sine',
  peakGain = 0.08
): void {
  if (isNotifSoundsMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // ignore Web Audio blocks prior to gesture
  }
}

export function playPmSound(): void {
  playTone(784, 0.14, 0, 'sine', 0.09);
  playTone(1046.5, 0.24, 0.1, 'triangle', 0.08);
}

export function playJoinSound(): void {
  playTone(523.25, 0.12, 0, 'sine', 0.06);
  playTone(659.25, 0.18, 0.09, 'sine', 0.065);
}

export function playLeaveSound(): void {
  playTone(523.25, 0.12, 0, 'sine', 0.055);
  playTone(392.0, 0.2, 0.09, 'sine', 0.055);
}

export function playOwnerEntrySound(): void {
  playTone(587.33, 0.18, 0, 'triangle', 0.09);
  playTone(783.99, 0.18, 0.12, 'triangle', 0.09);
  playTone(1174.66, 0.38, 0.24, 'sine', 0.1);
}
