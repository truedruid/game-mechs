// src/core.js — SimulationBus and procedural WebAudio synthesizer

import { EVENTS, TRAITS, getCreatureAllTraits } from "./data.js";

export class SimulationBus {
  constructor(maxChainDepth = 6) {
    this.listeners = {};
    this.maxChainDepth = maxChainDepth;
    this.currentDepth = 0;
    this.telemetry = [];
    this.cooldowns = new Map();
    this.traitStats = {};
  }

  on(event, fn) {
    (this.listeners[event] ||= []).push(fn);
  }

  clearAll() {
    this.listeners = {};
    this.cooldowns.clear();
    this.traitStats = {};
  }

  log(cls, text) {
    this.telemetry.push({ cls, text });
    if (this.telemetry.length > 80) this.telemetry.shift();
  }

  emit(event, payload = {}) {
    if (this.currentDepth >= this.maxChainDepth) {
      this.log("log-cap", `[CAP] Halted ${event} at depth ${this.maxChainDepth}`);
      return;
    }
    this.currentDepth++;
    try {
      for (const fn of (this.listeners[event] || [])) fn(payload, this);
    } finally {
      this.currentDepth--;
    }
  }

  tickCooldowns(dt) {
    for (const [k, v] of this.cooldowns.entries()) {
      if (v - dt <= 0) this.cooldowns.delete(k);
      else this.cooldowns.set(k, v - dt);
    }
  }

  bindTraits(creatures, getContext) {
    for (const unit of creatures) {
      for (const traitId of getCreatureAllTraits(unit)) {
        const trait = TRAITS[traitId];
        if (!trait) continue;
        for (const trig of trait.triggers) {
          this.on(trig, (payload) => {
            const relevant = trait.globalTrigger ? Boolean(payload.actor) : (payload.actor?.id === unit.id);
            if (!relevant) return;
            const key = `${unit.id}:${traitId}`;
            if ((this.cooldowns.get(key) || 0) > 0) return;
            const ctx = getContext();
            if (trait.icd) this.cooldowns.set(key, trait.icd * (ctx.run ? ctx.run.icdMult : 1));
            const sKey = `${unit.name} (${trait.name})`;
            this.traitStats[sKey] = (this.traitStats[sKey] || 0) + 1;
            this.log("log-trait", `[TRAIT] ${unit.name} → ${trait.name}`);
            trait.execute({ owner: unit, target: payload.target, payload, bus: this, ...ctx });
          });
        }
      }
    }
  }
}

export const AudioFX = (() => {
  let actx = null;
  let noiseBuf = null;

  function ensureCtx() {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
    if (!noiseBuf && actx) {
      const sr = actx.sampleRate;
      noiseBuf = actx.createBuffer(1, sr, sr);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < sr; i++) d[i] = Math.random() * 2 - 1;
    }
    return actx;
  }

  const api = {
    muted: false,
    tone(freq, dur = 0.06, type = "triangle", vol = 0.03, endFreq = null, delay = 0) {
      if (api.muted) return;
      try {
        const c = ensureCtx();
        const t = c.currentTime + delay;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(c.destination);
        o.start(t);
        o.stop(t + dur + 0.01);
      } catch (_) {}
    },
    noise(filterType = "bandpass", freq = 1000, endFreq = null, dur = 0.16, vol = 0.04) {
      if (api.muted) return;
      try {
        const c = ensureCtx();
        const t = c.currentTime;
        const src = c.createBufferSource();
        src.buffer = noiseBuf;
        const flt = c.createBiquadFilter();
        flt.type = filterType;
        flt.frequency.setValueAtTime(freq, t);
        if (endFreq) flt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
        const g = c.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(flt).connect(g).connect(c.destination);
        src.start(t);
        src.stop(t + dur + 0.01);
      } catch (_) {}
    },
    reaction(type) {
      if (type === "splash_water") {
        api.noise("bandpass", 900, 2000, 0.18, 0.04);
        api.tone(380, 0.09, "sine", 0.025, 680);
      } else if (type === "transmute_oil") {
        api.noise("lowpass", 650, 220, 0.2, 0.04);
        api.tone(190, 0.12, "sine", 0.03, 300);
      } else if (type === "ignite_pool") {
        api.noise("lowpass", 1400, 250, 0.28, 0.05);
        api.tone(130, 0.22, "sawtooth", 0.035, 55);
      } else if (type === "shock_pool") {
        api.tone(960, 0.12, "sawtooth", 0.035, 260);
        api.noise("highpass", 3000, null, 0.1, 0.04);
      } else if (type === "overload") {
        api.tone(150, 0.32, "sine", 0.06, 40);
        api.noise("bandpass", 1100, 180, 0.28, 0.055);
      } else if (type === "steam") {
        api.noise("highpass", 2800, null, 0.12, 0.02);
      }
    },
    bind(bus, shakeFn) {
      bus.on(EVENTS.ON_HIT, p => {
        api.tone(p.isChain ? 330 : 185 + Math.random() * 55, 0.045, p.isChain ? "sawtooth" : "triangle", 0.02);
        if (p.isChain) shakeFn?.(0.07, 2.5);
      });
      bus.on(EVENTS.ON_KILL, () => api.tone(420, 0.07, "sine", 0.03));
      bus.on(EVENTS.ON_HARVEST, () => api.tone(560, 0.08, "sine", 0.035));
      bus.on(EVENTS.ON_ALLY_CAST, () => api.tone(640, 0.09, "triangle", 0.03));
      bus.on(EVENTS.ON_CRAFT, () => api.tone(740, 0.11, "sine", 0.04));
      bus.on("ELEM_REACTION", p => api.reaction(p.type));
    }
  };
  return api;
})();