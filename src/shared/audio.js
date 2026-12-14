import { EVENTS } from "./data.js";

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.muted = false;
  }

  get enabled() {
    return !this.muted;
  }

  set enabled(val) {
    this.muted = !val;
  }

  init() {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuf) {
      const sr = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, sr, sr);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < sr; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggle() {
    this.muted = !this.muted;
    if (!this.muted) this.playCoin(2);
    return !this.muted;
  }

  semiFreq(baseHz, semitones = 0) {
    return baseHz * Math.pow(2, semitones / 12);
  }

  playTone(baseFreq, semitones = 0, type = "sine", vol = 0.1, dur = 0.1, delay = 0, slideTo = null) {
    if (this.muted) return;
    try {
      const c = this.init();
      if (!c) return;
      const freq = Math.max(20, this.semiFreq(baseFreq, semitones));
      const t0 = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (_) {}
  }

  tone(freq, dur = 0.06, type = "triangle", vol = 0.03, endFreqOrDelay = null, maybeDelay = 0) {
    // Supports both core.js (freq, dur, type, vol, endFreq, delay) and VB (freq, dur, type, vol, delay, slideTo)
    if (this.muted) return;
    let delay = 0;
    let slideTo = null;
    if (typeof endFreqOrDelay === "number" && endFreqOrDelay > 10) {
      slideTo = endFreqOrDelay;
      delay = maybeDelay || 0;
    } else if (typeof endFreqOrDelay === "number") {
      delay = endFreqOrDelay;
      slideTo = maybeDelay > 10 ? maybeDelay : null;
    }
    this.playTone(freq, 0, type, vol, dur, delay, slideTo);
  }

  noiseBurst(dur = 0.12, vol = 0.12, highpass = 1200, delay = 0, filterType = "bandpass", endFreq = null) {
    if (this.muted) return;
    try {
      const c = this.init();
      if (!c) return;
      const sr = c.sampleRate;
      const buf = c.createBuffer(1, Math.max(1, Math.floor(sr * dur)), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const src = c.createBufferSource();
      src.buffer = buf;

      const filter = c.createBiquadFilter();
      filter.type = filterType;
      const t0 = c.currentTime + delay;
      filter.frequency.setValueAtTime(highpass, t0);
      if (endFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      }

      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.01);
    } catch (_) {}
  }

  noise(filterType = "bandpass", freq = 1000, endFreq = null, dur = 0.16, vol = 0.04) {
    this.noiseBurst(dur, vol, freq, 0, filterType, endFreq);
  }

  playKillChime(combo = 0) {
    const semitones = Math.min(combo, 12);
    this.playTone(420, semitones, "sine", 0.045, 0.08);
    this.playTone(630, semitones, "triangle", 0.03, 0.1, 0.025);
  }

  playChainTick(chainCount = 1) {
    if (this.muted) return;
    // Escalating pentatonic steps upward as chain climbs
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
    const idx = Math.max(0, Math.min(scale.length - 1, chainCount - 1));
    const semi = scale[idx];
    this.playTone(392, semi, "sine", 0.055, 0.09);
    this.playTone(588, semi, "triangle", 0.035, 0.11, 0.02);

    // x5+ bass impact layer
    if (chainCount >= 5) {
      this.playTone(95, 0, "sine", 0.15, 0.14, 0, 42);
    }
    // x10+ euphoric chord swell
    if (chainCount >= 10) {
      this.playTone(523.25, 0, "sine", 0.06, 0.34, 0.01);
      this.playTone(659.25, 0, "triangle", 0.055, 0.36, 0.03);
      this.playTone(783.99, 0, "sine", 0.055, 0.4, 0.05);
      this.playTone(1046.5, 0, "sine", 0.045, 0.44, 0.07);
    }
  }

  playVaalTension() {
    if (this.muted) return;
    this.playTone(58, 0, "sawtooth", 0.14, 0.58, 0, 148);
    this.playTone(87, 0, "triangle", 0.08, 0.56, 0.05, 220);
    this.noiseBurst(0.55, 0.06, 380, 0.02, "bandpass", 1800);
  }

  playGlassShatter() {
    if (this.muted) return;
    this.noiseBurst(0.24, 0.22, 4400, 0, "highpass", 1100);
    this.playTone(1480, 0, "sawtooth", 0.09, 0.08, 0, 420);
    this.playTone(980, 0, "triangle", 0.08, 0.12, 0.03, 210);
    this.playVaal(true);
  }

  playCardSelect() {
    if (this.muted) return;
    this.playTone(540, 0, "triangle", 0.045, 0.045, 0, 860);
    this.noiseBurst(0.03, 0.03, 2600, 0, "highpass");
  }

  playCardCast(element = "ARCANE") {
    if (this.muted) return;
    const el = String(element || "").toUpperCase();
    if (el === "LIGHTNING") {
      this.playTone(680, 0, "sawtooth", 0.05, 0.09, 0, 1280);
      this.noiseBurst(0.07, 0.06, 3200, 0.01, "highpass");
    } else if (el === "FIRE") {
      this.playTone(190, 0, "sawtooth", 0.07, 0.14, 0, 95);
      this.noiseBurst(0.14, 0.07, 900, 0, "lowpass", 320);
    } else if (el === "WATER") {
      this.playTone(340, 0, "sine", 0.06, 0.12, 0, 620);
      this.noiseBurst(0.12, 0.045, 1100, 0, "bandpass", 2100);
    } else if (el === "OIL") {
      this.playTone(170, 0, "triangle", 0.06, 0.13, 0, 260);
      this.noiseBurst(0.11, 0.04, 600, 0, "lowpass", 200);
    } else if (el === "CAPTURE") {
      this.playTone(520, 0, "sine", 0.06, 0.1, 0, 920);
      this.playTone(780, 0, "triangle", 0.05, 0.12, 0.05, 1180);
    } else {
      this.playTone(360, 0, "triangle", 0.055, 0.09, 0, 560);
    }
  }

  playHitImpact(heavy = false) {
    if (this.muted) return;
    this.playTone(heavy ? 115 : 145, 0, "sine", heavy ? 0.16 : 0.09, heavy ? 0.15 : 0.09, 0, 38);
    this.noiseBurst(heavy ? 0.1 : 0.055, heavy ? 0.11 : 0.05, heavy ? 1400 : 1800, 0, "bandpass", 380);
  }

  playWaveFinale(isBoss = false) {
    if (this.muted) return;
    if (isBoss) {
      this.playTone(85, 0, "sine", 0.28, 0.45, 0, 32);
      const chord = [392, 493.88, 587.33, 783.99, 987.77, 1174.66];
      chord.forEach((f, idx) => {
        this.playTone(f, 0, idx % 2 ? "triangle" : "sine", 0.11, 0.55, idx * 0.045);
      });
    } else {
      this.playTone(392, 0, "triangle", 0.1, 0.2, 0);
      this.playTone(493.88, 0, "sine", 0.1, 0.24, 0.05);
      this.playTone(587.33, 0, "sine", 0.1, 0.28, 0.1);
      this.playTone(783.99, 0, "triangle", 0.11, 0.34, 0.14);
    }
  }

  playBeaconChime() {
    this.playTone(523.25, 0, "triangle", 0.07, 0.16);
    this.playTone(783.99, 0, "sine", 0.07, 0.22, 0.06);
    this.playTone(1046.5, 0, "sine", 0.06, 0.28, 0.12);
  }

  playMergeFanfare(tier = 2, combo = 0) {
    const base = this.semiFreq(261.63, Math.min(combo + tier * 2, 24));
    this.playTone(base, 0, "triangle", 0.14, 0.14);
    this.playTone(base * 1.25, 0, "sine", 0.11, 0.18, 0.04);
    this.playTone(base * 1.5, 0, "sine", 0.11, 0.24, 0.08);
    this.playTone(base * 2.0, 0, "triangle", 0.09, 0.28, 0.12);
    if (tier >= 5) this.playLootBeam(tier);
  }

  playDiceStep(step = 0) {
    this.playTone(300, step, "triangle", 0.09, 0.06);
  }

  playCoin(combo = 0) {
    const semi = Math.min(combo, 12);
    this.playTone(987.77, semi, "sine", 0.09, 0.08);
    this.playTone(987.77 * 1.5, semi, "triangle", 0.07, 0.14, 0.045);
  }

  playTapChest(step = 1, upgraded = false) {
    const f = this.semiFreq(220, step * 2);
    this.playTone(95, 0, "sine", 0.2, 0.12, 0, 42);
    this.playTone(f, 0, upgraded ? "sawtooth" : "triangle", upgraded ? 0.13 : 0.09, 0.15);
    if (upgraded) {
      this.playTone(f * 1.5, 0, "sine", 0.15, 0.22, 0.05);
      this.noiseBurst(0.1, 0.09, 2600, 0.03);
    }
  }

  playLootBeam(tier = 3) {
    if (tier <= 1) {
      this.playTone(440, 0, "sine", 0.06, 0.07);
    } else if (tier === 2) {
      this.playTone(587.33, 0, "triangle", 0.1, 0.16);
      this.playTone(880, 0, "sine", 0.08, 0.2, 0.04);
    } else if (tier === 3) {
      this.playTone(523.25, 0, "triangle", 0.12, 0.2);
      this.playTone(659.25, 0, "sine", 0.11, 0.24, 0.05);
      this.playTone(783.99, 0, "sine", 0.1, 0.3, 0.1);
    } else if (tier === 4) {
      this.playTone(110, 0, "sine", 0.2, 0.25, 0, 45);
      this.playTone(440, 0, "sawtooth", 0.08, 0.35);
      this.playTone(659.25, 0, "triangle", 0.12, 0.4, 0.05);
      this.playTone(880, 0, "sine", 0.12, 0.45, 0.1);
    } else if (tier === 5) {
      this.playTone(100, 0, "sine", 0.3, 0.42, 0, 32);
      this.noiseBurst(0.18, 0.14, 3200, 0);
      this.playTone(1046.5, 0, "sine", 0.18, 0.75, 0.02);
      this.playTone(1053.0, 0, "triangle", 0.12, 0.75, 0.02);
      this.playTone(1567.98, 0, "sine", 0.15, 0.85, 0.06);
      this.playTone(2093.0, 0, "sine", 0.11, 0.95, 0.1);
    } else {
      this.playTone(90, 0, "sine", 0.35, 0.6, 0, 26);
      this.noiseBurst(0.28, 0.18, 3800, 0);
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0];
      notes.forEach((n, idx) => {
        this.playTone(n, 0, idx % 2 ? "triangle" : "sine", 0.14, 0.9, idx * 0.045);
      });
    }
  }

  playVaal(bricked = false) {
    this.playTone(120, 0, "sawtooth", 0.16, 0.3, 0, bricked ? 35 : 240);
    this.noiseBurst(0.16, 0.14, bricked ? 700 : 2800, 0.02);
    if (!bricked) {
      this.playTone(880, 0, "sine", 0.16, 0.4, 0.06);
      this.playTone(1318.5, 0, "sine", 0.14, 0.5, 0.12);
    }
  }

  playPiggyBreak() {
    this.playTone(130, 0, "sine", 0.28, 0.3, 0, 45);
    this.noiseBurst(0.2, 0.16, 2200, 0);
    for (let i = 0; i < 8; i++) {
      this.playTone(784, i * 2, "sine", 0.11, 0.18, i * 0.05);
    }
  }

  reaction(type) {
    if (type === "splash_water") {
      this.noise("bandpass", 900, 2000, 0.18, 0.04);
      this.tone(380, 0.09, "sine", 0.025, 680);
    } else if (type === "transmute_oil") {
      this.noise("lowpass", 650, 220, 0.2, 0.04);
      this.tone(190, 0.12, "sine", 0.03, 300);
    } else if (type === "ignite_pool") {
      this.noise("lowpass", 1400, 250, 0.28, 0.05);
      this.tone(130, 0.22, "sawtooth", 0.035, 55);
    } else if (type === "shock_pool") {
      this.tone(960, 0.12, "sawtooth", 0.035, 260);
      this.noise("highpass", 3000, null, 0.1, 0.04);
    } else if (type === "overload") {
      this.tone(150, 0.32, "sine", 0.06, 40);
      this.noise("bandpass", 1100, 180, 0.28, 0.055);
    } else if (type === "steam") {
      this.noise("highpass", 2800, null, 0.12, 0.02);
    }
  }

  bind(bus, shakeFn) {
    if (!bus) return;
    bus.on(EVENTS.ON_HIT, p => {
      this.tone(p.isChain ? 330 : 185 + Math.random() * 55, 0.045, p.isChain ? "sawtooth" : "triangle", 0.02);
      if (p.isChain) shakeFn?.(0.07, 2.5);
    });
    bus.on(EVENTS.ON_KILL, () => this.playKillChime(0));
    bus.on(EVENTS.ON_HARVEST, () => this.tone(560, 0.08, "sine", 0.035));
    bus.on(EVENTS.ON_ALLY_CAST, () => this.tone(640, 0.09, "triangle", 0.03));
    bus.on(EVENTS.ON_CRAFT, () => this.tone(740, 0.11, "sine", 0.04));
    bus.on("ELEM_REACTION", p => this.reaction(p.type));
  }
}

export const audio = new AudioEngine();

export const playTone = (...args) => audio.playTone(...args);
export const playKillChime = (...args) => audio.playKillChime(...args);
export const playBeaconChime = (...args) => audio.playBeaconChime(...args);
export const playMergeFanfare = (...args) => audio.playMergeFanfare(...args);
export const playLootBeam = (...args) => audio.playLootBeam(...args);
export const playTapChest = (...args) => audio.playTapChest(...args);
export const playVaal = (...args) => audio.playVaal(...args);
export const playPiggyBreak = (...args) => audio.playPiggyBreak(...args);
export const noiseBurst = (...args) => audio.noiseBurst(...args);
export const setMuted = (muted) => audio.setMuted(muted);