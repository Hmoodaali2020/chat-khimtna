/**
 * Procedural royalty-free Bedouin desert & tent Web Audio synthesizer.
 * Synthesizes desert wind, camel footsteps, soft camel bells, curtain rustle,
 * and gentle Hijaz-scale Oud ambient notes without any external audio assets.
 */

export type WelcomeStage =
  | 'desert'
  | 'approach'
  | 'arrival'
  | 'dismount'
  | 'curtain'
  | 'interior'
  | 'welcome';

class WelcomeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private stepTimer: number | null = null;
  private musicTimer: number | null = null;
  private enabled = false;
  private currentStage: WelcomeStage = 'desert';
  private curtainPlayed = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.startWindLayer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft brown-pink noise curve for organic wind and footsteps
      data[i] = (lastOut + 0.045 * white) / 1.045;
      lastOut = data[i];
      data[i] *= 2.6;
    }
    return buffer;
  }

  private startWindLayer(ctx: AudioContext): void {
    if (!this.noiseBuffer || !this.masterGain) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 1.6;

    // Slow LFO sweeping desert wind frequency
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.16;

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.masterGain);

    src.start();
    lfo.start();
  }

  public enable(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.enabled = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.65, now, 0.25);
    this.updateStageLoops();
  }

  public disable(): void {
    this.enabled = false;
    this.clearLoops();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.12);
    }
  }

  public setStage(stage: WelcomeStage): void {
    if (this.currentStage === stage) return;
    this.currentStage = stage;

    if (this.ctx && this.windGain) {
      const targetWind = stage === 'interior' || stage === 'welcome' ? 0.04 : stage === 'curtain' ? 0.08 : 0.17;
      this.windGain.gain.setTargetAtTime(targetWind, this.ctx.currentTime, 0.4);
    }

    if (this.enabled && stage === 'curtain' && !this.curtainPlayed) {
      this.curtainPlayed = true;
      this.playCurtainRustle();
    }

    if (this.enabled) {
      this.updateStageLoops();
    }
  }

  public resetCurtainFlag(): void {
    this.curtainPlayed = false;
  }

  private clearLoops(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private updateStageLoops(): void {
    this.clearLoops();
    if (!this.enabled) return;

    // Camel footsteps & soft brass bells during desert approach
    if (this.currentStage === 'approach' || this.currentStage === 'arrival') {
      this.playCamelStepAndBell();
      this.stepTimer = window.setInterval(() => {
        if (!this.enabled) return;
        this.playCamelStepAndBell();
      }, 640);
    } else if (this.currentStage === 'dismount') {
      this.playFootstepOnSand();
      this.stepTimer = window.setInterval(() => {
        if (!this.enabled) return;
        this.playFootstepOnSand();
      }, 480);
    }

    // Gentle heritage Hijaz Oud melody throughout, warmer inside tent
    const intervalMs = this.currentStage === 'interior' || this.currentStage === 'welcome' ? 900 : 1250;
    let stepIndex = 0;
    // D Hijaz scale frequencies (D3, Eb3, F#3, G3, A3, Bb3, C4, D4)
    const phrase = [146.83, 185.0, 220.0, 196.0, 155.56, 185.0, 146.83, 293.66, 233.08, 220.0, 196.0, 185.0];
    this.playOudPluck(phrase[0], 0.12);
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled) return;
      stepIndex = (stepIndex + 1) % phrase.length;
      const vol = this.currentStage === 'interior' || this.currentStage === 'welcome' ? 0.14 : 0.085;
      this.playOudPluck(phrase[stepIndex], vol);
    }, intervalMs);
  }

  private playCamelStepAndBell(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Soft padded hoof thud on sand
    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(78, now);
    thudOsc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    thudGain.gain.setValueAtTime(0.14, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thudOsc.connect(thudGain);
    thudGain.connect(this.masterGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.17);

    // Light sand brush
    const sandSrc = this.ctx.createBufferSource();
    sandSrc.buffer = this.noiseBuffer;
    const sandFilter = this.ctx.createBiquadFilter();
    sandFilter.type = 'highpass';
    sandFilter.frequency.value = 1100;
    const sandGain = this.ctx.createGain();
    sandGain.gain.setValueAtTime(0.04, now);
    sandGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sandSrc.connect(sandFilter);
    sandFilter.connect(sandGain);
    sandGain.connect(this.masterGain);
    sandSrc.start(now, Math.random() * 1.2, 0.2);

    // Subtle brass camel bell chime (~55% of strides)
    if (Math.random() > 0.35) {
      const bellBase = Math.random() > 0.5 ? 1480 : 1760;
      const bellOsc = this.ctx.createOscillator();
      const bellHarm = this.ctx.createOscillator();
      const bellGain = this.ctx.createGain();
      bellOsc.type = 'sine';
      bellHarm.type = 'triangle';
      bellOsc.frequency.setValueAtTime(bellBase, now + 0.04);
      bellHarm.frequency.setValueAtTime(bellBase * 1.5, now + 0.04);
      bellGain.gain.setValueAtTime(0.028, now + 0.04);
      bellGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.55);
      bellOsc.connect(bellGain);
      bellHarm.connect(bellGain);
      bellGain.connect(this.masterGain);
      bellOsc.start(now + 0.04);
      bellHarm.start(now + 0.04);
      bellOsc.stop(now + 0.58);
      bellHarm.stop(now + 0.58);
    }
  }

  private playFootstepOnSand(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 720;
    filter.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, Math.random(), 0.16);
  }

  public playCurtainRustle(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1450, now + 0.45);
    filter.frequency.exponentialRampToValueAtTime(420, now + 1.05);
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now, 0.2, 1.2);
  }

  private playOudPluck(freq: number, peakGain: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 0.9);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);

    const hGain = this.ctx.createGain();
    hGain.gain.value = 0.35;

    osc1.connect(filter);
    osc2.connect(hGain);
    hGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.5);
    osc2.stop(now + 1.5);
  }

  public dispose(): void {
    this.disable();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.windGain = null;
    }
  }
}

export const welcomeSoundEngine = new WelcomeSoundEngine();
