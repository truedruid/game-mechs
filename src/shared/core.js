// src/shared/core.js — SimulationBus (backed by EventBus) and procedural AudioFX bridge

import { EventBus } from "./bus.js";
import { audio } from "./audio.js";
import { TRAITS, getCreatureAllTraits } from "./data.js";

export class SimulationBus extends EventBus {
  constructor(maxChainDepth = 6) {
    super(maxChainDepth);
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

export const AudioFX = {
  get muted() {
    return audio.muted;
  },
  set muted(val) {
    audio.setMuted(val);
  },
  tone(freq, dur = 0.06, type = "triangle", vol = 0.03, endFreq = null, delay = 0) {
    audio.tone(freq, dur, type, vol, endFreq, delay);
  },
  noise(filterType = "bandpass", freq = 1000, endFreq = null, dur = 0.16, vol = 0.04) {
    audio.noise(filterType, freq, endFreq, dur, vol);
  },
  reaction(type) {
    audio.reaction(type);
  },
  bind(bus, shakeFn) {
    audio.bind(bus, shakeFn);
  }
};