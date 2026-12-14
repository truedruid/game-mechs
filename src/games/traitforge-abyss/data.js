import { WEAPON_DEFS, TRAITS, blendHex } from "../../shared/data.js";
import { VB_CONFIG } from "../../shared/config.js";

export const TF_EVENTS = {
  ON_CARD_PLAY: "ON_CARD_PLAY",
  ON_SPELL_CAST: "ON_SPELL_CAST",
  ON_ATTACK: "ON_ATTACK",
  ON_HEAL: "ON_HEAL",
  ON_SHIELD: "ON_SHIELD",
  ON_TILE_REACT: "ON_TILE_REACT",
  ON_DISCARD: "ON_DISCARD",
  ON_KILL: "ON_KILL"
};

export const TF_TRAITS = {
  OILFANG_COAT: {
    id: "OILFANG_COAT",
    name: "Slick Secretion",
    trigger: TF_EVENTS.ON_SPELL_CAST,
    triggerLabel: "ON_SPELL_CAST",
    effectLabel: "Splash Oil onto a random enemy tile (transmutes Water to Oil).",
    element: "OIL",
    color: "#c084fc",
    maxPerTurn: 3
  },
  VOLTSPARK_SURGE: {
    id: "VOLTSPARK_SURGE",
    name: "Overload Arc",
    trigger: TF_EVENTS.ON_TILE_REACT,
    reactFilter: ["OVERLOAD", "BURN", "IGNITE"],
    triggerLabel: "ON_TILE_REACT (OVERLOAD/BURN)",
    effectLabel: "Cast a free Zap Spell Gem on the lowest-HP enemy.",
    element: "LIGHTNING",
    color: "#38bdf8",
    maxPerTurn: 4
  },
  ASHSHELL_BASTION: {
    id: "ASHSHELL_BASTION",
    name: "Blazing Carapace",
    trigger: TF_EVENTS.ON_SHIELD,
    triggerLabel: "ON_SHIELD",
    effectLabel: "Deal 40% of gained Shield as AoE Fire damage to all enemies.",
    element: "FIRE",
    color: "#fb923c",
    maxPerTurn: 3
  },
  NECRO_ECHO: {
    id: "NECRO_ECHO",
    name: "Grave Resonance",
    trigger: TF_EVENTS.ON_DISCARD,
    triggerLabel: "ON_DISCARD",
    effectLabel: "Trigger the top Spell Gem in Discard pile at 55% power.",
    element: "CHAOS",
    color: "#f472b6",
    maxPerTurn: 3
  },
  PYRO_FANG: {
    id: "PYRO_FANG",
    name: "Cinder Bite",
    trigger: TF_EVENTS.ON_ATTACK,
    triggerLabel: "ON_ATTACK",
    effectLabel: "Ignite target's tile (chaining Oil) & inflict +5 Burn damage.",
    element: "FIRE",
    color: "#f97316",
    maxPerTurn: 3
  },
  TIDECALL_AURA: {
    id: "TIDECALL_AURA",
    name: "Deluge Tide",
    trigger: TF_EVENTS.ON_CARD_PLAY,
    triggerLabel: "ON_CARD_PLAY",
    effectLabel: "Splash Water on a random enemy tile & gain +4 Party Shield.",
    element: "WATER",
    color: "#38bdf8",
    maxPerTurn: 3
  },
  STORM_CONDUIT: {
    id: "STORM_CONDUIT",
    name: "Storm Lattice",
    trigger: TF_EVENTS.ON_SPELL_CAST,
    triggerLabel: "ON_SPELL_CAST",
    effectLabel: "Electrify an occupied enemy tile (CONDUCT! chains on Wet).",
    element: "LIGHTNING",
    color: "#facc15",
    maxPerTurn: 3
  },
  CRIMSON_FEAST: {
    id: "CRIMSON_FEAST",
    name: "Sanguine Harvest",
    trigger: TF_EVENTS.ON_KILL,
    triggerLabel: "ON_KILL",
    effectLabel: "Heal all active creatures +8 HP & draw 1 card.",
    element: "BLOOD",
    color: "#fb7185",
    maxPerTurn: 3
  },
  SOLAR_MEND: {
    id: "SOLAR_MEND",
    name: "Radiant Surge",
    trigger: TF_EVENTS.ON_HEAL,
    triggerLabel: "ON_HEAL",
    effectLabel: "Deal 9 Fire dmg to front-most enemy & empower +2 ATK.",
    element: "FIRE",
    color: "#fde047",
    maxPerTurn: 3
  },
  PRISM_WARD: {
    id: "PRISM_WARD",
    name: "Mana Aegis",
    trigger: TF_EVENTS.ON_SHIELD,
    triggerLabel: "ON_SHIELD",
    effectLabel: "Gain +1 Mana (1/turn) & fortify lowest-HP ally +5 Shield.",
    element: "ARCANE",
    color: "#a78bfa",
    maxPerTurn: 1
  },
  // Conditional Macro Traits (Direction 2)
  MACRO_OVERLOAD_NOVA: {
    id: "MACRO_OVERLOAD_NOVA",
    name: "Macro: Overload Echo",
    isMacro: true,
    trigger: TF_EVENTS.ON_TILE_REACT,
    reactFilter: ["OVERLOAD"],
    triggerLabel: "MACRO [OVERLOAD -> CAST GEM]",
    effectLabel: "Auto-cast Cinder Flare at 75% power onto the overloaded tile.",
    element: "FIRE",
    color: "#f0abfc",
    maxPerTurn: 4
  },
  MACRO_CONDUCT_SIPHON: {
    id: "MACRO_CONDUCT_SIPHON",
    name: "Macro: Conduct Siphon",
    isMacro: true,
    trigger: TF_EVENTS.ON_TILE_REACT,
    reactFilter: ["CONDUCT"],
    triggerLabel: "MACRO [CONDUCT -> MANA & MEND]",
    effectLabel: "Heal lowest ally +6 HP & refund +1 Mana (1/turn).",
    element: "LIGHTNING",
    color: "#38bdf8",
    maxPerTurn: 2
  },
  MACRO_STEAM_FORTIFY: {
    id: "MACRO_STEAM_FORTIFY",
    name: "Macro: Steam Bastion",
    isMacro: true,
    trigger: TF_EVENTS.ON_TILE_REACT,
    reactFilter: ["STEAM"],
    triggerLabel: "MACRO [STEAM -> GUARD & STRIKE]",
    effectLabel: "Grant +6 Party Shield & deal 8 Arcane dmg to blinded foes.",
    element: "ARCANE",
    color: "#e2e8f0",
    maxPerTurn: 3
  },
  MACRO_SHIELD_SPARK: {
    id: "MACRO_SHIELD_SPARK",
    name: "Macro: Aegis Arc",
    isMacro: true,
    trigger: TF_EVENTS.ON_SHIELD,
    triggerLabel: "MACRO [SHIELD -> ELECTRIFY]",
    effectLabel: "Electrify a random occupied enemy tile & deal 5 Lightning dmg.",
    element: "LIGHTNING",
    color: "#facc15",
    maxPerTurn: 3
  },
  MACRO_DISCARD_FLOOD: {
    id: "MACRO_DISCARD_FLOOD",
    name: "Macro: Abyssal Tide",
    isMacro: true,
    trigger: TF_EVENTS.ON_DISCARD,
    triggerLabel: "MACRO [DISCARD -> TIDAL PULSE]",
    effectLabel: "Auto-cast Tidal Pulse (65% power) on the front row.",
    element: "WATER",
    color: "#7dd3fc",
    maxPerTurn: 3
  },
  MACRO_KILL_CASCADE: {
    id: "MACRO_KILL_CASCADE",
    name: "Macro: Blood Echo",
    isMacro: true,
    trigger: TF_EVENTS.ON_KILL,
    triggerLabel: "MACRO [KILL -> VOID SHATTER]",
    effectLabel: "Echo Void Shatter (70% power) onto the highest-HP survivor.",
    element: "CHAOS",
    color: "#e879f9",
    maxPerTurn: 3
  }
};

export const TRAIT_GEM_POOL = Object.keys(TF_TRAITS);
export const MACRO_TRAIT_IDS = Object.values(TF_TRAITS)
  .filter((t) => t.isMacro)
  .map((t) => t.id);

export const MUTATION_GENES = {
  PLASMA_SHELL: {
    id: "PLASMA_SHELL",
    name: "Plasma-Carapace",
    element: "LIGHTNING",
    color: "#38bdf8",
    auraColor: "#0ea5e9",
    crest: "horns",
    bonusShieldStart: 10,
    lightningMult: 0.2,
    desc: "Starts battles with +10 Shield · +20% Lightning Trigger Power"
  },
  IRIDESCENT_SLICK: {
    id: "IRIDESCENT_SLICK",
    name: "Iridescent Slick",
    element: "OIL",
    color: "#c084fc",
    auraColor: "#a855f7",
    crest: "fins",
    hpMult: 0.15,
    fireMult: 0.2,
    desc: "+15% Max HP · +20% Fire & Burn Power"
  },
  SOLAR_CROWN: {
    id: "SOLAR_CROWN",
    name: "Solar-Crowned",
    element: "FIRE",
    color: "#fde047",
    auraColor: "#f97316",
    crest: "halo",
    atkMult: 0.2,
    extraSocket: true,
    desc: "+20% ATK · Unlocks +1 Trait Socket (up to 4)"
  },
  ABYSSAL_CHROMA: {
    id: "ABYSSAL_CHROMA",
    name: "Abyssal Chroma",
    element: "CHAOS",
    color: "#f472b6",
    auraColor: "#e879f9",
    crest: "wings",
    extraSocket: true,
    allPowerMult: 0.15,
    desc: "+15% All Trait & Spell Power · +1 Trait Socket"
  },
  TIDAL_BLOOD: {
    id: "TIDAL_BLOOD",
    name: "Tidal-Blooded",
    element: "WATER",
    color: "#2dd4bf",
    auraColor: "#38bdf8",
    crest: "fins",
    waterMult: 0.25,
    bonusShieldStart: 6,
    desc: "+25% Water & Steam Power · +6 Start Shield"
  }
};

export const ATLAS_IDOLS = [
  {
    id: "slick_crucible",
    name: "Idol of the Slick Crucible",
    cost: 18,
    color: "#c084fc",
    upside: "All enemies start Oiled · +40% Loot Beam Tier",
    downside: "+25% Enemy ATK",
    mods: { startOiled: true, beamTierBonus: 1, enemyAtkMult: 0.25 }
  },
  {
    id: "monsoon_shrine",
    name: "Idol of Monsoon",
    cost: 18,
    color: "#38bdf8",
    upside: "Half of Arena starts Waterlogged · +1 Max Mana",
    downside: "Enemies start with +12 Shield",
    mods: { startWater: true, bonusMana: 1, enemyStartShield: 12 }
  },
  {
    id: "volatile_leylines",
    name: "Idol of Volatile Leylines",
    cost: 22,
    color: "#f0abfc",
    upside: "+50% Soul Shards · OVERLOAD! triggers +1 Overload Rank",
    downside: "Enemies gain +35% HP",
    mods: { shardMult: 0.5, overloadBonus: 1, enemyHpMult: 0.35 }
  },
  {
    id: "vaal_aegis",
    name: "Idol of Vaal Ward",
    cost: 24,
    color: "#fbbf24",
    upside: "Vaal Orbs have 0% Brick chance (Protected!)",
    downside: "No downside",
    mods: { noBrick: true }
  },
  {
    id: "twinned_abyss",
    name: "Idol of Twinned Hunts",
    cost: 25,
    color: "#fb7185",
    upside: "Spawns an extra Snareable Elite · +1 Altar Drop",
    downside: "Tougher encounters",
    mods: { extraElite: true, extraDrop: 1 }
  },
  {
    id: "chrono_delve",
    name: "Idol of Chrono Delve",
    cost: 28,
    color: "#4ade80",
    upside: "CHAIN x8+ draws +1 Card & +1 Mana (1/turn)",
    downside: "Enemies enrage +2 ATK each turn",
    mods: { chronoChain: true, enemyEnragePerTurn: 2 }
  }
];

export const ENEMY_COUNTER_TRAITS = {
  HYDRO_WARD: {
    id: "HYDRO_WARD",
    name: "Hydro-Ward",
    color: "#38bdf8",
    desc: "Splashes Water on itself when hit by Fire (clears Burn)."
  },
  STATIC_SIPHON: {
    id: "STATIC_SIPHON",
    name: "Static Siphon",
    color: "#facc15",
    desc: "Gains +8 Shield when shocked unless Steamed or Stunned."
  },
  PYRE_MARTYR: {
    id: "PYRE_MARTYR",
    name: "Pyre Martyr",
    color: "#fb923c",
    desc: "Deals 7 AoE Fire DMG to Party on death unless Snared!"
  },
  THORN_CARAPACE: {
    id: "THORN_CARAPACE",
    name: "Thorn Carapace",
    color: "#fb7185",
    desc: "Strikes back for 5 DMG on direct Physical attacks."
  }
};

export const CREATURE_TEMPLATES = {
  oilfang_slime: {
    tplId: "oilfang_slime",
    name: "Oilfang Slime",
    species: "Slime",
    icon: "🧪",
    color: "#c084fc",
    element: "OIL",
    hp: 46,
    atk: 9,
    traitId: "OILFANG_COAT",
    sharedTraitId: "PYRO_CHAIN",
    rarity: 2
  },
  voltspark_imp: {
    tplId: "voltspark_imp",
    name: "Voltspark Imp",
    species: "Imp",
    icon: "⚡",
    color: "#38bdf8",
    element: "LIGHTNING",
    hp: 38,
    atk: 12,
    traitId: "VOLTSPARK_SURGE",
    sharedTraitId: "THUNDER_ARC",
    rarity: 2
  },
  ashshell_tortoise: {
    tplId: "ashshell_tortoise",
    name: "Ashshell Tortoise",
    species: "Tortoise",
    icon: "🐢",
    color: "#fb923c",
    element: "FIRE",
    hp: 58,
    atk: 8,
    traitId: "ASHSHELL_BASTION",
    sharedTraitId: "FROST_AEGIS",
    rarity: 2
  },
  necroscribe: {
    tplId: "necroscribe",
    name: "Necroscribe",
    species: "Wraith",
    icon: "📜",
    color: "#f472b6",
    element: "CHAOS",
    hp: 40,
    atk: 11,
    traitId: "NECRO_ECHO",
    sharedTraitId: "ECHO_WEAVER",
    rarity: 3
  },
  pyro_newt: {
    tplId: "pyro_newt",
    name: "Pyro-Newt",
    species: "Newt",
    icon: "🦎",
    color: "#f97316",
    element: "FIRE",
    hp: 42,
    atk: 13,
    traitId: "PYRO_FANG",
    sharedTraitId: "PYRO_CHAIN",
    rarity: 2
  },
  tidecaller_toad: {
    tplId: "tidecaller_toad",
    name: "Tidecaller Toad",
    species: "Toad",
    icon: "🐸",
    color: "#38bdf8",
    element: "WATER",
    hp: 48,
    atk: 9,
    traitId: "TIDECALL_AURA",
    sharedTraitId: "VERDANT_BOUNTY",
    rarity: 1
  },
  storm_crow: {
    tplId: "storm_crow",
    name: "Storm Crow",
    species: "Avian",
    icon: "🦅",
    color: "#facc15",
    element: "LIGHTNING",
    hp: 40,
    atk: 12,
    traitId: "STORM_CONDUIT",
    sharedTraitId: "THUNDER_ARC",
    rarity: 3
  },
  bloodleech_bat: {
    tplId: "bloodleech_bat",
    name: "Bloodleech Bat",
    species: "Bat",
    icon: "🦇",
    color: "#fb7185",
    element: "BLOOD",
    hp: 38,
    atk: 11,
    traitId: "CRIMSON_FEAST",
    sharedTraitId: "BLOOD_SYPHON",
    rarity: 3
  },
  solar_stag: {
    tplId: "solar_stag",
    name: "Solar Stag",
    species: "Stag",
    icon: "🦌",
    color: "#fde047",
    element: "FIRE",
    hp: 50,
    atk: 11,
    traitId: "SOLAR_MEND",
    sharedTraitId: "VERDANT_BOUNTY",
    rarity: 4
  },
  prism_golem: {
    tplId: "prism_golem",
    name: "Prism Golem",
    species: "Golem",
    icon: "💎",
    color: "#a78bfa",
    element: "ARCANE",
    hp: 62,
    atk: 10,
    traitId: "PRISM_WARD",
    sharedTraitId: "OVERCLOCK_HAULER",
    rarity: 5
  }
};

export const SHOP_MONSTER_MAP = {
  water_geyser: { tplId: "tidecaller_toad", cardId: "tidal_pulse" },
  oil_flask: { tplId: "oilfang_slime", cardId: "pitch_vial" },
  ember_lance: { tplId: "pyro_newt", cardId: "cinder_flare" },
  storm_coil: { tplId: "voltspark_imp", cardId: "spark_bolt" },
  frost_prism: { tplId: "ashshell_tortoise", cardId: "tactical_guard" },
  solar_orb: { tplId: "necroscribe", cardId: "void_shatter" }
};

export const PARTY_RESONANCES = [
  {
    id: "TEMPEST_PYRE",
    name: "Tempest Pyre",
    icon: "⚡🔥",
    reqElements: ["FIRE", "LIGHTNING"],
    color: "#f0abfc",
    desc: "OVERLOAD! deals +35% AoE DMG & refunds +1 Mana (1/turn)."
  },
  {
    id: "SLICK_INFERNO",
    name: "Slick Inferno",
    icon: "🛢️🔥",
    reqElements: ["OIL", "FIRE"],
    color: "#fb923c",
    desc: "Igniting Oil deals +5 Burn DMG & grants Party +4 Shield per target."
  },
  {
    id: "CONDUCTIVE_DELUGE",
    name: "Conductive Deluge",
    icon: "💧⚡",
    reqElements: ["WATER", "LIGHTNING"],
    color: "#38bdf8",
    desc: "CONDUCT! arcs stun wet targets & sap -25% Enemy ATK."
  },
  {
    id: "AEGIS_CRUCIBLE",
    name: "Aegis Crucible",
    icon: "🛡️✨",
    reqElements: ["FIRE", "CHAOS"],
    color: "#fde047",
    desc: "Chain Milestones (x3, x6, x9, x12) deal +50% bonus Surge DMG."
  }
];

export function getShopDisplayInfo(weaponId) {
  const w = WEAPON_DEFS[weaponId];
  const map = SHOP_MONSTER_MAP[weaponId];
  const tpl = map ? CREATURE_TEMPLATES[map.tplId] : null;
  const trait = tpl ? TF_TRAITS[tpl.traitId] : null;
  return {
    weapon: w,
    creature: tpl,
    trait,
    cost: w?.cost ?? 4,
    label: tpl ? `${tpl.icon} ${tpl.name}` : w?.name || weaponId,
    sub: trait ? `${trait.triggerLabel}: ${trait.effectLabel}` : w?.desc || ""
  };
}

export const CARD_DEFS = {
  strike_command: {
    id: "strike_command",
    name: "Command Strike",
    kind: "ORDER",
    cost: 1,
    targetMode: "ENEMY",
    element: "PHYSICAL",
    tier: 1,
    icon: "⚔️",
    color: "#e2e8f0",
    desc: "Active Party Leader strikes target for 100% ATK (+6 bonus)."
  },
  kinetic_shove: {
    id: "kinetic_shove",
    name: "Kinetic Shove",
    kind: "ORDER",
    cost: 1,
    targetMode: "ENEMY",
    element: "PHYSICAL",
    tier: 1,
    icon: "💥",
    color: "#fbbf24",
    desc: "Deal 8 DMG & knock enemy into an adjacent tile (triggers floor hazards or +6 Collision!)."
  },
  tactical_guard: {
    id: "tactical_guard",
    name: "Tactical Guard",
    kind: "ORDER",
    cost: 1,
    targetMode: "NONE",
    element: "DEF",
    tier: 1,
    icon: "🛡️",
    color: "#60a5fa",
    desc: "Grant +10 Shield to all active party creatures (triggers ON_SHIELD)."
  },
  cycle_tome: {
    id: "cycle_tome",
    name: "Cycle Tome",
    kind: "ORDER",
    cost: 1,
    targetMode: "NONE",
    element: "ARCANE",
    tier: 1,
    icon: "📖",
    color: "#c084fc",
    desc: "Draw 2 cards, then discard 1 card from hand (triggers ON_DISCARD)."
  },
  hydro_splash: {
    id: "hydro_splash",
    name: "Hydro Splash",
    kind: "ORDER",
    cost: 1,
    targetMode: "TILE",
    element: "WATER",
    tier: 1,
    icon: "💧",
    color: "#38bdf8",
    desc: "Flood target tile with Water (Wet/Slippery) & deal 6 dmg."
  },
  pitch_vial: {
    id: "pitch_vial",
    name: "Pitch Vial",
    kind: "ORDER",
    cost: 1,
    targetMode: "TILE",
    element: "OIL",
    tier: 1,
    icon: "🛢️",
    color: "#a855f7",
    desc: "Coat tile in Oil (or transmute Water to Oil) & deal 6 dmg."
  },
  capture_snare: {
    id: "capture_snare",
    name: "Wild Capture Snare",
    kind: "ORDER",
    cost: 1,
    targetMode: "ENEMY",
    element: "UTILITY",
    tier: 2,
    icon: "🕸️",
    color: "#2dd4bf",
    desc: "If enemy HP ≤ 35% (non-Boss), capture into a Chromatic Egg (status-coated foes grant Mutation Genes!)."
  },
  spark_bolt: {
    id: "spark_bolt",
    name: "Spark Bolt Gem",
    kind: "SPELL_GEM",
    cost: 1,
    targetMode: "TILE",
    element: "LIGHTNING",
    tier: 1,
    basePower: 12,
    icon: "⚡",
    color: "#38bdf8",
    desc: "Deal {P} Lightning dmg & electrify tile (CONDUCT! on Wet, OVERLOAD! on Fire/Oil)."
  },
  cinder_flare: {
    id: "cinder_flare",
    name: "Cinder Flare Gem",
    kind: "SPELL_GEM",
    cost: 1,
    targetMode: "TILE",
    element: "FIRE",
    tier: 1,
    basePower: 13,
    icon: "🔥",
    color: "#f97316",
    desc: "Deal {P} Fire dmg & ignite tile (chain-burns connected Oil!)."
  },
  tidal_pulse: {
    id: "tidal_pulse",
    name: "Tidal Pulse Gem",
    kind: "SPELL_GEM",
    cost: 1,
    targetMode: "TILE",
    element: "WATER",
    tier: 1,
    basePower: 9,
    icon: "🌊",
    color: "#7dd3fc",
    desc: "Deal {P} AoE Water dmg to row & flood target + neighbor tile with Water."
  },
  vital_surge: {
    id: "vital_surge",
    name: "Vital Surge Gem",
    kind: "SPELL_GEM",
    cost: 1,
    targetMode: "NONE",
    element: "NATURE",
    tier: 1,
    basePower: 8,
    icon: "🌿",
    color: "#4ade80",
    desc: "Heal party +{P} HP & grant +{S} Shield (triggers ON_HEAL + ON_SHIELD)."
  },
  void_shatter: {
    id: "void_shatter",
    name: "Void Shatter Gem",
    kind: "SPELL_GEM",
    cost: 2,
    targetMode: "TILE",
    element: "CHAOS",
    tier: 2,
    basePower: 18,
    icon: "🔮",
    color: "#f472b6",
    desc: "Deal {P} Chaos dmg, discard 1 card (ON_DISCARD) & draw 1 card."
  }
};

export const SPELL_GEM_IDS = ["spark_bolt", "cinder_flare", "tidal_pulse", "vital_surge", "void_shatter"];

export function createTraitGem(traitId, uid, tier = 1, corrupted = false) {
  const trait = TF_TRAITS[traitId] || TF_TRAITS.VOLTSPARK_SURGE;
  return {
    uid,
    traitId: trait.id,
    name: trait.name,
    element: trait.element,
    color: trait.color,
    isMacro: Boolean(trait.isMacro),
    tier,
    corrupted,
    powerMult: corrupted ? 1.5 : 1 + (tier - 1) * 0.25,
    extraTriggers: corrupted ? 1 : 0
  };
}

export function createMonsterInstance(tplId, uid, starTier = 1, fusedTraitId = null, opts = {}) {
  const tpl = CREATURE_TEMPLATES[tplId] || CREATURE_TEMPLATES.oilfang_slime;
  const starMult = starTier === 3 ? 2.1 : starTier === 2 ? 1.45 : 1.0;
  const gene = opts.mutationGeneId ? MUTATION_GENES[opts.mutationGeneId] : null;
  const hpMult = 1 + (gene?.hpMult || 0);
  const atkMult = 1 + (gene?.atkMult || 0);
  const maxHp = Math.round(tpl.hp * starMult * hpMult);
  const atk = Math.round(tpl.atk * starMult * atkMult);
  const baseSockets = 3 + (gene?.extraSocket || starTier >= 2 ? 1 : 0);
  const socketCapacity = Math.min(4, opts.socketCapacity || baseSockets);
  const socketedGems = Array.isArray(opts.socketedGems) ? [...opts.socketedGems] : [];
  // Migrate fusedTraitId cleanly into first socket if provided and sockets exist
  if (fusedTraitId && socketedGems.length === 0) {
    socketedGems.push(createTraitGem(fusedTraitId, `${uid}_g0`, 1, false));
  }

  return {
    uid,
    tplId: tpl.tplId,
    name: opts.name || tpl.name,
    species: tpl.species,
    donorSpecies: opts.donorSpecies || null,
    icon: tpl.icon,
    color: opts.color || tpl.color,
    secondaryColor: opts.secondaryColor || gene?.auraColor || tpl.color,
    element: tpl.element,
    starTier,
    hp: maxHp,
    maxHp,
    atk,
    shield: 0,
    tempAtk: 0,
    traitId: tpl.traitId,
    fusedTraitId,
    sharedTraitId: tpl.sharedTraitId,
    mutationGeneId: gene?.id || null,
    isShiny: Boolean(opts.isShiny || gene),
    socketCapacity,
    socketedGems
  };
}

export function fuseMonsters(primary, donor, newUid, bonusMutationId = null) {
  const base = { ...primary };
  base.uid = newUid;
  base.name = `${primary.name.split(" ")[0]}-${donor.name.split(" ")[0]}`;
  base.color = blendHex(primary.color, donor.color);
  base.secondaryColor = donor.color;
  base.donorSpecies = donor.species;
  base.maxHp = primary.maxHp + Math.round(donor.maxHp * 0.28);
  base.hp = base.maxHp;
  base.atk = primary.atk + Math.round(donor.atk * 0.24);
  base.fusedTraitId = donor.traitId;

  const geneId = primary.mutationGeneId || donor.mutationGeneId || bonusMutationId || null;
  const gene = geneId ? MUTATION_GENES[geneId] : null;
  if (gene) {
    base.mutationGeneId = gene.id;
    base.isShiny = true;
    base.secondaryColor = gene.auraColor;
  }

  // Unlock up to 4 Trait Sockets when breeding hybrids!
  base.socketCapacity = Math.min(4, Math.max(primary.socketCapacity || 3, donor.socketCapacity || 3, 3) + 1);
  const combinedGems = [...(primary.socketedGems || []), ...(donor.socketedGems || [])];
  // Ensure donor's innate trait is also preserved as a socketed gem if not already present
  if (!combinedGems.some((g) => g.traitId === donor.traitId)) {
    combinedGems.unshift(createTraitGem(donor.traitId, `${newUid}_df`, donor.starTier || 1, false));
  }
  base.socketedGems = combinedGems.slice(0, base.socketCapacity);
  base.overflowGems = combinedGems.slice(base.socketCapacity);
  return base;
}

export function getMonsterTraitList(monster) {
  const seen = new Set();
  const list = [];
  const push = (traitId, gem = null) => {
    if (!traitId || !TF_TRAITS[traitId]) return;
    if (seen.has(traitId) && !gem?.corrupted) return;
    seen.add(traitId);
    list.push({ trait: TF_TRAITS[traitId], gem });
  };
  push(monster.traitId, null);
  for (const gem of monster.socketedGems || []) {
    push(gem.traitId, gem);
  }
  if (monster.fusedTraitId) {
    push(monster.fusedTraitId, null);
  }
  return list;
}

export function renderChimeraSvg(monster, size = 44) {
  const c1 = monster.color || "#c084fc";
  const c2 = monster.secondaryColor || "#38bdf8";
  const gene = monster.mutationGeneId ? MUTATION_GENES[monster.mutationGeneId] : null;
  const crest = gene?.crest || (monster.donorSpecies ? "horns" : "none");
  const species = monster.species || "Slime";

  let bodyPath = `<path d="M12 34 C10 20 18 12 24 12 C30 12 38 20 36 34 C32 38 16 38 12 34 Z" fill="${c1}" stroke="#f8fafc" stroke-width="1.6"/>`;
  if (species === "Tortoise" || species === "Golem") {
    bodyPath = `<rect x="11" y="14" width="26" height="22" rx="7" fill="${c1}" stroke="#f8fafc" stroke-width="1.6"/><path d="M14 24 H34" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (species === "Avian" || species === "Bat" || species === "Wraith") {
    bodyPath = `<path d="M8 18 L18 22 L24 12 L30 22 L40 18 L34 34 L24 38 L14 34 Z" fill="${c1}" stroke="#f8fafc" stroke-width="1.5"/>`;
  } else if (species === "Imp" || species === "Newt" || species === "Stag") {
    bodyPath = `<path d="M15 36 L14 20 L24 11 L34 20 L33 36 Z" fill="${c1}" stroke="#f8fafc" stroke-width="1.6"/>`;
  }

  let crestSvg = "";
  if (crest === "horns") {
    crestSvg = `<path d="M16 14 L11 6 L20 12 M32 14 L37 6 L28 12" fill="none" stroke="${c2}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (crest === "fins") {
    crestSvg = `<path d="M12 24 L5 18 L11 30 M36 24 L43 18 L37 30" fill="${c2}" fill-opacity="0.85" stroke="#e2e8f0" stroke-width="1.2"/>`;
  } else if (crest === "halo") {
    crestSvg = `<ellipse cx="24" cy="7.5" rx="10" ry="2.6" fill="none" stroke="#fde047" stroke-width="2"/>`;
  } else if (crest === "wings") {
    crestSvg = `<path d="M12 22 L4 11 L13 15 M36 22 L44 11 L35 15" fill="${c2}" fill-opacity="0.82" stroke="#f8fafc" stroke-width="1.2"/>`;
  }

  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" style="flex-shrink:0;">
    <defs>
      <radialGradient id="cg_${monster.uid}" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="${c2}" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="#090e19" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="24" cy="24" r="22" fill="url(#cg_${monster.uid})"/>
    ${crestSvg}
    ${bodyPath}
    <circle cx="19" cy="23" r="2.3" fill="#0f172a"/>
    <circle cx="29" cy="23" r="2.3" fill="#0f172a"/>
    <circle cx="19.6" cy="22.4" r="0.9" fill="#fef08a"/>
    <circle cx="29.6" cy="22.4" r="0.9" fill="#fef08a"/>
    ${monster.isShiny ? `<path d="M38 10 L40 6 L42 10 L46 12 L42 14 L40 18 L38 14 L34 12 Z" fill="#fde047"/>` : ""}
  </svg>`;
}

export function computeCardPower(card) {
  const def = CARD_DEFS[card.defId];
  const base = def?.basePower || 10;
  const tierMult = 1 + ((card.tier || 1) - 1) * 0.45;
  const vaalMult = card.corrupted ? (card.valueMult || 2.5) : 1.0;
  return Math.round(base * tierMult * vaalMult);
}

export function getCardDisplay(card) {
  if (card.kind === "SUMMON") {
    const trait = TF_TRAITS[card.traitId];
    const fTrait = card.fusedTraitId ? TF_TRAITS[card.fusedTraitId] : null;
    return {
      name: `Summon: ${card.name}`,
      icon: card.icon || "🧬",
      color: card.color || "#34d399",
      cost: 1,
      kind: "SUMMON",
      targetMode: "NONE",
      desc: `Deploy/Empower ${card.name} (${card.starTier}★). Trait: ${trait?.name || ""}${fTrait ? ` + ${fTrait.name}` : ""}.`
    };
  }
  const def = CARD_DEFS[card.defId];
  const tierInfo = VB_CONFIG.TIERS[Math.min(7, card.tier || 1)];
  const power = computeCardPower(card);
  const shieldPower = Math.round(power * 0.85);
  let desc = def.desc.replace("{P}", String(power)).replace("{S}", String(shieldPower));
  if (card.corrupted) desc += " [VAAL CORRUPTED]";
  return {
    name: card.customName || `${def.name}${card.tier > 1 ? ` T${card.tier}` : ""}`,
    icon: def.icon,
    color: card.tier >= 3 ? (tierInfo?.color || def.color) : def.color,
    cost: def.cost,
    kind: def.kind,
    targetMode: def.targetMode,
    desc
  };
}

export const ENEMY_ARCHETYPES = [
  { id: "ash_hound", name: "Ash Hound", icon: "🐺", color: "#f97316", hp: 34, atk: 9, element: "FIRE", roles: ["ATTACK", "HAZARD_OIL"] },
  { id: "mire_toad", name: "Mire Lurker", icon: "🐸", color: "#38bdf8", hp: 40, atk: 8, element: "WATER", roles: ["ATTACK", "HAZARD_WATER", "SHIELD"] },
  { id: "coil_wisp", name: "Coil Wisp", icon: "⚡", color: "#facc15", hp: 30, atk: 11, element: "LIGHTNING", roles: ["ATTACK", "AOE_ZAP"] },
  { id: "slag_brute", name: "Slag Brute", icon: "👹", color: "#fb7185", hp: 52, atk: 12, element: "PHYSICAL", roles: ["ATTACK", "SHIELD"] },
  { id: "void_acolyte", name: "Vaal Acolyte", icon: "🧙", color: "#c084fc", hp: 38, atk: 10, element: "CHAOS", roles: ["HAZARD_OIL", "AOE_ZAP", "SHIELD"], isElite: true }
];

export const FLOOR_BOSSES = [
  { id: "boss_overlord", name: "Nether Pyrelord", icon: "👑", color: "#ef4444", hp: 135, atk: 15, element: "FIRE" },
  { id: "boss_tempest", name: "Storm Sovereign", icon: "🌩️", color: "#38bdf8", hp: 165, atk: 17, element: "LIGHTNING" },
  { id: "boss_vaal", name: "Vaal Architect", icon: "🗿", color: "#e879f9", hp: 205, atk: 19, element: "CHAOS" }
];

export { WEAPON_DEFS, TRAITS, VB_CONFIG };
