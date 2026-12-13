// src/data.js — Static schemas, RNG, color math, loot & creature factories (0 dependencies)

export const SAVE_KEY = "siralim_palworld_nether_v6";
export const TILE = 48;

export const THEME_PALETTES = {
  dark:   { ground: "#0c1016", grid: "#161c26", plotDry: "#2b2019", plotWet: "#1a3026", stock: "#241e38" },
  meadow: { ground: "#cde4be", grid: "#b9d4a9", plotDry: "#9e7b56", plotWet: "#5e4a35", stock: "#d6c8e8" },
  vivid:  { ground: "#bce3b0", grid: "#a4d498", plotDry: "#a67c52", plotWet: "#59432f", stock: "#cbb8ed" }
};

export const BIOME_TINTS = {
  ASHEN_CALDERA: { a: "#3c2420", b: "#472b26", spore: "#fb923c" },
  VERDANT_FEN:   { a: "#233d2e", b: "#2a4736", spore: "#4ade80" },
  SLAG_RUINS:    { a: "#252936", b: "#2d3242", spore: "#a78bfa" }
};

export function hexToRgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r, g, b) {
  const cl = v => Math.max(0, Math.min(255, Math.round(v)));
  return "#" + [cl(r), cl(g), cl(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

export function shadeHex(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * f, g * f, b * f);
}

export function blendHex(a, b) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex((r1 + r2) / 2, (g1 + g2) / 2, (b1 + b2) / 2);
}

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seedStr) {
  let a = hashSeed(String(seedStr));
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollWeighted(items, rng = Math.random) {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[0];
}

export const RARITIES = [
  { id: "COMMON", weight: 55, affixCount: 1, beamColor: "#9da7b3", mult: 1.0 },
  { id: "MAGIC",  weight: 28, affixCount: 2, beamColor: "#58a6ff", mult: 1.2 },
  { id: "RARE",   weight: 12, affixCount: 3, beamColor: "#d2a8ff", mult: 1.45 },
  { id: "EPIC",   weight: 5,  affixCount: 4, beamColor: "#f0883e", mult: 1.8 }
];

export const AFFIX_POOL = [
  { id: "MULTISHOT", stat: "multishot", min: 1, max: 2, tag: "PROJECTILE", label: "+{v} Multishot" },
  { id: "PIERCE",    stat: "pierce",    min: 1, max: 3, tag: "PROJECTILE", label: "+{v} Pierce" },
  { id: "ATK_SPD",   stat: "atkSpeed",  min: 10, max: 30, tag: "HASTE",     label: "+{v}% Atk Spd" },
  { id: "DMG_PCT",   stat: "dmgPct",    min: 12, max: 35, tag: "POWER",     label: "+{v}% Dmg" },
  { id: "FIRE_CONV", stat: "firePct",   min: 15, max: 40, tag: "FIRE",      label: "+{v}% Elem Syn" }
];

let gearUidSeq = 1;
export function generateGearItem(slot = "RELIC", isEliteDrop = false, rng = Math.random) {
  const pool = isEliteDrop ? RARITIES.map((r, i) => ({ ...r, weight: i === 0 ? 15 : r.weight * 1.8 })) : RARITIES;
  const rarity = rollWeighted(pool, rng);
  const avail = [...AFFIX_POOL];
  const affixes = [];
  for (let i = 0; i < rarity.affixCount && avail.length; i++) {
    const tpl = avail.splice(Math.floor(rng() * avail.length), 1)[0];
    const val = Math.floor(tpl.min + rng() * (tpl.max - tpl.min + 1));
    affixes.push({ id: tpl.id, stat: tpl.stat, tag: tpl.tag, value: val, text: tpl.label.replace("{v}", val) });
  }
  return {
    uid: `g_${gearUidSeq++}_${Math.floor(rng() * 1e6).toString(36)}`,
    slot,
    rarity: rarity.id,
    beamColor: rarity.beamColor,
    basePowerMult: rarity.mult,
    upgradeLevel: 0,
    grantedTraitId: null,
    affixes
  };
}

export function generateSocketedRelic(rng = Math.random) {
  const relic = generateGearItem("RELIC", true, rng);
  relic.rarity = "EPIC";
  relic.beamColor = "#ffd33d";
  const keys = Object.keys(TRAITS);
  relic.grantedTraitId = keys[Math.floor(rng() * keys.length)];
  relic.affixes.push({
    id: "TRAIT_SOCKET",
    stat: "traitSocket",
    tag: "SIRALIM",
    value: 1,
    text: `Trait: ${TRAITS[relic.grantedTraitId].name}`
  });
  return relic;
}

export function upgradeGearItem(item) {
  if (!item) return null;
  item.upgradeLevel++;
  item.basePowerMult = +(item.basePowerMult + 0.15).toFixed(2);
  for (const afx of item.affixes) {
    if (afx.stat === "traitSocket") continue;
    afx.value = Math.ceil(afx.value * 1.15);
    afx.text = afx.text.replace(/\d+/, afx.value);
  }
  return item;
}

export const EVENTS = {
  ON_HIT: "ON_HIT",
  ON_KILL: "ON_KILL",
  ON_HEAL: "ON_HEAL",
  ON_HARVEST: "ON_HARVEST",
  ON_HAUL_COMPLETE: "ON_HAUL_COMPLETE",
  ON_ALLY_CAST: "ON_ALLY_CAST",
  ON_CRAFT: "ON_CRAFT"
};

export const SPELL_GEMS = {
  METEOR_ORB: {
    id: "METEOR_ORB",
    name: "Meteor Orb",
    cd: 4.5,
    tag: "FIRE",
    cast: (caster, engine, mult = 1) => {
      const target = engine.enemies.find(e => e.hp > 0);
      if (!target) return false;
      engine.floor.igniteAt(target.pos.x, target.pos.y, { hopDelay: 0.038 }, engine.bus);
      engine.bus.emit("APPLY_DAMAGE", {
        source: caster,
        target,
        amount: Math.round(caster.stats.atk * 1.8 * mult),
        element: "FIRE",
        splashRadius: 74,
        applyBurn: true
      });
      return true;
    }
  },
  VITAL_BLOOM: {
    id: "VITAL_BLOOM",
    name: "Vital Bloom",
    cd: 5.2,
    tag: "NATURE",
    cast: (caster, engine, mult = 1) => {
      engine.bus.emit("HEAL_UNIT", { target: caster, amount: Math.round(11 * mult), actor: caster });
      engine.floor.paintCircle(engine.run.player.pos.x, engine.run.player.pos.y, 44, "water", engine.bus);
      for (const a of engine.run.player.allies) {
        engine.bus.emit("BUFF_TEMP", { target: a, stat: "atkSpd", mult: 1.25, duration: 3.0 });
      }
      engine.fx.push({ kind: "RING", x: engine.run.player.pos.x, y: engine.run.player.pos.y, r: 65, life: 0.25, color: "#3fb950" });
      return true;
    }
  },
  ARC_VOLLEY: {
    id: "ARC_VOLLEY",
    name: "Arc Volley",
    cd: 3.8,
    tag: "LIGHTNING",
    cast: (caster, engine, mult = 1) => {
      const target = engine.enemies.find(e => e.hp > 0);
      if (!target) return false;
      const base = Math.atan2(target.pos.y - caster.pos.y, target.pos.x - caster.pos.x);
      for (const off of [-0.22, 0, 0.22]) {
        const a = base + off;
        engine.spawnProjectile({
          source: caster,
          pos: { ...caster.pos },
          vx: Math.cos(a) * 390,
          vy: Math.sin(a) * 390,
          dmg: Math.round(caster.stats.atk * 0.9 * mult),
          fireBonus: 0,
          pierceLeft: 2,
          life: 1.2,
          color: "#58a6ff",
          shape: "BOLT",
          element: "LIGHTNING"
        });
      }
      return true;
    }
  }
};

export const TRAITS = {
  PYRO_CHAIN: {
    id: "PYRO_CHAIN",
    name: "Cinder Resonance",
    tags: ["FIRE", "AOE", "DOT"],
    triggers: [EVENTS.ON_HIT],
    icd: 0.16,
    execute: (ctx) => {
      if (!ctx.target || ctx.payload.isChain) return;
      const rFn = ctx.rng || Math.random;
      if (rFn() < 0.35 + (ctx.run?.procChanceBonus || 0)) {
        if (ctx.mode === "REALM" && ctx.engine) {
          ctx.engine.floor.igniteAt(ctx.target.pos.x, ctx.target.pos.y, { hopDelay: 0.04 }, ctx.bus);
        }
        ctx.bus.emit("APPLY_DAMAGE", {
          source: ctx.owner,
          target: ctx.target,
          amount: Math.max(2, Math.floor(ctx.owner.stats.atk * 0.5)),
          element: "FIRE",
          splashRadius: 58 + (ctx.run?.splashBonus || 0),
          applyBurn: true,
          isChain: true
        });
      }
    }
  },
  VERDANT_BOUNTY: {
    id: "VERDANT_BOUNTY",
    name: "Photosynthetic Pulse",
    tags: ["NATURE", "HEAL", "BUFF"],
    triggers: [EVENTS.ON_KILL, EVENTS.ON_HARVEST],
    icd: 0.35,
    execute: (ctx) => {
      ctx.bus.emit("HEAL_UNIT", { target: ctx.owner, amount: 4, actor: ctx.owner });
      if (ctx.mode === "HOMESTEAD") {
        ctx.bus.emit("RIPEN_NEARBY_CROPS", { origin: ctx.owner.pos, radius: 2.3 });
      } else {
        ctx.bus.emit("BUFF_TEMP", { target: ctx.owner, stat: "spd", mult: 1.25, duration: 2.0 });
        if (ctx.engine && ctx.target) {
          ctx.engine.floor.paintCircle(ctx.target.pos.x, ctx.target.pos.y, 26, "water", ctx.bus);
        }
      }
    }
  },
  OVERCLOCK_HAULER: {
    id: "OVERCLOCK_HAULER",
    name: "Logistics Frenzy",
    tags: ["MOBILITY", "UTILITY"],
    triggers: [EVENTS.ON_HAUL_COMPLETE, EVENTS.ON_HIT],
    icd: 0.45,
    execute: (ctx) => {
      ctx.owner.needs.stamina = Math.min(100, ctx.owner.needs.stamina + 12);
      ctx.bus.emit("BUFF_TEMP", { target: ctx.owner, stat: "spd", mult: 1.2, duration: 2.0 });
      if (ctx.mode === "REALM") ctx.bus.emit("PULSE_MAGNET", { origin: ctx.owner.pos, radius: 170 });
    }
  },
  FROST_AEGIS: {
    id: "FROST_AEGIS",
    name: "Glacial Warden",
    tags: ["ICE", "DEF", "UTILITY"],
    triggers: [EVENTS.ON_KILL, EVENTS.ON_HARVEST],
    icd: 0.4,
    execute: (ctx) => {
      if (ctx.mode === "HOMESTEAD") {
        ctx.bus.emit("COOL_NEARBY_DROPS", { origin: ctx.owner.pos, radius: 3.0, amount: 25 });
      } else if (ctx.target) {
        ctx.bus.emit("CHILL_AREA", { origin: ctx.target.pos, radius: 95, duration: 2.5 });
        if (ctx.engine) ctx.engine.floor.paintCircle(ctx.target.pos.x, ctx.target.pos.y, 32, "water", ctx.bus);
      }
    }
  },
  THUNDER_ARC: {
    id: "THUNDER_ARC",
    name: "Storm Lattice",
    tags: ["LIGHTNING", "CHAIN"],
    triggers: [EVENTS.ON_HIT],
    icd: 0.22,
    execute: (ctx) => {
      if (!ctx.target || ctx.payload.isChain || ctx.mode !== "REALM") return;
      const rFn = ctx.rng || Math.random;
      if (rFn() < 0.32 + (ctx.run?.procChanceBonus || 0)) {
        if (ctx.engine) ctx.engine.floor.electrifyAt(ctx.target.pos.x, ctx.target.pos.y, { pulseDuration: 0.32 }, ctx.bus);
        ctx.bus.emit("CHAIN_LIGHTNING", {
          source: ctx.owner,
          originTarget: ctx.target,
          amount: Math.max(3, Math.floor(ctx.owner.stats.atk * 0.65))
        });
      }
    }
  },
  BLOOD_SYPHON: {
    id: "BLOOD_SYPHON",
    name: "Cauterize Feast",
    tags: ["BLOOD", "HEAL"],
    triggers: [EVENTS.ON_HIT],
    icd: 0.25,
    execute: (ctx) => {
      if (ctx.target?.burnTimer > 0) ctx.bus.emit("HEAL_UNIT", { target: ctx.owner, amount: 2, actor: ctx.owner });
    }
  },
  ECHO_WEAVER: {
    id: "ECHO_WEAVER",
    name: "Spell Echo",
    tags: ["CHAIN", "BUFF"],
    triggers: [EVENTS.ON_ALLY_CAST],
    icd: 0.55,
    globalTrigger: true,
    execute: (ctx) => {
      if (ctx.mode !== "REALM" || !ctx.owner.spellId || ctx.payload.isEcho) return;
      const rFn = ctx.rng || Math.random;
      if (rFn() < 0.45 + (ctx.run?.procChanceBonus || 0)) {
        const gem = SPELL_GEMS[ctx.owner.spellId];
        if (gem?.cast(ctx.owner, ctx.engine, 0.65)) {
          ctx.bus.emit(EVENTS.ON_ALLY_CAST, { actor: ctx.owner, spellId: gem.id, isEcho: true });
        }
      }
    }
  }
};

export const COMBO_HINTS = [
  { pair: ["PYRO_CHAIN", "BLOOD_SYPHON"],         label: "Cauterize Loop: Fire burns feed constant lifesteal." },
  { pair: ["PYRO_CHAIN", "THUNDER_ARC"],          label: "Tempest Pyre: Hits trigger AoE Fire, Chain Lightning & Overloads." },
  { pair: ["VERDANT_BOUNTY", "FROST_AEGIS"],      label: "Cryo-Greenhouse: Harvests ripen crops & chill spoilage." },
  { pair: ["OVERCLOCK_HAULER", "VERDANT_BOUNTY"], label: "Turbo Logistics: Hauls/kills chain Speed & Magnet." }
];

export const UNION_EVOLUTIONS = [
  { id: "UNION_SOLAR_BLOOM", name: "★ UNION: Solar Bloom",      reqTags: ["FIRE", "NATURE"],    desc: "Every 3.5s erupt Solar Rings (Burn + Heal +10 + Magnet Pulse).", apply: r => r.unions.push("SOLAR_BLOOM") },
  { id: "UNION_PLASMA",      name: "★ UNION: Plasma Tempest",   reqTags: ["FIRE", "LIGHTNING"], desc: "Every 2.8s fire 6 piercing Plasma Bolts + Chain Lightning.",     apply: r => r.unions.push("PLASMA_TEMPEST") },
  { id: "UNION_CRYO_DRIVE",  name: "★ UNION: Glacial Overdrive",reqTags: ["ICE", "MOBILITY"],   desc: "Dash leaves Water Chill Novas & +25% Squad Haste.",              apply: r => { r.unions.push("GLACIAL_OVERDRIVE"); r.allyFireRateMult *= 1.25; } }
];

export const SHRINE_TYPES = [
  {
    id: "GREED",
    name: "Greed Altar",
    color: "#ffd33d",
    icon: "💎",
    onClaim: (eng) => {
      eng.pickups.push({ kind: "GEAR", item: generateGearItem("RELIC", true), pos: { ...eng.run.player.pos } });
      eng.bus.log("log-cook", "[SHRINE] Greed Altar dropped a Relic!");
    }
  },
  {
    id: "SPRING",
    name: "Vital Spring",
    color: "#4ade80",
    icon: "💧",
    onClaim: (eng) => {
      eng.run.player.hp = Math.min(eng.run.player.maxHp, eng.run.player.hp + 45);
      eng.run.allyFireRateMult *= 1.15;
      eng.floor.paintCircle(eng.run.player.pos.x, eng.run.player.pos.y, 70, "water", eng.bus);
      eng.bus.log("log-job", "[SHRINE] Vital Spring healed +45 HP, flooded water & +15% Fire Rate!");
    }
  },
  {
    id: "CHAOS",
    name: "Chaos Obelisk",
    color: "#d2a8ff",
    icon: "🌀",
    onClaim: (eng) => {
      eng.run.player.burstCd = 0;
      eng.bus.emit("PULSE_MAGNET", { origin: eng.run.player.pos, radius: 320 });
      eng.bus.log("log-trait", "[SHRINE] Chaos Obelisk reset Squad Burst & pulled all loot!");
    }
  }
];

export const RECIPES = {
  EMBER_SKEWER: {
    id: "EMBER_SKEWER",
    name: "Ember Skewer",
    cost: { ember_berry: 2, monster_compost: 1 },
    desc: "+25% FIRE/AOE dmg, -20% Trait ICD",
    modifiers: [{ type: "TAG_MULT", tag: "FIRE", val: 0.25 }, { type: "TAG_MULT", tag: "AOE", val: 0.25 }, { type: "ICD_MULT", val: 0.8 }]
  },
  CHLORO_STEW: {
    id: "CHLORO_STEW",
    name: "Chloro Stew",
    cost: { verdant_herb: 2 },
    desc: "+25 Max HP, +15% Speed, +30% HEAL",
    modifiers: [{ type: "MAX_HP_FLAT", val: 25 }, { type: "MOVE_SPEED_MULT", val: 1.15 }, { type: "TAG_MULT", tag: "HEAL", val: 0.30 }]
  }
};

export const CRAFT_ORDERS = {
  METEOR_ORB:    { id: "METEOR_ORB",    label: "Meteor Gem(3🫐2✨)",  cost: { ember_berry: 3, essence: 2 },                         onComplete: (h, b) => { h.spellBag.push("METEOR_ORB"); b.log("log-cook", "[CRAFT] Forged Meteor Orb Gem!"); } },
  VITAL_BLOOM:   { id: "VITAL_BLOOM",   label: "Bloom Gem(3🌿2✨)",   cost: { verdant_herb: 3, essence: 2 },                        onComplete: (h, b) => { h.spellBag.push("VITAL_BLOOM"); b.log("log-cook", "[CRAFT] Forged Vital Bloom Gem!"); } },
  ARC_VOLLEY:    { id: "ARC_VOLLEY",    label: "Arc Gem(2🫐2🌿2✨)",  cost: { ember_berry: 2, verdant_herb: 2, essence: 2 },        onComplete: (h, b) => { h.spellBag.push("ARC_VOLLEY"); b.log("log-cook", "[CRAFT] Forged Arc Volley Gem!"); } },
  ECHO_CATALYST: { id: "ECHO_CATALYST", label: "Echo Cat(2🫐2🌿2🦴)", cost: { ember_berry: 2, verdant_herb: 2, monster_compost: 2 }, onComplete: (h, b) => { h.storage.echo_catalyst = (h.storage.echo_catalyst || 0) + 1; b.log("log-cook", "[CRAFT] Refined Echo Catalyst!"); } }
};

export const BIOME_TEMPLATES = [
  { id: "ASHEN_CALDERA", name: "Ashen Caldera", biasDrop: "ember_berry",     enemyHpMult: 1.15, enemySpdMult: 1.0 },
  { id: "VERDANT_FEN",   name: "Verdant Fen",   biasDrop: "verdant_herb",    enemyHpMult: 1.0,  enemySpdMult: 1.12 },
  { id: "SLAG_RUINS",    name: "Slag Ruins",    biasDrop: "monster_compost", enemyHpMult: 1.25, enemySpdMult: 1.06 }
];

export const WILD_POOL = [
  { species: "Newt",  name: "Cinder-Newt", color: "#f97316", trait: "PYRO_CHAIN",       idealTemp: "WARM", workSkills: { WATERING: 1, HARVEST: 1, HAULING: 1, CRAFTING: 2 } },
  { species: "Boar",  name: "Moss-Boar",   color: "#22c55e", trait: "VERDANT_BOUNTY",   idealTemp: "COOL", workSkills: { WATERING: 2, HARVEST: 2, HAULING: 1, CRAFTING: 1 } },
  { species: "Mite",  name: "Swift-Mite",  color: "#38bdf8", trait: "OVERCLOCK_HAULER", idealTemp: "COOL", workSkills: { WATERING: 0, HARVEST: 1, HAULING: 3, CRAFTING: 1 } },
  { species: "Yeti",  name: "Frost-Toad",  color: "#60a5fa", trait: "FROST_AEGIS",      idealTemp: "COOL", workSkills: { WATERING: 2, HARVEST: 1, HAULING: 1, CRAFTING: 1 } },
  { species: "Spark", name: "Volt-Wisp",   color: "#facc15", trait: "THUNDER_ARC",      idealTemp: "WARM", workSkills: { WATERING: 0, HARVEST: 1, HAULING: 2, CRAFTING: 2 } },
  { species: "Leech", name: "Crimson-Bat", color: "#fb7185", trait: "BLOOD_SYPHON",     idealTemp: "WARM", workSkills: { WATERING: 0, HARVEST: 2, HAULING: 1, CRAFTING: 1 } }
];

export const DRAFT_UPGRADES = [
  { id: "WILDFIRE", name: "Wildfire Catalyst",  reqTag: "FIRE",      desc: "+30% FIRE dmg, +18px splash & faster Oil fire waves.", apply: r => { r.tagBonusMult.FIRE += 0.30; r.splashBonus += 18; r.igniteSpeedMult += 0.35; } },
  { id: "SAP",      name: "Overgrowth Sap",     reqTag: "NATURE",    desc: "Heal +14 HP & +25% HEAL/BUFF.",                        apply: r => { r.player.hp = Math.min(r.player.maxHp, r.player.hp + 14); r.tagBonusMult.HEAL += 0.25; r.tagBonusMult.BUFF += 0.25; } },
  { id: "STORM",    name: "Storm Capacitor",    reqTag: "LIGHTNING", desc: "+30% LIGHTNING, +15% Chain proc & +2 Shock Jumps.",    apply: r => { r.tagBonusMult.LIGHTNING += 0.30; r.procChanceBonus += 0.15; r.shockChainJumps += 2; } },
  { id: "HARNESS",  name: "Kinetic Harness",    reqTag: "MOBILITY",  desc: "+15% Speed & +25% Trample dmg.",                       apply: r => { r.modifiers.push({ type: "MOVE_SPEED_MULT", val: 1.15 }); r.tagBonusMult.MOBILITY += 0.25; } },
  { id: "OVERLOAD", name: "Elemental Overload", reqTag: null,        desc: "Stronger Overload Blasts & -18% Elem Tool Cooldown.",  apply: r => { r.overloadRank += 1; r.elemCdrMult *= 0.82; } },
  { id: "DELUGE",   name: "Monsoon Conduit",    reqTag: "ICE",       desc: "+35% Shock dmg vs Wet foes & +22% Floor Pool Radius.", apply: r => { r.wetShockBonus += 0.35; r.floorRadiusMult *= 1.22; } },
  { id: "TETHER",   name: "Tether Overclock",   reqTag: null,        desc: "Allies fire 20% faster & +35px Magnet.",               apply: r => { r.allyFireRateMult *= 1.20; r.magnetRadius += 35; } },
  { id: "RESONATE", name: "Chain Resonator",    reqTag: null,        desc: "+15% Trait proc & +10% all dmg.",                      apply: r => { r.procChanceBonus += 0.15; for (const k in r.tagBonusMult) r.tagBonusMult[k] += 0.10; } }
];

export const ENEMY_TRAITS = [
  { id: "BRAMBLE",  label: "Thorns",    onHitUnit: (e, run, bus) => { if ((e.thornsCd || 0) <= 0) { e.thornsCd = 0.9; run.player.hp -= 3; bus.log("log-cap", "[WARDEN] Thorns reflected 3 dmg!"); } } },
  { id: "FRENZIED", label: "Bloodlust", onSpawn: e => { e.speed *= 1.32; } },
  {
    id: "VOLATILE",
    label: "PyreCore",
    onDeath: (e, eng) => {
      eng.fx.push({ kind: "RING", x: e.pos.x, y: e.pos.y, r: 78, life: 0.3, color: "#f85149" });
      eng.floor.igniteAt(e.pos.x, e.pos.y, {}, eng.bus);
      if (Math.hypot(eng.run.player.pos.x - e.pos.x, eng.run.player.pos.y - e.pos.y) < 78) eng.run.player.hp -= 12;
    }
  }
];

export const BUILD_COSTS = {
  FARM_PLOT:  { monster_compost: 1 },
  WELL:       { verdant_herb: 1, monster_compost: 1 },
  WALL:       { monster_compost: 1 },
  GATE:       { verdant_herb: 1, monster_compost: 1 },
  ICE_CHEST:  { verdant_herb: 2 },
  BRAZIER:    { ember_berry: 2 },
  INCUBATOR:  { essence: 1 },
  REFINERY:   { ember_berry: 1, monster_compost: 2 },
  GUARD_POST: { monster_compost: 2 }
};

export const SALVAGE_VALUES = { COMMON: 1, MAGIC: 2, RARE: 4, EPIC: 8 };

export function getCreatureAllTraits(c) {
  const list = [...c.traits];
  if (c.relic?.grantedTraitId && !list.includes(c.relic.grantedTraitId)) list.push(c.relic.grantedTraitId);
  return list;
}

export function getCreatureAuraLevel(c) {
  return (c.relic?.upgradeLevel || 0) + (getCreatureAllTraits(c).length >= 3 ? 2 : 0) + (c.treatTimer > 0 ? 1 : 0);
}

export function getUnitElement(unit) {
  if (!unit) return "PHYSICAL";
  const t = getCreatureAllTraits(unit);
  if (t.includes("PYRO_CHAIN")) return "FIRE";
  if (t.includes("THUNDER_ARC")) return "LIGHTNING";
  if (t.includes("VERDANT_BOUNTY") || t.includes("FROST_AEGIS")) return "WATER";
  return "PHYSICAL";
}

export function createCreature({
  id, name, species, color, stats, workSkills, workPriorities,
  innateTraitId, fusedTraitId = null, spellId = null, deployment = "HOMESTEAD"
}) {
  return {
    id,
    name,
    species,
    color,
    stats: { hp: 60, maxHp: 60, atk: 12, def: 5, spd: 9, ...stats },
    workSkills: { WATERING: 0, HARVEST: 0, HAULING: 0, CRAFTING: 1, ...workSkills },
    workPriorities: { WATERING: 2, HARVEST: 2, HAULING: 2, CRAFTING: 2, ...workPriorities },
    traits: [innateTraitId, fusedTraitId].filter(Boolean),
    needs: { stamina: 100, morale: 90 },
    relic: null,
    spellId,
    spellTimer: 1.5,
    tempBuffs: [],
    treatTimer: 0,
    deployment,
    pos: { x: 4, y: 4 },
    facing: 1,
    currentJob: null,
    resting: false
  };
}

export function fuseCreatures(a, b, id) {
  const skills = {};
  const prios = {};
  for (const k of Object.keys(a.workSkills)) {
    skills[k] = Math.max(a.workSkills[k], b.workSkills[k]);
    prios[k] = Math.min(a.workPriorities[k] || 2, b.workPriorities[k] || 2) || 2;
  }
  return createCreature({
    id,
    name: `${a.name.slice(0, 4)}-${b.name.slice(0, 4)}`,
    species: `${a.species}×${b.species}`,
    color: blendHex(a.color, b.color),
    stats: {
      maxHp: Math.floor((a.stats.maxHp + b.stats.maxHp) * 0.6),
      hp: Math.floor((a.stats.maxHp + b.stats.maxHp) * 0.6),
      atk: Math.floor((a.stats.atk + b.stats.atk) * 0.6),
      def: Math.floor((a.stats.def + b.stats.def) * 0.6),
      spd: Math.floor((a.stats.spd + b.stats.spd) * 0.6)
    },
    workSkills: skills,
    workPriorities: prios,
    innateTraitId: a.traits[0],
    fusedTraitId: b.traits[0],
    spellId: a.spellId || b.spellId,
    deployment: "HOMESTEAD"
  });
}

let eggUidSeq = 1;
export function createEgg(tpl, partner = null, guaranteedMutation = false, rng = Math.random) {
  const keys = Object.keys(TRAITS).filter(k => k !== tpl.trait);
  const fusedTraitId = guaranteedMutation
    ? keys[Math.floor(rng() * keys.length)]
    : (partner && rng() < 0.35 ? partner.traits[0] : null);
  return {
    uid: `egg_${eggUidSeq++}_${Math.floor(rng() * 1e6).toString(36)}`,
    species: tpl.species,
    name: guaranteedMutation ? `Mut-${tpl.name}` : tpl.name,
    color: tpl.color,
    innateTraitId: tpl.trait,
    fusedTraitId,
    idealTemp: tpl.idealTemp,
    workSkills: { ...tpl.workSkills },
    progress: 0,
    pos: null
  };
}

export function generateEmbarkNode(seedStr, tier = 1) {
  const rng = createRng(seedStr);
  const tpl = BIOME_TEMPLATES[Math.floor(rng() * BIOME_TEMPLATES.length)];
  return {
    seed: seedStr,
    tier,
    biome: tpl.id,
    name: `${tpl.name} T${tier}`,
    biasDrop: tpl.biasDrop,
    enemyHpMult: +(tpl.enemyHpMult * (1 + (tier - 1) * 0.24)).toFixed(2),
    enemySpdMult: tpl.enemySpdMult,
    durationSec: 18 + Math.floor(rng() * 10) + tier * 4,
    powerReq: 18 + tier * 10
  };
}

export function compileCombatStats(creature) {
  const out = { atk: creature.stats.atk + (creature.treatTimer > 0 ? 2 : 0), atkSpeedMult: 1, multishot: 0, pierce: 0, fireBonus: 0 };
  const r = creature.relic;
  if (!r) return out;
  out.atk = Math.round(out.atk * r.basePowerMult);
  for (const afx of r.affixes) {
    if (afx.stat === "dmgPct") out.atk = Math.round(out.atk * (1 + afx.value / 100));
    if (afx.stat === "atkSpeed") out.atkSpeedMult += afx.value / 100;
    if (afx.stat === "multishot") out.multishot += afx.value;
    if (afx.stat === "pierce") out.pierce += afx.value;
    if (afx.stat === "firePct") out.fireBonus += afx.value / 100;
  }
  return out;
}

export const CONFIG = {
  REROLL_COST: 3,
  MAX_SLOTS: 6
};

export const WEAPON_DEFS = {
  water_geyser: {
    id: "water_geyser",
    name: "Tidal Mortar",
    cost: 4,
    element: "WATER",
    dmg: 14,
    cd: 1.45,
    splashRadius: 38,
    icon: "💧",
    color: "#38bdf8",
    desc: "Lobs water orbs that soak enemies & paint Water pools."
  },
  oil_flask: {
    id: "oil_flask",
    name: "Pitch Flask",
    cost: 4,
    element: "OIL",
    dmg: 11,
    cd: 1.75,
    splashRadius: 40,
    icon: "🛢️",
    color: "#a855f7",
    desc: "Transmutes Water or coats floor in flammable Oil."
  },
  ember_lance: {
    id: "ember_lance",
    name: "Ember Lance",
    cost: 5,
    element: "FIRE",
    dmg: 19,
    cd: 1.1,
    pierce: 2,
    icon: "🔥",
    color: "#f97316",
    desc: "Piercing fire bolts that ignite enemies & Oil pools."
  },
  storm_coil: {
    id: "storm_coil",
    name: "Storm Coil",
    cost: 5,
    element: "LIGHTNING",
    dmg: 21,
    cd: 1.35,
    icon: "⚡",
    color: "#facc15",
    desc: "Zaps foes & electrifies wet floors into Shock chains."
  },
  frost_prism: {
    id: "frost_prism",
    name: "Frost Prism",
    cost: 6,
    element: "WATER",
    dmg: 17,
    cd: 1.25,
    chill: true,
    icon: "❄️",
    color: "#7dd3fc",
    desc: "Chills enemies & floods Water beneath targets."
  },
  solar_orb: {
    id: "solar_orb",
    name: "Solar Catalyst",
    cost: 7,
    element: "FIRE",
    dmg: 26,
    cd: 1.7,
    splashRadius: 50,
    icon: "☀️",
    color: "#fb923c",
    desc: "Heavy solar blasts triggering chain ignitions."
  }
};

export const RELIC_POOL = [
  {
    id: "loaded_dice",
    name: "Loaded Rune",
    icon: "🎲",
    color: "#fbbf24",
    desc: "Every 3rd free reroll stays free; +15% Trait proc.",
    onAcquire: (g) => { g.freeRerolls += 1; },
    applyToCombat: (run) => { run.procChanceBonus += 0.15; }
  },
  {
    id: "merchant_seal",
    name: "Merchant Seal",
    icon: "⚖️",
    color: "#34d399",
    desc: "Shop rerolls cost 1 less Gold; +35px Magnet.",
    beforeRoll: (ctx) => { ctx.cost = Math.max(0, ctx.cost - 1); },
    applyToCombat: (run) => { run.magnetRadius += 35; }
  },
  {
    id: "fusion_core",
    name: "Fusion Core",
    icon: "🔮",
    color: "#d2a8ff",
    desc: "Each 3-of-a-kind Merge grants +2 Gold; +20% Ally Fire Rate.",
    onMerge: (g) => { g.gold += 2; },
    applyToCombat: (run) => { run.allyFireRateMult *= 1.2; }
  },
  {
    id: "storm_capacitor",
    name: "Tempest Rod",
    icon: "⚡",
    color: "#38bdf8",
    desc: "+2 Shock Jumps & +25% Lightning damage.",
    applyToCombat: (run) => { run.shockChainJumps += 2; run.tagBonusMult.LIGHTNING += 0.25; }
  },
  {
    id: "pyre_heart",
    name: "Pyre Heart",
    icon: "❤️‍🔥",
    color: "#f97316",
    desc: "+30 Max HP, Heal +20, +25% Fire damage.",
    applyToCombat: (run) => {
      run.player.maxHp += 30;
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + 20);
      run.tagBonusMult.FIRE += 0.25;
    }
  },
  {
    id: "prism_lens",
    name: "Prism Lens",
    icon: "💎",
    color: "#e879f9",
    desc: "+22% Floor Pool Radius & +1 Overload Rank.",
    applyToCombat: (run) => { run.floorRadiusMult *= 1.22; run.overloadRank += 1; }
  }
];