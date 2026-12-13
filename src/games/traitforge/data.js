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
    maxPerTurn: 3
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
    effectLabel: "Trigger the top Spell Gem in Discard pile at 50% power.",
    element: "CHAOS",
    color: "#f472b6",
    maxPerTurn: 3
  },
  PYRO_FANG: {
    id: "PYRO_FANG",
    name: "Cinder Bite",
    trigger: TF_EVENTS.ON_ATTACK,
    triggerLabel: "ON_ATTACK",
    effectLabel: "Ignite target's tile (chaining Oil) & inflict +4 Burn damage.",
    element: "FIRE",
    color: "#f97316",
    maxPerTurn: 3
  },
  TIDECALL_AURA: {
    id: "TIDECALL_AURA",
    name: "Deluge Tide",
    trigger: TF_EVENTS.ON_CARD_PLAY,
    triggerLabel: "ON_CARD_PLAY",
    effectLabel: "Splash Water on a random enemy tile & gain +3 Party Shield.",
    element: "WATER",
    color: "#38bdf8",
    maxPerTurn: 2
  },
  STORM_CONDUIT: {
    id: "STORM_CONDUIT",
    name: "Storm Lattice",
    trigger: TF_EVENTS.ON_SPELL_CAST,
    triggerLabel: "ON_SPELL_CAST",
    effectLabel: "Electrify an occupied enemy tile (CONDUCT! chains on Wet).",
    element: "LIGHTNING",
    color: "#facc15",
    maxPerTurn: 2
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
    effectLabel: "Deal 8 Fire dmg to front-most enemy & empower +2 ATK.",
    element: "FIRE",
    color: "#fde047",
    maxPerTurn: 3
  },
  PRISM_WARD: {
    id: "PRISM_WARD",
    name: "Mana Aegis",
    trigger: TF_EVENTS.ON_SHIELD,
    triggerLabel: "ON_SHIELD",
    effectLabel: "Gain +1 Mana (1/turn) & fortify lowest-HP ally +4 Shield.",
    element: "ARCANE",
    color: "#a78bfa",
    maxPerTurn: 1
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
    desc: "If enemy HP ≤ 30% (non-Boss), capture into a Mutated Egg! Else deal 8 dmg."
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

export function createMonsterInstance(tplId, uid, starTier = 1, fusedTraitId = null) {
  const tpl = CREATURE_TEMPLATES[tplId] || CREATURE_TEMPLATES.oilfang_slime;
  const starMult = starTier === 3 ? 2.1 : starTier === 2 ? 1.45 : 1.0;
  const maxHp = Math.round(tpl.hp * starMult);
  const atk = Math.round(tpl.atk * starMult);
  return {
    uid,
    tplId: tpl.tplId,
    name: tpl.name,
    species: tpl.species,
    icon: tpl.icon,
    color: tpl.color,
    element: tpl.element,
    starTier,
    hp: maxHp,
    maxHp,
    atk,
    shield: 0,
    tempAtk: 0,
    traitId: tpl.traitId,
    fusedTraitId,
    sharedTraitId: tpl.sharedTraitId
  };
}

export function fuseMonsters(primary, donor, newUid) {
  const base = { ...primary };
  base.uid = newUid;
  base.name = `${primary.name.split(" ")[0]}-${donor.name.split(" ")[0]}`;
  base.color = blendHex(primary.color, donor.color);
  base.maxHp = primary.maxHp + Math.round(donor.maxHp * 0.25);
  base.hp = base.maxHp;
  base.atk = primary.atk + Math.round(donor.atk * 0.2);
  base.fusedTraitId = donor.traitId;
  return base;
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
  { id: "void_acolyte", name: "Vaal Acolyte", icon: "🧙", color: "#c084fc", hp: 36, atk: 10, element: "CHAOS", roles: ["HAZARD_OIL", "AOE_ZAP", "SHIELD"], isElite: true }
];

export const FLOOR_BOSSES = [
  { id: "boss_overlord", name: "Nether Pyrelord", icon: "👑", color: "#ef4444", hp: 135, atk: 15, element: "FIRE" },
  { id: "boss_tempest", name: "Storm Sovereign", icon: "🌩️", color: "#38bdf8", hp: 165, atk: 17, element: "LIGHTNING" },
  { id: "boss_vaal", name: "Vaal Architect", icon: "🗿", color: "#e879f9", hp: 205, atk: 19, element: "CHAOS" }
];

export { WEAPON_DEFS, TRAITS, VB_CONFIG };
