"use client";

/**
 * Procedural Web Audio API sound engine inspired by ancient Persian bronze bowls,
 * desert wind over limestone, ash embers, and astronomical brass gears.
 * Zero external audio files.
 */
class MuseumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private sandGain: GainNode | null = null;
  private sandFilter: BiquadFilterNode | null = null;
  private enabled = false;
  private initialized = false;
  private lastBrushTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private setupGraph(ctx: AudioContext) {
    if (this.initialized) return;
    this.initialized = true;

    const master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 1. Warm ancient harmonic drone (Persian Bayat-style low bed)
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.22;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 340;
    droneFilter.Q.value = 1.4;
    droneFilter.connect(droneGain);
    droneGain.connect(master);
    this.droneGain = droneGain;

    const freqs = [73.42, 110.0, 146.83, 219.5];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = f + (i === 3 ? -0.9 : 0);
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.35 : i === 1 ? 0.24 : i === 2 ? 0.14 : 0.06;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start();
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start();

    // 2. Filtered pink noise channel for desert sand / Persepolis ash whisper
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 1.4;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const sandFilter = ctx.createBiquadFilter();
    sandFilter.type = "bandpass";
    sandFilter.frequency.value = 900;
    sandFilter.Q.value = 0.9;

    const sandGain = ctx.createGain();
    sandGain.gain.value = 0.0;

    noiseSrc.connect(sandFilter);
    sandFilter.connect(sandGain);
    sandGain.connect(master);
    noiseSrc.start();

    this.sandFilter = sandFilter;
    this.sandGain = sandGain;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.setupGraph(ctx);

    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    this.enabled = !this.enabled;
    const now = ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(
        this.enabled ? 0.34 : 0.0,
        now + 0.65
      );
    }

    if (this.enabled) {
      this.playCrystalChime(1.0);
    }
    return this.enabled;
  }

  /**
   * Distinct acoustic timbre per world:
   *  • "sand" (Pasargadae): bright airy desert grain whisper
   *  • "ash" (Persepolis): lower muted smoky ember brush
   */
  public playSandBrush(velocity: number, mode: "sand" | "ash" = "sand") {
    if (!this.enabled || !this.ctx || !this.sandGain || !this.sandFilter) return;
    const now = performance.now();
    if (now - this.lastBrushTime < 55) return;
    this.lastBrushTime = now;

    const clamped = Math.min(1, Math.max(0, velocity));
    const t = this.ctx.currentTime;
    const baseFreq = mode === "ash" ? 420 : 760;
    const span = mode === "ash" ? 860 : 1650;
    this.sandFilter.Q.setTargetAtTime(mode === "ash" ? 1.35 : 0.85, t, 0.08);
    this.sandFilter.frequency.setTargetAtTime(baseFreq + clamped * span, t, 0.07);
    this.sandGain.gain.setTargetAtTime(
      clamped * (mode === "ash" ? 0.19 : 0.15),
      t,
      0.06
    );
    this.sandGain.gain.setTargetAtTime(0.0, t + 0.2, 0.22);
  }

  /**
   * Subtle metallic brass gear detent tick for each of the 6 Astrolabe Gateway scroll steps!
   */
  public playAstrolabeTick(step: number, total: number) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const ratio = Math.max(0, Math.min(1, step / Math.max(1, total)));
    const freq = 220 + ratio * 240;

    // Crisp brass ping
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.14);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);

    // Subtle deep stone click harmonic
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(96 + ratio * 28, t);
    sub.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.16, t + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.2);
  }

  public playTransition() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.9);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.1);

    this.playSandBrush(0.65);
  }

  public playCrystalChime(pitchFactor = 1.0) {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const freqs = [293.66, 440.0, 587.33];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f * pitchFactor * (idx === 1 ? 1.003 : 1);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.085 / (idx + 1), t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6 - idx * 0.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 1.7);
    });
  }

  public playMorphChime() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    this.playCrystalChime(0.84);
    this.playSandBrush(0.85);
  }

  public setDroneMood(stage: number) {
    if (!this.ctx || !this.droneGain) return;
    const target = stage === 3 ? 0.3 : stage === 4 ? 0.25 : 0.2;
    this.droneGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.5);
  }
}

export const museumAudio = new MuseumAudioEngine();
