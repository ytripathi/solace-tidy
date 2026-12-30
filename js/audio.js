/**
 * Tactile ASMR Foley & Ambient Soundscape Engine (100% Web Audio API)
 * Synthesizes gentle wooden snaps, ceramic chimes, sponge scrubs, running water,
 * leaf rustles, sand raking, pentatonic kalimba notes, and optional Rain/Wind ambience.
 */

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

class SolaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambienceMode = 'off'; // 'off' | 'rain' | 'breeze'
    this.ambienceNodes = null;
    this.lastScrubTime = 0;
    this.noiseBuffer = null;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      // Pink-ish warm noise
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2 + w * 0.02) * 0.6;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  setMuted(val) {
    this.muted = val;
    if (val) this._stopAmbience();
    else if (this.ambienceMode !== 'off') this._startAmbience(this.ambienceMode);
  }

  setAmbience(mode) {
    this.ambienceMode = mode;
    this._stopAmbience();
    if (!this.muted && mode !== 'off') {
      this._startAmbience(mode);
    }
  }

  _stopAmbience() {
    if (this.ambienceNodes) {
      try { this.ambienceNodes.src.stop(); } catch { /* ignore */ }
      try { this.ambienceNodes.gain.disconnect(); } catch { /* ignore */ }
      this.ambienceNodes = null;
    }
  }

  _startAmbience(mode) {
    const ctx = this._ensure();
    if (!ctx || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (mode === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.55;
      gain.gain.value = 0.09;
    } else {
      // Soft breeze
      filter.type = 'lowpass';
      filter.frequency.value = 380;
      gain.gain.value = 0.12;
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.ambienceNodes = { src, filter, gain };
  }

  /** Soft wooden snap when an item settles into its organized home */
  playSnap(stepIndex = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm wooden thock
    const thock = ctx.createOscillator();
    const thockGain = ctx.createGain();
    thock.type = 'triangle';
    thock.frequency.setValueAtTime(195, now);
    thock.frequency.exponentialRampToValueAtTime(92, now + 0.06);
    thockGain.gain.setValueAtTime(0.16, now);
    thockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    thock.connect(thockGain);
    thockGain.connect(ctx.destination);
    thock.start(now);
    thock.stop(now + 0.08);

    // Gentle kalimba harmonic
    const freq = PENTATONIC[stepIndex % PENTATONIC.length];
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(freq, now + 0.02);
    chimeGain.gain.setValueAtTime(0.09, now + 0.02);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    chime.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    chime.start(now + 0.02);
    chime.stop(now + 0.45);
  }

  /** Soft pickup tap */
  playPickup() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Ceramic / glass gentle clink */
  playGlass(idx = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = PENTATONIC[idx % PENTATONIC.length] * 1.5;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  /** Soft filtered scrub / sand rake / water sound (throttled for smooth motion) */
  playTexture(kind = 'scrub') {
    const ctx = this._ensure();
    if (!ctx || !this.noiseBuffer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastScrubTime < 85) return;
    this.lastScrubTime = nowMs;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    if (kind === 'water') {
      filter.type = 'bandpass';
      filter.frequency.value = 1400 + Math.random() * 400;
      filter.Q.value = 1.2;
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (kind === 'sand') {
      filter.type = 'bandpass';
      filter.frequency.value = 720 + Math.random() * 180;
      filter.Q.value = 0.8;
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else {
      // Soft foamy sponge / cloth wipe
      filter.type = 'bandpass';
      filter.frequency.value = 1100 + Math.random() * 300;
      filter.Q.value = 1.6;
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    }

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now, Math.random() * 1.2, 0.16);
  }

  /** Warm resonant completion chord (C major 9 arpeggio) */
  playRoomComplete() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      g.gain.setValueAtTime(0.09, now + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 1.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 1.15);
    });
  }
}

export const audio = new SolaceAudio();
