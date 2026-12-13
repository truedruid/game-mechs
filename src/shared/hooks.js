import { VB_CONFIG } from './config.js';

const { TIERS, AFFIXES } = VB_CONFIG;

export const VaultHooks = {
  runBeforeRollHooks(g, ctx, flashActive = false) {
    ctx.mutators = ctx.mutators || [];

    if (g.equippedIdols.includes('chroma')) {
      ctx.chestBonus += 0.25;
      ctx.mutators.push('Idol:Chroma(+25%Tap)');
    }
    if (g.equippedIdols.includes('pity')) {
      ctx.softPityOffset += 4;
      ctx.mutators.push('Idol:Mercy(-4SoftPity)');
    }
    if (g.equippedIdols.includes('prism')) {
      ctx.highTierMult *= 2.0;
      ctx.mutators.push('Idol:Prism(2xHighTier)');
    }
    if (g.equippedIdols.includes('vaal')) {
      ctx.noBrick = true;
      ctx.mutators.push('Idol:Vaal(NoBrick)');
    }
    if (flashActive) {
      ctx.yieldMult *= 2.0;
      ctx.highTierMult *= 1.5;
      ctx.mutators.push('FlashSurge(2xYield/1.5xLuck)');
    }
    return ctx;
  },

  runAfterDropHooks(g, prng, drops, ctx) {
    if (!drops || !g.equippedIdols.includes('echo')) return;
    const echoes = [];
    for (const d of drops) {
      if (prng.next() < 0.28) {
        echoes.push({
          ...d,
          uid: g.uidCounter++,
          name: `${d.name} (Echo)`
        });
        ctx.mutators.push('Idol:Echo(Duplicate)');
      }
    }
    drops.push(...echoes);
  },

  rollItemOutcome(g, prng, favorMult = 1, minTier = 1, ctx = { highTierMult: 1, softPityOffset: 0, yieldMult: 1, mutators: [] }) {
    g.pity++;
    const effSoft = Math.max(4, g.softPity - (ctx.softPityOffset || 0));
    let pityForceTier = 0;

    if (g.pity >= g.hardPity) {
      pityForceTier = 5;
    } else if (g.pity >= effSoft) {
      const rampProb = (g.pity - effSoft + 1) * 0.12;
      if (prng.next() < rampProb) pityForceTier = 5;
    }

    let chosenTier = minTier;
    if (pityForceTier >= 5) {
      if (g.guaranteeNextFeatured || prng.next() < 0.5) {
        chosenTier = prng.next() < 0.22 ? 7 : 6;
        g.guaranteeNextFeatured = false;
      } else {
        chosenTier = 5;
        g.guaranteeNextFeatured = true;
      }
      chosenTier = Math.max(minTier, chosenTier);
      g.pity = 0;
    } else {
      const pool = TIERS.slice(minTier).map((t) => ({
        ...t,
        effW: t.tier >= 4 ? t.weight * (ctx.highTierMult || 1) : t.weight
      }));
      const totalW = pool.reduce((s, p) => s + p.effW, 0);
      let r = prng.next() * totalW;
      for (const p of pool) {
        r -= p.effW;
        if (r <= 0) {
          chosenTier = p.tier;
          break;
        }
      }
      if (chosenTier >= 5) g.pity = 0;
    }

    const base = TIERS[chosenTier];
    const valMult = 0.88 + prng.next() * 0.28;
    const affix = chosenTier >= 3 ? ' ' + prng.pick(AFFIXES) : '';

    return {
      uid: g.uidCounter++,
      tier: chosenTier,
      name: base.name + affix,
      icon: base.icon,
      color: base.color,
      value: Math.round(base.baseVal * valMult * favorMult * (ctx.yieldMult || 1)),
      corrupted: false
    };
  }
};