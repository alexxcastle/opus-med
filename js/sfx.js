// Tactile Web Audio UI & Notebook sound synthesizer for Opus Med.
// Zero external audio files — instant response, subtle institutional acoustics.

const MUTE_KEY = 'opusmed-sfx-muted';

class SiteSFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.muted = false;
    this.lastHover = 0;
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch { /* noop */ }
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        const ctx = this.ctx = new AC();
        const master = this.master = ctx.createGain();
        master.gain.value = 0.72;
        master.connect(ctx.destination);

        // Precompute 1.2s of soft sculpted noise (pink-tinted) for realistic paper rustles
        const len = Math.floor(ctx.sampleRate * 1.2);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.950 * b2 + w * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.16) * 1.6));
        }
        this.noiseBuf = buf;
      } catch {
        this.ctx = null;
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(v) {
    this.muted = !!v;
    try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch { /* noop */ }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
  }

  // Helper: short filtered noise burst
  _noise({ t, dur, f0, f1, q = 1.4, gain = 0.12, type = 'bandpass', peak = 0.25 }) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(f1, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * peak);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(flt).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.65);
    src.stop(t + dur + 0.02);
  }

  // Helper: clean tone impulse
  _tone({ t, dur, f0, f1, gain = 0.05, type = 'sine', attack = 0.005 }) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Crisp, realistic paper page turn with subtle Wire-O metallic ring brush
  pageFlip(dir = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const fwd = dir >= 0;

    // 1. Finger lift & initial crisp sheet edge
    this._noise({ t, dur: 0.065, f0: fwd ? 1400 : 1900, f1: fwd ? 2900 : 1200, q: 1.8, gain: 0.085, peak: 0.35 });
    // 2. Main paper arc swoosh
    this._noise({ t: t + 0.032, dur: 0.21, f0: fwd ? 820 : 1350, f1: fwd ? 2450 : 720, q: 1.15, gain: 0.145, peak: 0.30 });
    // 3. Soft settling paper flutter on the stack
    this._noise({ t: t + 0.185, dur: 0.095, f0: 950, f1: 380, q: 1.1, gain: 0.075, type: 'lowpass', peak: 0.18 });
    // 4. Tiny delicate metallic Wire-O ring micro-tick
    this._tone({ t: t + 0.06, dur: 0.038, f0: fwd ? 3600 : 3200, f1: 2700, gain: 0.011, type: 'triangle', attack: 0.002 });
  }

  // Opening the matte-linen hardcover notebook
  bookOpen() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Soft hardcover lift body
    this._tone({ t, dur: 0.11, f0: 145, f1: 86, gain: 0.075, type: 'sine', attack: 0.008 });
    // Crisp linen & first page swoosh
    this._noise({ t: t + 0.018, dur: 0.24, f0: 620, f1: 2150, q: 1.05, gain: 0.155, peak: 0.28 });
    // Subtle metallic ring shift (two tiny harmonics)
    this._tone({ t: t + 0.045, dur: 0.042, f0: 3100, f1: 2400, gain: 0.014, type: 'triangle', attack: 0.002 });
    this._tone({ t: t + 0.095, dur: 0.035, f0: 4100, f1: 3300, gain: 0.010, type: 'triangle', attack: 0.002 });
  }

  // Closing back onto the matte-black hardcover
  bookClose() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Reverse air sweep
    this._noise({ t, dur: 0.16, f0: 1700, f1: 480, q: 1.1, gain: 0.12, peak: 0.35 });
    // Muted soft hardcover thump
    this._tone({ t: t + 0.125, dur: 0.12, f0: 150, f1: 62, gain: 0.11, type: 'sine', attack: 0.004 });
    this._noise({ t: t + 0.12, dur: 0.07, f0: 420, f1: 160, q: 0.8, gain: 0.085, type: 'lowpass', peak: 0.15 });
  }

  // Precision Swiss/clinical mechanical micro-click for buttons & menus
  click() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._tone({ t, dur: 0.026, f0: 1380, f1: 660, gain: 0.042, type: 'triangle', attack: 0.0015 });
    this._noise({ t, dur: 0.018, f0: 2800, f1: 1600, q: 1.6, gain: 0.04, peak: 0.2 });
  }

  // Lighter paper-index tab flick
  tab() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._tone({ t, dur: 0.030, f0: 1720, f1: 1080, gain: 0.036, type: 'sine', attack: 0.002 });
    this._noise({ t, dur: 0.032, f0: 2400, f1: 1500, q: 1.8, gain: 0.045, peak: 0.25 });
  }

  // Clean two-step tactile detent for selecting a case or tool
  select() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._tone({ t, dur: 0.032, f0: 920, f1: 760, gain: 0.038, type: 'triangle', attack: 0.002 });
    this._tone({ t: t + 0.026, dur: 0.048, f0: 1320, f1: 1180, gain: 0.034, type: 'sine', attack: 0.003 });
  }

  // Calm clinical harmonic cue when entering the 3D operating room
  launch() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._tone({ t, dur: 0.22, f0: 523.25, f1: 523.25, gain: 0.046, type: 'sine', attack: 0.012 });
    this._tone({ t: t + 0.075, dur: 0.32, f0: 783.99, f1: 783.99, gain: 0.044, type: 'sine', attack: 0.014 });
  }

  // Soft confirmation chime (form submitted, copied to clipboard)
  success() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._tone({ t, dur: 0.14, f0: 659.25, f1: 659.25, gain: 0.042, type: 'sine', attack: 0.008 });
    this._tone({ t: t + 0.07, dur: 0.16, f0: 880, f1: 880, gain: 0.042, type: 'sine', attack: 0.008 });
    this._tone({ t: t + 0.14, dur: 0.26, f0: 1174.66, f1: 1174.66, gain: 0.038, type: 'sine', attack: 0.01 });
  }

  // Soft muted pulse for validation errors or unavailable items
  error() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._tone({ t, dur: 0.09, f0: 250, f1: 210, gain: 0.055, type: 'triangle', attack: 0.004 });
    this._tone({ t: t + 0.085, dur: 0.12, f0: 195, f1: 165, gain: 0.05, type: 'triangle', attack: 0.004 });
  }

  // Ultra-subtle tactile brush on cover/page-curl hover (throttled)
  hover() {
    const now = performance.now();
    if (now - this.lastHover < 130) return;
    this.lastHover = now;
    const ctx = this.ensure();
    if (!ctx || ctx.state !== 'running') return; // Never force-resume on passive hover
    const t = ctx.currentTime;
    this._noise({ t, dur: 0.024, f0: 2200, f1: 1600, q: 2.0, gain: 0.018, peak: 0.3 });
  }
}

export const sfx = new SiteSFX();
