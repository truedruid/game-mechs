import { SimulationBus } from "../../shared/core.js";
import { FloorGridSystem, ReactionRules } from "../../shared/combat.js";
import { audio } from "../../shared/audio.js";
import { hashSeed } from "../../shared/data.js";
import { mulberry32 } from "../../shared/rng.js";
import { VaultForge } from "../../shared/mechanics-forge.js";
import { VaultHooks } from "../../shared/hooks.js";
import {
  banishSlot,
  buySlot,
  executeShopRoll,
  openPendingCache,
  offerWaveRelics,
  selectRelic,
  sellWeapon
} from "../../shared/shop.js";
import {
  ATLAS_IDOLS,
  CARD_DEFS,
  CREATURE_TEMPLATES,
  ENEMY_ARCHETYPES,
  ENEMY_COUNTER_TRAITS,
  FLOOR_BOSSES,
  MACRO_TRAIT_IDS,
  MUTATION_GENES,
  PARTY_RESONANCES,
  SHOP_MONSTER_MAP,
  SPELL_GEM_IDS,
  TF_EVENTS,
  TF_TRAITS,
  TRAIT_GEM_POOL,
  VB_CONFIG,
  WEAPON_DEFS,
  computeCardPower,
  createMonsterInstance,
  createTraitGem,
  fuseMonsters,
  getCardDisplay,
  getMonsterTraitList
} from "./data.js";

export const ARENA_W = 360;
export const ARENA_H = 240;
export const ARENA_COLS = 3;
export const ARENA_ROWS = 2;
export const TILE_W = ARENA_W / ARENA_COLS;
export const TILE_H = ARENA_H / ARENA_ROWS;
export const MAX_CHAIN_TRIGGERS = 24;
const SANCTUARY_KEY = "tf_abyss_sanctuary_v1";
const RECORDS_KEY = "tf_abyss_records_v1";

function safeReadStorage(key, fallback) {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return fallback;
    const raw = ls.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, val) {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return;
    ls.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

function wrapPrng(rngFn, initialSeed) {
  let nonce = 0;
  return {
    seed: initialSeed >>> 0,
    get nonce() {
      return nonce;
    },
    next() {
      nonce++;
      return rngFn();
    },
    int(min, max) {
      return Math.floor(this.next() * (max - min + 1)) + min;
    },
    pick(arr) {
      if (!arr || arr.length === 0) return null;
      return arr[Math.floor(this.next() * arr.length)];
    },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = this.int(0, i);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }
  };
}

function buildFiniteMonsterPool() {
  const pool = [];
  for (const id of Object.keys(WEAPON_DEFS)) {
    for (let i = 0; i < 6; i++) pool.push(id);
  }
  return pool;
}

export class TraitForgeAbyssEngine {
  constructor(seed, hooks = {}) {
    this.seedStr = String(seed || "1337");
    this.numericSeed = hashSeed(this.seedStr);
    this.rng = mulberry32(this.numericSeed);
    this.shopRng = mulberry32(this.numericSeed ^ 0x9e3779b9);
    this.forgeRng = mulberry32(this.numericSeed ^ 0x85ebca6b);
    this.floorRng = mulberry32(this.numericSeed ^ 0xc2b2ae35);

    this.prng = wrapPrng(this.forgeRng, this.numericSeed ^ 0x85ebca6b);
    this.hooks = hooks;
    this.destroyed = false;
    this._timers = new Set();

    this.floor = new FloorGridSystem(ARENA_W, ARENA_H, 12, this.floorRng);
    this.reactions = new ReactionRules(this.rng);
    this.simBus = new SimulationBus(8);

    this.lightningArcs = [];
    this.shockRings = [];
    this.particles = [];

    // Endless Abyssal Delve state
    this.floorNum = 1; // Depth 1..infinity
    this.battleNum = 1; // 1..3 normal/elite, 4 boss
    this.turnNum = 1;
    this.phase = "COMBAT";
    this.intermissionTab = "FORGE"; // FORGE | ATLAS | LAB | SHOP | PITY
    this.isResolving = false;
    this.selectedCardUid = null;
    this.selectedPartySlot = 0;
    this.fusionReady = true;

    this.gold = 16;
    this.mana = 3;
    this.maxMana = 3;
    this.chainCount = 0;
    this.bestChain = 0;
    this.totalKills = 0;
    this.flashSurgeActive = false;
    this.flashSurgeUsedFloor = false;
    this.lastCascadeDmg = 0;
    this.lastCascadeReactions = 0;

    this.logs = [];
    this.nextUid = 100;

    // Roster & 3-slot Active Party (each starts with 3 sockets; hybrids unlock 4th)
    this.roster = [
      createMonsterInstance("oilfang_slime", this._uid("mon"), 1),
      createMonsterInstance("voltspark_imp", this._uid("mon"), 1),
      createMonsterInstance("ashshell_tortoise", this._uid("mon"), 1),
      createMonsterInstance("necroscribe", this._uid("mon"), 1)
    ];
    this.partyUids = [this.roster[0].uid, this.roster[1].uid, this.roster[2].uid];

    // Direction 2: Socketable Trait Gems & Macro Stash
    this.traitStash = [
      createTraitGem("MACRO_OVERLOAD_NOVA", this._uid("tgem"), 1, false),
      createTraitGem("MACRO_SHIELD_SPARK", this._uid("tgem"), 1, false),
      createTraitGem("STORM_CONDUIT", this._uid("tgem"), 1, false)
    ];
    this.selectedTraitGemUid = this.traitStash[0].uid;

    // Direction 2: PoE Atlas-Style 4-Slot Idol Board
    this.ownedAtlasIdols = ["slick_crucible"];
    this.equippedAtlasIdols = [];

    // Direction 3: Persistent Monster Sanctuary (localStorage)
    const savedSanctuary = safeReadStorage(SANCTUARY_KEY, []);
    this.sanctuary = Array.isArray(savedSanctuary) ? savedSanctuary : [];
    this.sanctuaryImportUsed = false;
    const rec = safeReadStorage(RECORDS_KEY, { bestDepth: 1, bestChain: 0 });
    this.records = {
      bestDepth: Number(rec?.bestDepth) || 1,
      bestChain: Number(rec?.bestChain) || 0
    };

    // Deckbuilder piles
    this.masterDeck = this._createStarterDeck();
    this.drawPile = [];
    this.hand = [];
    this.discardPile = [];
    this.banishedCardIds = new Set();

    this.pendingEggs = [];
    this.lastHatched = [];

    this.forgeGame = {
      fsm: "IDLE",
      gold: 0,
      shards: 45,
      pity: 0,
      softPity: 6,
      hardPity: 10,
      guaranteeNextFeatured: false,
      prestigeLvl: 0,
      flashUntil: 0,
      ownedIdols: [],
      equippedIdols: [],
      altarDrops: [],
      mergeGrid: new Array(12).fill(null),
      selectedSlot: null,
      auditLog: [],
      uidCounter: 1,
      mergeCombo: 0,
      isAutoMerging: false,
      _comboTimer: null
    };
    this.stateMgr = this._createVaultStateAdapter();
    this.lastPackResults = [];
    this.lastVaalResult = null;
    this.forgeBanner = "";

    this.shopBanner = "";
    this.cacheStatus = "";
    this.shopGame = {
      rng: this.shopRng,
      rollState: "IDLE",
      gold: this.gold,
      wave: 1,
      pool: buildFiniteMonsterPool(),
      shopSlots: [null, null, null, null],
      banishes: 2,
      banishedIds: new Set(),
      freeRerolls: 1,
      rerollCount: 0,
      pendingCaches: 1,
      relics: [],
      offeredRelics: [],
      stats: { merges: 0 },
      nextUid: 1,
      player: {
        weapons: [
          { uid: 1, id: "oil_flask", tier: 1, cdTimer: 0 },
          { uid: 2, id: "storm_coil", tier: 1, cdTimer: 0 },
          { uid: 3, id: "frost_prism", tier: 1, cdTimer: 0 }
        ]
      }
    };

    this.enemies = [];
    this.turnTraitCounts = {};
    this.manaGainedFromPrismTurn = false;
    this._tempestManaRefundedTurn = false;
    this._chronoBonusUsedTurn = false;
    this._conductManaUsedTurn = false;

    this._bindReactionBridge();
    this.startBattle(1, 1);
  }

  _uid(prefix = "id") {
    return `${prefix}_${this.nextUid++}`;
  }

  _scheduleTimeout(fn, ms) {
    if (this.destroyed) return null;
    const id = globalThis.setTimeout(() => {
      this._timers.delete(id);
      if (!this.destroyed) fn();
    }, ms);
    this._timers.add(id);
    return id;
  }

  destroy() {
    this.destroyed = true;
    for (const id of this._timers) globalThis.clearTimeout(id);
    this._timers.clear();
    if (this.forgeGame._comboTimer) {
      globalThis.clearTimeout(this.forgeGame._comboTimer);
      this.forgeGame._comboTimer = null;
    }
    this.simBus.clearAll();
  }

  log(cls, text) {
    this.logs.unshift({ cls, text, id: this.nextUid++ });
    if (this.logs.length > 70) this.logs.pop();
  }

  _updateRecords() {
    let changed = false;
    if (this.floorNum > this.records.bestDepth) {
      this.records.bestDepth = this.floorNum;
      changed = true;
    }
    if (this.bestChain > this.records.bestChain) {
      this.records.bestChain = this.bestChain;
      changed = true;
    }
    if (changed) safeWriteStorage(RECORDS_KEY, this.records);
  }

  getAtlasMods() {
    const sum = {
      startOiled: false,
      startWater: false,
      beamTierBonus: 0,
      enemyAtkMult: 0,
      enemyHpMult: 0,
      bonusMana: 0,
      enemyStartShield: 0,
      shardMult: 0,
      overloadBonus: 0,
      noBrick: false,
      extraElite: false,
      extraDrop: 0,
      chronoChain: false,
      enemyEnragePerTurn: 0
    };
    for (const id of this.equippedAtlasIdols) {
      const idol = ATLAS_IDOLS.find((x) => x.id === id);
      if (!idol) continue;
      const m = idol.mods;
      if (m.startOiled) sum.startOiled = true;
      if (m.startWater) sum.startWater = true;
      if (m.noBrick) sum.noBrick = true;
      if (m.extraElite) sum.extraElite = true;
      if (m.chronoChain) sum.chronoChain = true;
      sum.beamTierBonus += m.beamTierBonus || 0;
      sum.enemyAtkMult += m.enemyAtkMult || 0;
      sum.enemyHpMult += m.enemyHpMult || 0;
      sum.bonusMana += m.bonusMana || 0;
      sum.enemyStartShield += m.enemyStartShield || 0;
      sum.shardMult += m.shardMult || 0;
      sum.overloadBonus += m.overloadBonus || 0;
      sum.extraDrop += m.extraDrop || 0;
      sum.enemyEnragePerTurn += m.enemyEnragePerTurn || 0;
    }
    return sum;
  }

  _createStarterDeck() {
    const ids = [
      "strike_command",
      "kinetic_shove",
      "tactical_guard",
      "tactical_guard",
      "cycle_tome",
      "hydro_splash",
      "pitch_vial",
      "capture_snare",
      "spark_bolt",
      "spark_bolt",
      "cinder_flare",
      "vital_surge"
    ];
    return ids.map((defId) => ({
      uid: this._uid("card"),
      defId,
      kind: CARD_DEFS[defId].kind,
      tier: CARD_DEFS[defId].tier || 1,
      corrupted: false,
      valueMult: 1
    }));
  }

  _createVaultStateAdapter() {
    const engine = this;
    return {
      game: this.forgeGame,
      prng: this.prng,
      getFavorMult() {
        const atlas = engine.getAtlasMods();
        return 1 + (engine.floorNum - 1) * 0.25 + atlas.beamTierBonus * 0.35;
      },
      isFlashActive() {
        return engine.flashSurgeActive;
      },
      setFSM(next) {
        engine.forgeGame.fsm = next;
      },
      commitTransaction(actionType, payloadFn) {
        const g = engine.forgeGame;
        if (g.fsm !== "IDLE") return null;
        g.fsm = "VALIDATE";
        const atlas = engine.getAtlasMods();
        const ctx = VaultHooks.runBeforeRollHooks(
          g,
          {
            chestBonus: 0,
            softPityOffset: 0,
            highTierMult: 1 + atlas.beamTierBonus * 0.2,
            yieldMult: 1 + atlas.shardMult,
            noBrick: atlas.noBrick,
            mutators: []
          },
          engine.flashSurgeActive
        );
        g.fsm = "COMMIT";
        const outcome = payloadFn(ctx);
        if (!outcome || outcome.error) {
          g.fsm = "IDLE";
          return null;
        }
        if (outcome.drops) {
          VaultHooks.runAfterDropHooks(g, engine.prng, outcome.drops, ctx);
        }
        return { outcome, ctx };
      },
      save() {
        // Pure deterministic run state
      }
    };
  }

  _bindReactionBridge() {
    this.simBus.clearAll();
    this._capturedReactSteps = null;

    this.simBus.on("APPLY_DAMAGE", (p) => {
      if (!p.target || p.target.hp <= 0) return;
      const dmg = Math.max(1, Math.round(p.amount));
      const actual = this._damageEnemyDirect(p.target, dmg, p.element || "LIGHTNING", p.label || "REACTION");
      if (this._capturedReactSteps) {
        this._capturedReactSteps.push({
          kind: "TILE_REACT",
          label: p.label || "ZAP!",
          element: p.element || "LIGHTNING",
          targetUid: p.target.uid,
          col: p.target.col,
          row: p.target.row,
          amount: actual,
          color: p.label === "OVERLOAD!" ? "#f0abfc" : p.element === "FIRE" ? "#fb923c" : "#38bdf8"
        });
      }
    });

    this.simBus.on("ELEM_REACTION", (data) => {
      audio.reaction(data.type);
      if (data.type === "overload") {
        this.hooks.onFX?.({ kind: "RING", x: data.x, y: data.y, r: data.radius || 75, color: "#f0abfc" });
        this.hooks.onShake?.(7);
      } else if (data.type === "ignite_pool") {
        this.hooks.onFX?.({ kind: "RING", x: data.x, y: data.y, r: 52, color: "#f97316" });
      }
    });
  }

  getActiveParty() {
    return this.partyUids
      .map((uid) => this.roster.find((m) => m.uid === uid))
      .filter(Boolean);
  }

  getAliveParty() {
    return this.getActiveParty().filter((m) => m.hp > 0);
  }

  getAliveEnemies() {
    return this.enemies.filter((e) => e.hp > 0);
  }

  getEnemyAt(col, row) {
    return this.enemies.find((e) => e.hp > 0 && e.col === col && e.row === row) || null;
  }

  getPartyGeneBonus() {
    let allPower = 1;
    let fire = 1;
    let lightning = 1;
    let water = 1;
    for (const m of this.getAliveParty()) {
      const gene = m.mutationGeneId ? MUTATION_GENES[m.mutationGeneId] : null;
      if (!gene) continue;
      allPower += gene.allPowerMult || 0;
      fire += gene.fireMult || 0;
      lightning += gene.lightningMult || 0;
      water += gene.waterMult || 0;
    }
    return { allPower, fire, lightning, water };
  }

  getRelicModifiers() {
    const relics = this.shopGame.relics;
    const atlas = this.getAtlasMods();
    const geneBonus = this.getPartyGeneBonus();
    const mods = {
      fireBonus: geneBonus.allPower * geneBonus.fire,
      lightningBonus: geneBonus.allPower * geneBonus.lightning,
      waterBonus: geneBonus.allPower * geneBonus.water,
      allPowerBonus: geneBonus.allPower,
      procBonus: 0,
      extraJumps: 0,
      overloadBonus: atlas.overloadBonus,
      radiusMult: 1
    };
    for (const r of relics) {
      if (r.id === "pyre_heart") mods.fireBonus += 0.25;
      if (r.id === "storm_capacitor") {
        mods.lightningBonus += 0.25;
        mods.extraJumps += 2;
      }
      if (r.id === "loaded_dice") mods.procBonus += 0.15;
      if (r.id === "prism_lens") {
        mods.overloadBonus += 1;
        mods.radiusMult *= 1.22;
      }
    }
    if (this.flashSurgeActive) {
      mods.fireBonus += 0.2;
      mods.lightningBonus += 0.2;
    }
    return mods;
  }

  getActiveResonances() {
    const elems = new Set(this.getAliveParty().map((m) => m.element));
    return PARTY_RESONANCES.filter((r) => r.reqElements.every((el) => elems.has(el)));
  }

  hasResonance(id) {
    return this.getActiveResonances().some((r) => r.id === id);
  }

  _buildReactionRunBridge() {
    const mods = this.getRelicModifiers();
    const lead = this.getAliveParty()[0] || this.getActiveParty()[0];
    return {
      player: {
        mount: lead,
        allies: this.getAliveParty()
      },
      tagBonusMult: {
        FIRE: mods.fireBonus,
        LIGHTNING: mods.lightningBonus,
        WATER: mods.waterBonus,
        PHYSICAL: 1
      },
      wetShockBonus: 0.15,
      overloadRank: 1 + mods.overloadBonus + (this.hasResonance("TEMPEST_PYRE") ? 1 : 0),
      shockChainJumps: mods.extraJumps
    };
  }

  _buildReactionEngineBridge() {
    const self = this;
    return {
      enemies: this.getAliveEnemies(),
      shockRings: this.shockRings,
      particles: this.particles,
      lightningArcs: this.lightningArcs,
      hooks: {
        onShake: (_dur, mag) => self.hooks.onShake?.(mag || 5)
      }
    };
  }

  getTileCenter(col, row) {
    return {
      x: (col + 0.5) * TILE_W,
      y: (row + 0.5) * TILE_H
    };
  }

  getTileSummary(col, row) {
    const x0 = Math.floor(col * (this.floor.cols / ARENA_COLS));
    const x1 = Math.floor((col + 1) * (this.floor.cols / ARENA_COLS));
    const y0 = Math.floor(row * (this.floor.rows / ARENA_ROWS));
    const y1 = Math.floor((row + 1) * (this.floor.rows / ARENA_ROWS));
    let water = 0;
    let oil = 0;
    let burning = 0;
    let shocked = 0;
    for (let gy = y0; gy < y1; gy++) {
      for (let gx = x0; gx < x1; gx++) {
        const i = this.floor.idx(gx, gy);
        const m = this.floor.material[i];
        if (m === "water") water++;
        if (m === "oil") oil++;
        if (m === "burning_oil") burning++;
        if (this.floor.shockTimer[i] > 0) shocked++;
      }
    }
    let state = "DRY";
    if (burning > 4) state = "BURNING_OIL";
    else if (shocked > 4) state = "ELECTRIFIED";
    else if (oil > water && oil > 5) state = "OIL";
    else if (water > 5) state = "WATER";

    const enemy = this.getEnemyAt(col, row);
    let preview = "Neutral stone tile. Splash Water or Oil to set elemental chains.";
    if (state === "WATER") {
      preview = "WATER: Enemies hydroplane (-20% ATK). Lightning triggers CONDUCT! (+35% & Chain).";
    } else if (state === "OIL") {
      preview = "OIL: Flammable! Fire ignites connected Oil tiles (IGNITE CHAIN!). Lightning triggers OVERLOAD!";
    } else if (state === "BURNING_OIL") {
      preview = "BURNING OIL: Burns enemies each turn. Lightning triggers massive OVERLOAD! AoE blast.";
    } else if (state === "ELECTRIFIED") {
      preview = "ELECTRIFIED: Crackling charge ready to stun & CONDUCT!";
    }
    if (enemy && (enemy.burnTimer > 0 || enemy.oiledTimer > 0) && state === "DRY") {
      preview = "Target coated/burning! Lightning triggers OVERLOAD! explosion.";
    }
    return { state, water, oil, burning, shocked, preview };
  }

  getTileForecast(col, row, card) {
    const sum = this.getTileSummary(col, row);
    const enemy = this.getEnemyAt(col, row);
    if (!card) return `Tile (${col + 1},${row + 1}) [${sum.state}]: ${sum.preview}`;

    const defId = card.defId;
    if (defId === "spark_bolt") {
      if (sum.state === "OIL" || sum.state === "BURNING_OIL" || enemy?.oiledTimer > 0 || enemy?.burnTimer > 0) {
        return "⚡ FORECAST: OVERLOAD! Detonates Oil/Burn into AoE Blast + triggers Overload Macros!";
      }
      if (sum.state === "WATER" || enemy?.wetTimer > 0) {
        return "⚡ FORECAST: CONDUCT! (+35% DMG, Stuns Wet target & arcs to wet neighbors!)";
      }
    } else if (defId === "cinder_flare") {
      if (sum.state === "OIL") {
        return "🔥 FORECAST: INFERNO CHAIN! Ignites connected Oil puddles & triggers Burn/Overload traits!";
      }
      if (sum.state === "WATER") {
        return "💨 FORECAST: STEAM VEIL! Fire + Water erupts Steam (+5 Party Shield & -30% Enemy ATK)!";
      }
    } else if (defId === "hydro_splash" || defId === "tidal_pulse") {
      if (sum.state === "BURNING_OIL") {
        return "💨 FORECAST: STEAM VEIL! Floods fire into Steam (+5 Party Shield & Blinds enemy)!";
      }
      if (defId === "tidal_pulse" && enemy) {
        return "🌊 FORECAST: Floods row & pushes target into adjacent tile hazard!";
      }
    } else if (defId === "kinetic_shove" && enemy) {
      return "💥 FORECAST: Knocks enemy into adjacent tile (collides for +6 DMG or triggers floor hazard!).";
    } else if (defId === "pitch_vial" && sum.state === "WATER") {
      return "🛢️ FORECAST: Transmutes Water puddle into flammable Oil slick!";
    }
    return `Tile (${col + 1},${row + 1}) [${sum.state}]: ${sum.preview}`;
  }

  getTileShortBadge(col, row, card) {
    if (!card) return null;
    const sum = this.getTileSummary(col, row);
    const enemy = this.getEnemyAt(col, row);
    const defId = card.defId;
    if (defId === "spark_bolt") {
      if (sum.state === "OIL" || sum.state === "BURNING_OIL" || enemy?.oiledTimer > 0 || enemy?.burnTimer > 0) {
        return { text: "⚡ OVERLOAD!", color: "#f0abfc" };
      }
      if (sum.state === "WATER" || enemy?.wetTimer > 0) {
        return { text: "⚡ CONDUCT!", color: "#38bdf8" };
      }
    } else if (defId === "cinder_flare") {
      if (sum.state === "OIL") return { text: "🔥 INFERNO!", color: "#fb923c" };
      if (sum.state === "WATER") return { text: "💨 STEAM VEIL!", color: "#e2e8f0" };
    } else if (defId === "hydro_splash" || defId === "tidal_pulse") {
      if (sum.state === "BURNING_OIL") return { text: "💨 STEAM VEIL!", color: "#e2e8f0" };
      if (defId === "tidal_pulse" && enemy && !enemy.isBoss) return { text: "🌊 PUSH!", color: "#7dd3fc" };
    } else if (defId === "kinetic_shove" && enemy && !enemy.isBoss) {
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = enemy.col + dc;
        const nr = enemy.row + dr;
        if (nc < 0 || nc >= ARENA_COLS || nr < 0 || nr >= ARENA_ROWS) continue;
        if (this.getEnemyAt(nc, nr)) return { text: "💥 COLLIDE +6!", color: "#fbbf24" };
        const nSum = this.getTileSummary(nc, nr);
        if (nSum.state === "BURNING_OIL" || nSum.state === "ELECTRIFIED") {
          return { text: `💥 PUSH→${nSum.state}!`, color: "#fb923c" };
        }
        return { text: "💥 SHOVE!", color: "#fbbf24" };
      }
    } else if (defId === "pitch_vial" && sum.state === "WATER") {
      return { text: "🛢️ TRANSMUTE!", color: "#c084fc" };
    } else if (defId === "capture_snare" && enemy && !enemy.isBoss && !enemy.isPylon && (enemy.hp / enemy.maxHp) <= 0.35) {
      return { text: "🕸️ CHROMATIC!", color: "#2dd4bf" };
    }
    return null;
  }

  getChainPreviewTiles(col, row, card) {
    const linked = new Set();
    if (!card) return linked;
    const defId = card.defId;
    const sum = this.getTileSummary(col, row);
    const enemy = this.getEnemyAt(col, row);

    if (defId === "cinder_flare" && sum.state === "OIL") {
      for (let r = 0; r < ARENA_ROWS; r++) {
        for (let c = 0; c < ARENA_COLS; c++) {
          if (c === col && r === row) continue;
          const s = this.getTileSummary(c, r);
          if (s.state === "OIL" || s.oil > 2) linked.add(`${c},${r}`);
        }
      }
    } else if (defId === "spark_bolt" && (sum.state === "WATER" || enemy?.wetTimer > 0)) {
      for (let r = 0; r < ARENA_ROWS; r++) {
        for (let c = 0; c < ARENA_COLS; c++) {
          if (c === col && r === row) continue;
          const s = this.getTileSummary(c, r);
          const e = this.getEnemyAt(c, r);
          if (s.state === "WATER" || e?.wetTimer > 0) linked.add(`${c},${r}`);
        }
      }
    } else if (defId === "tidal_pulse") {
      for (let c = 0; c < ARENA_COLS; c++) {
        if (c !== col) linked.add(`${c},${row}`);
      }
    } else if (defId === "kinetic_shove" && enemy && !enemy.isBoss) {
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = enemy.col + dc;
        const nr = enemy.row + dr;
        if (nc >= 0 && nc < ARENA_COLS && nr >= 0 && nr < ARENA_ROWS) {
          linked.add(`${nc},${nr}`);
          break;
        }
      }
    }
    return linked;
  }

  stepFloorVisuals(dt) {
    this.floor.step(dt, this.simBus);
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const r = this.shockRings[i];
      r.life -= dt;
      r.r += (r.maxR - r.r) * Math.min(1, dt * 10);
      if (r.life <= 0) this.shockRings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  startBattle(floorNum, battleNum) {
    this.floorNum = floorNum;
    this.battleNum = battleNum;
    this.turnNum = 1;
    this.phase = "COMBAT";
    this.isResolving = false;
    this.selectedCardUid = null;
    this.chainCount = 0;
    this._updateRecords();

    const atlas = this.getAtlasMods();
    this.maxMana = 3 + atlas.bonusMana;

    for (const m of this.getActiveParty()) {
      const gene = m.mutationGeneId ? MUTATION_GENES[m.mutationGeneId] : null;
      m.shield = gene?.bonusShieldStart || 0;
      m.tempAtk = 0;
      if (battleNum === 1 && floorNum === 1) m.hp = m.maxHp;
      else if (m.hp <= 0) m.hp = Math.round(m.maxHp * 0.45);
      else m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.15));
    }

    this.floor = new FloorGridSystem(ARENA_W, ARENA_H, 12, this.floorRng);
    this.lightningArcs = [];
    this.shockRings = [];
    this.particles = [];

    const startTiles = [
      [0, 0], [1, 0], [2, 0],
      [0, 1], [1, 1], [2, 1]
    ];
    for (const [c, r] of startTiles) {
      const roll = this.rng();
      const { x, y } = this.getTileCenter(c, r);
      if (atlas.startWater && r === 1) {
        this.floor.paintCircle(x, y, 52, "water");
      } else if (roll < 0.25) {
        this.floor.paintCircle(x, y, 48, "water");
      } else if (roll < 0.43) {
        this.floor.paintCircle(x, y, 44, "oil");
      }
    }

    this.flashSurgeActive = battleNum === 4 || (floorNum >= 2 && this.rng() < 0.38);
    if (this.flashSurgeActive) {
      this.log("log-cook", `[ABYSS SURGE] Depth ${floorNum} Battle ${battleNum}: 2x Drop Yield & +20% Elemental Power!`);
    }

    this.enemies = [];
    const scale = (1 + (floorNum - 1) * 0.42 + (battleNum - 1) * 0.14) * (1 + atlas.enemyHpMult);
    const atkScale = (1 + (floorNum - 1) * 0.22) * (1 + atlas.enemyAtkMult);
    const counterIds = Object.keys(ENEMY_COUNTER_TRAITS);

    if (battleNum === 4) {
      const bossTpl = FLOOR_BOSSES[(floorNum - 1) % FLOOR_BOSSES.length];
      const bossHp = Math.round(bossTpl.hp * (1 + (floorNum - 1) * 0.4) * (1 + atlas.enemyHpMult));
      const bossCenter = this.getTileCenter(1, 0);
      const bossCounter = floorNum >= 2 ? counterIds[(floorNum - 1) % counterIds.length] : null;
      this.enemies.push({
        uid: this._uid("enemy"),
        id: bossTpl.id,
        name: floorNum >= 4 ? `Abyssal ${bossTpl.name}` : bossTpl.name,
        icon: bossTpl.icon,
        color: bossTpl.color,
        element: bossTpl.element,
        col: 1,
        row: 0,
        pos: bossCenter,
        radius: 28,
        hp: bossHp,
        maxHp: bossHp,
        atk: Math.round(bossTpl.atk * atkScale),
        shield: atlas.enemyStartShield,
        isBoss: true,
        isElite: true,
        isPylon: false,
        counterTraitId: bossCounter,
        wetTimer: 0,
        oiledTimer: atlas.startOiled ? 4.0 : 0,
        burnTimer: 0,
        stunTimer: 0,
        steamedTimer: 0,
        shockCooldown: 0,
        isSlipping: false,
        intent: { type: "AOE_ATTACK", dmg: Math.round(bossTpl.atk * 0.8 * atkScale), label: "Pyre Cleave" }
      });

      for (const pCol of [0, 2]) {
        const pHp = Math.round(bossHp * 0.26);
        this.enemies.push({
          uid: this._uid("pylon"),
          id: "shield_pylon",
          name: "Shield Pylon",
          icon: "🔷",
          color: "#38bdf8",
          element: "ARCANE",
          col: pCol,
          row: 0,
          pos: this.getTileCenter(pCol, 0),
          radius: 20,
          hp: pHp,
          maxHp: pHp,
          atk: 5 + floorNum * 2,
          shield: 10 + atlas.enemyStartShield,
          isBoss: false,
          isElite: false,
          isPylon: true,
          counterTraitId: null,
          wetTimer: 0,
          oiledTimer: 0,
          burnTimer: 0,
          stunTimer: 0,
          steamedTimer: 0,
          shockCooldown: 0,
          isSlipping: false,
          intent: { type: "SHIELD_BOSS", value: 12, label: "Fortify Boss" }
        });
      }
      this.log("log-cap", `[BOSS] Depth ${floorNum} ${bossTpl.name} & 2 Shield Pylons!`);
    } else {
      const baseCount = battleNum === 1 ? 3 : battleNum === 2 ? 3 : 4;
      const count = Math.min(5, baseCount + (atlas.extraElite ? 1 : 0));
      const slots = [...startTiles];
      for (let i = slots.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [slots[i], slots[j]] = [slots[j], slots[i]];
      }
      for (let k = 0; k < count; k++) {
        const [col, row] = slots[k];
        const forceElite = (battleNum === 3 && k === 0) || (atlas.extraElite && k === count - 1);
        const pool = forceElite
          ? ENEMY_ARCHETYPES.filter((e) => e.isElite)
          : ENEMY_ARCHETYPES.filter((e) => !e.isElite);
        const tpl = pool[Math.floor(this.rng() * pool.length)];
        const hp = Math.round(tpl.hp * scale);
        const assignCounter = (forceElite || floorNum >= 2) && this.rng() < (forceElite ? 0.85 : 0.4);
        const counterTraitId = assignCounter ? counterIds[Math.floor(this.rng() * counterIds.length)] : null;
        const enemy = {
          uid: this._uid("enemy"),
          id: tpl.id,
          name: tpl.name,
          icon: tpl.icon,
          color: tpl.color,
          element: tpl.element,
          roles: tpl.roles,
          col,
          row,
          pos: this.getTileCenter(col, row),
          radius: tpl.isElite ? 24 : 21,
          hp,
          maxHp: hp,
          atk: Math.round(tpl.atk * atkScale),
          shield: atlas.enemyStartShield,
          isBoss: false,
          isElite: Boolean(tpl.isElite || forceElite),
          isPylon: false,
          counterTraitId,
          wetTimer: 0,
          oiledTimer: atlas.startOiled ? 4.0 : 0,
          burnTimer: 0,
          stunTimer: 0,
          steamedTimer: 0,
          shockCooldown: 0,
          isSlipping: false,
          intent: null
        };
        if (atlas.startOiled) {
          this.floor.paintCircle(enemy.pos.x, enemy.pos.y, 38, "oil");
        }
        const tileCell = this.floor.sampleAt(enemy.pos.x, enemy.pos.y);
        if (tileCell.material === "water") {
          enemy.wetTimer = 2.0;
          enemy.isSlipping = true;
        } else if (tileCell.material === "oil") {
          enemy.oiledTimer = 3.5;
        }
        enemy.intent = this._rollEnemyIntent(enemy);
        this.enemies.push(enemy);
      }
    }

    this.drawPile = this.masterDeck
      .filter((c) => !this.banishedCardIds.has(c.defId))
      .map((c) => ({ ...c }));
    this._shuffleInPlace(this.drawPile);
    this.hand = [];
    this.discardPile = [];
    this._beginPlayerTurn();
  }

  _shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  _rollEnemyIntent(enemy) {
    if (enemy.isPylon) {
      return { type: "SHIELD_BOSS", value: 10 + this.floorNum * 2, label: "Aegis Link" };
    }
    if (enemy.isBoss) {
      const r = this.rng();
      if (r < 0.45) return { type: "AOE_ATTACK", dmg: Math.round(enemy.atk * 0.75), label: "Abyssal Nova" };
      if (r < 0.75) return { type: "ATTACK", dmg: enemy.atk + 4, label: "Crushing Blow" };
      return { type: "HAZARD_OIL", dmg: Math.round(enemy.atk * 0.5), label: "Oil Barrage" };
    }
    const roles = enemy.roles || ["ATTACK"];
    const pick = roles[Math.floor(this.rng() * roles.length)];
    if (pick === "SHIELD") return { type: "SHIELD", value: 8 + this.floorNum * 3, label: "Fortify" };
    if (pick === "HAZARD_OIL") return { type: "HAZARD_OIL", dmg: Math.max(4, Math.round(enemy.atk * 0.6)), label: "Pitch Spit" };
    if (pick === "HAZARD_WATER") return { type: "HAZARD_WATER", dmg: Math.max(4, Math.round(enemy.atk * 0.6)), label: "Tidal Surge" };
    if (pick === "AOE_ZAP") return { type: "AOE_ATTACK", dmg: Math.max(5, Math.round(enemy.atk * 0.65)), label: "Arc Pulse" };
    return { type: "ATTACK", dmg: enemy.atk, label: "Strike" };
  }

  _beginPlayerTurn() {
    this.mana = this.maxMana;
    this.turnTraitCounts = {};
    this.manaGainedFromPrismTurn = false;
    this._tempestManaRefundedTurn = false;
    this._chronoBonusUsedTurn = false;
    this._conductManaUsedTurn = false;
    this.selectedCardUid = null;
    for (const m of this.getAliveParty()) {
      m.shield = Math.floor(m.shield * 0.5);
    }
    this.drawCards(5);
    this.log("log-job", `--- Depth ${this.floorNum} · Turn ${this.turnNum} (Mana ${this.mana}/${this.maxMana}) ---`);
  }

  drawCards(n) {
    const drawn = [];
    for (let i = 0; i < n; i++) {
      if (this.hand.length >= 9) break;
      if (this.drawPile.length === 0) {
        if (this.discardPile.length === 0) break;
        this.drawPile = this.discardPile.splice(0, this.discardPile.length);
        this._shuffleInPlace(this.drawPile);
      }
      const card = this.drawPile.pop();
      if (card) {
        this.hand.push(card);
        drawn.push(card);
      }
    }
    return drawn;
  }

  triggerFlashSurgeBurst() {
    if (this.flashSurgeUsedFloor || this.phase !== "COMBAT" || this.isResolving) return false;
    this.flashSurgeUsedFloor = true;
    this.flashSurgeActive = true;
    audio.playBeaconChime();
    this.hooks.onFlash?.("#fde047", 0.25);
    this.log("log-cook", "[FLASH SURGE ACTIVATED] Elemental power +20%, +1 Mana & 2x Drop Yield this depth!");
    this.mana = Math.min(this.maxMana + 2, this.mana + 1);
    this.hooks.onUpdate?.();
    return true;
  }

  selectCard(cardUid) {
    if (this.phase !== "COMBAT" || this.isResolving) return;
    const card = this.hand.find((c) => c.uid === cardUid);
    if (!card) return;
    const info = getCardDisplay(card);
    if (this.mana < info.cost) {
      this.log("log-cap", `[MANA] Need ${info.cost} Mana for ${info.name}!`);
      audio.tone(180, 0.08, "sawtooth", 0.03);
      this.hooks.onUpdate?.();
      return;
    }
    if (info.targetMode === "NONE") {
      this.playCard(cardUid, null);
    } else {
      this.selectedCardUid = this.selectedCardUid === cardUid ? null : cardUid;
      audio.playCardSelect();
      this.hooks.onUpdate?.();
    }
  }

  playCardOnTile(col, row) {
    if (!this.selectedCardUid || this.phase !== "COMBAT" || this.isResolving) return;
    const card = this.hand.find((c) => c.uid === this.selectedCardUid);
    if (!card) return;
    const info = getCardDisplay(card);
    if (info.targetMode === "ENEMY") {
      const enemy = this.getEnemyAt(col, row);
      if (!enemy) {
        this.log("log-cap", "[TARGET] Select a tile with a living enemy!");
        this.hooks.onUpdate?.();
        return;
      }
    }
    this.playCard(card.uid, { col, row });
  }

  getSnareableEnemies() {
    return this.getAliveEnemies().filter(
      (e) => !e.isBoss && !e.isPylon && e.hp / e.maxHp <= 0.35
    );
  }

  throwQuickSnare(enemyUid = null) {
    if (this.phase !== "COMBAT" || this.isResolving) return false;
    const candidates = this.getSnareableEnemies();
    const target = enemyUid
      ? candidates.find((e) => e.uid === enemyUid)
      : candidates[0];
    if (!target) {
      this.log("log-cap", "[SNARE] Weaken a non-boss enemy to ≤35% HP first!");
      this.hooks.onUpdate?.();
      return false;
    }
    if (this.mana < 1) {
      this.log("log-cap", "[MANA] Need 1 Mana to throw Snare!");
      audio.tone(180, 0.08, "sawtooth", 0.03);
      this.hooks.onUpdate?.();
      return false;
    }

    this.mana -= 1;
    this.selectedCardUid = null;
    this.isResolving = true;
    this.chainCount = 0;
    this.lastCascadeDmg = 0;
    this.lastCascadeReactions = 0;
    audio.playCardCast("CAPTURE");

    const steps = [];
    const ctx = { steps, chainCount: 0, targetCoord: { col: target.col, row: target.row }, card: null, info: null };
    const leader = this.getAliveParty()[this.selectedPartySlot] || this.getAliveParty()[0];

    target.hp = 0;
    target.captured = true;
    this.totalKills++;
    const egg = this._createMutatedEggFromEnemy(target);
    this.pendingEggs.push(egg);
    audio.playLootBeam(5);
    this.hooks.onShake?.(6);
    this._pushStep(ctx, {
      kind: "CAPTURE",
      creatureUid: leader?.uid,
      col: target.col,
      row: target.row,
      title: egg.mutationGeneId ? "CHROMATIC SNARE!" : "SNARED! +EGG",
      detail: `${target.name} -> ${egg.name}`,
      color: "#2dd4bf"
    });
    if (leader) {
      this._emitChainEvent(TF_EVENTS.ON_KILL, { actor: leader, target }, ctx);
    }

    this._playStepsSequentially(steps, () => {
      this.isResolving = false;
      this._checkCombatOutcome();
      this.hooks.onUpdate?.();
    });
    this.hooks.onUpdate?.();
    return true;
  }

  playCard(cardUid, targetCoord) {
    if (this.phase !== "COMBAT" || this.isResolving) return false;
    const idx = this.hand.findIndex((c) => c.uid === cardUid);
    if (idx === -1) return false;
    const card = this.hand[idx];
    const info = getCardDisplay(card);
    if (this.mana < info.cost) return false;

    this.mana -= info.cost;
    this.hand.splice(idx, 1);
    this.selectedCardUid = null;
    if (card.kind !== "SUMMON") {
      this.discardPile.push(card);
    }

    this.isResolving = true;
    this.chainCount = 0;
    this.lastCascadeDmg = 0;
    this.lastCascadeReactions = 0;
    const castElem = card.kind === "SUMMON" ? "ARCANE" : (CARD_DEFS[card.defId]?.element || card.kind);
    audio.playCardCast(castElem);

    const steps = [];
    const ctx = { steps, chainCount: 0, targetCoord, card, info };
    this._resolveCardAction(card, targetCoord, ctx);

    this._playStepsSequentially(steps, () => {
      this.isResolving = false;
      this._checkCombatOutcome();
      this.hooks.onUpdate?.();
    });

    this.hooks.onUpdate?.();
    return true;
  }

  _playStepsSequentially(steps, onDone) {
    if (steps.length === 0) {
      onDone();
      return;
    }
    let i = 0;
    const nextStep = () => {
      if (this.destroyed) return;
      if (i >= steps.length) {
        onDone();
        return;
      }
      const step = steps[i++];
      this.chainCount = step.chainIndex || this.chainCount;
      if (this.chainCount > this.bestChain) {
        this.bestChain = this.chainCount;
        this._updateRecords();
      }
      if (step.dmg) this.lastCascadeDmg += step.dmg;
      if (step.kind === "TILE_REACT") this.lastCascadeReactions += 1;

      if (step.kind === "MILESTONE") {
        audio.playChainTick(this.chainCount);
        audio.playMergeFanfare(step.chainIndex >= 12 ? 6 : 4, step.chainIndex);
      } else if (step.kind === "KILL") {
        audio.playKillChime(this.chainCount);
        audio.playHitImpact(Boolean(step.isElite || step.isBoss));
        if (step.isBoss) audio.playLootBeam(6);
      } else if (step.kind === "BOSS") {
        audio.playVaal(true);
      } else if (step.kind === "ENEMY_ATK") {
        audio.tone(110, 0.14, "sawtooth", 0.06, 48);
        if (!step.shake) this.hooks.onShake?.(5);
      } else if (step.kind === "COLLIDE") {
        audio.playHitImpact(true);
      } else {
        audio.playChainTick(Math.max(1, this.chainCount));
        if (step.dmg >= 12 || step.title === "OVERLOAD!") {
          audio.playHitImpact(step.dmg >= 20 || step.title === "OVERLOAD!");
        }
      }
      if (step.shake) this.hooks.onShake?.(step.shake);
      if (step.flash) this.hooks.onFlash?.(step.flash, 0.28);
      if (step.beam) this.hooks.onAltarBeam?.([{ tier: step.beam, color: step.color }]);
      this.hooks.onChainStep?.(step);
      this.hooks.onUpdate?.();

      const isBigBeat = step.kind === "MILESTONE" || step.kind === "BOSS" || (step.kind === "KILL" && (step.isElite || step.isBoss)) || step.title === "OVERLOAD!";
      const baseDelay =
        this.chainCount >= 14 ? 38 :
        this.chainCount >= 8 ? 55 :
        this.chainCount >= 4 ? 85 : 135;
      this._scheduleTimeout(nextStep, isBigBeat ? Math.max(baseDelay, 130) : baseDelay);
    };
    nextStep();
  }

  _pushStep(ctx, step) {
    ctx.chainCount++;
    step.chainIndex = ctx.chainCount;
    if (ctx._pendingStepDmg > 0 && step.dmg === undefined) {
      step.dmg = ctx._pendingStepDmg;
      ctx._pendingStepDmg = 0;
    }
    if (!step.element && ctx._pendingElement) {
      step.element = ctx._pendingElement;
      ctx._pendingElement = null;
    }
    ctx.steps.push(step);

    // Chrono Delve Atlas Idol bonus at x8
    if (ctx.chainCount === 8 && this.getAtlasMods().chronoChain && !this._chronoBonusUsedTurn) {
      this._chronoBonusUsedTurn = true;
      this.mana = Math.min(this.maxMana + 3, this.mana + 1);
      this.drawCards(1);
      ctx.steps.push({
        kind: "MILESTONE",
        title: "CHRONO DELVE x8!",
        detail: "+1 Mana & +1 Card from Atlas Idol",
        color: "#4ade80",
        shake: 6,
        chainIndex: ctx.chainCount
      });
    }

    if (ctx.chainCount === 3 || ctx.chainCount === 6 || ctx.chainCount === 9 || ctx.chainCount === 12 || ctx.chainCount === 18) {
      const surgeMult = this.hasResonance("AEGIS_CRUCIBLE") ? 1.5 : 1.0;
      const alive = this.getAliveEnemies();
      if (ctx.chainCount === 3 && alive.length > 0) {
        const dmg = Math.round(5 * surgeMult);
        for (const e of alive) this._damageEnemyDirect(e, dmg, "ARCANE", "SURGE");
        ctx.steps.push({
          kind: "MILESTONE",
          title: "CHAIN x3 SURGE!",
          detail: `${dmg} AoE Arcane DMG`,
          color: "#a78bfa",
          shake: 4,
          chainIndex: ctx.chainCount
        });
      } else if (ctx.chainCount === 6) {
        this.drawCards(1);
        ctx.steps.push({
          kind: "MILESTONE",
          title: "CHAIN x6 OVERDRIVE!",
          detail: "Drew +1 Bonus Card!",
          color: "#fde047",
          shake: 6,
          flash: "#fde047",
          chainIndex: ctx.chainCount
        });
      } else if (ctx.chainCount === 9) {
        this.mana = Math.min(this.maxMana + 3, this.mana + 1);
        ctx.steps.push({
          kind: "MILESTONE",
          title: "CHAIN x9 REFILL!",
          detail: "+1 Bonus Mana!",
          color: "#38bdf8",
          shake: 7,
          flash: "#38bdf8",
          chainIndex: ctx.chainCount
        });
      } else if (ctx.chainCount === 12 && alive.length > 0) {
        const dmg = Math.round(16 * surgeMult);
        for (const e of alive) this._damageEnemyDirect(e, dmg, "CHAOS", "MYTHIC");
        ctx.steps.push({
          kind: "MILESTONE",
          title: "MYTHIC x12 CASCADE!",
          detail: `${dmg} AoE Chaos DMG!`,
          color: "#f472b6",
          shake: 10,
          flash: "#f472b6",
          beam: 6,
          chainIndex: ctx.chainCount
        });
      } else if (ctx.chainCount === 18 && alive.length > 0) {
        const dmg = Math.round(28 * surgeMult);
        for (const e of alive) this._damageEnemyDirect(e, dmg, "CHAOS", "ABYSSAL");
        ctx.steps.push({
          kind: "MILESTONE",
          title: "ABYSSAL x18 SINGULARITY!",
          detail: `${dmg} Massive Chaos AoE!`,
          color: "#fde047",
          shake: 13,
          flash: "#fde047",
          beam: 7,
          chainIndex: ctx.chainCount
        });
      }
    }
    return step.chainIndex;
  }

  _pushEnemy(enemy, ctx) {
    if (!enemy || enemy.hp <= 0 || enemy.isBoss) return;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dc, dr] of dirs) {
      const nc = enemy.col + dc;
      const nr = enemy.row + dr;
      if (nc < 0 || nc >= ARENA_COLS || nr < 0 || nr >= ARENA_ROWS) continue;
      const blocker = this.getEnemyAt(nc, nr);
      if (blocker) {
        const d1 = this._damageEnemyDirect(enemy, 6, "PHYSICAL", "COLLIDE", ctx);
        const d2 = this._damageEnemyDirect(blocker, 6, "PHYSICAL", "COLLIDE", ctx);
        this._pushStep(ctx, {
          kind: "COLLIDE",
          col: nc,
          row: nr,
          title: "COLLISION!",
          detail: `${enemy.name} slammed ${blocker.name} (+${d1}/${d2} DMG)`,
          color: "#fbbf24",
          shake: 5
        });
        return;
      }
      enemy.col = nc;
      enemy.row = nr;
      enemy.pos = this.getTileCenter(nc, nr);
      const sum = this.getTileSummary(nc, nr);
      this._pushStep(ctx, {
        kind: "SHOVE",
        col: nc,
        row: nr,
        title: `Pushed -> (${nc + 1},${nr + 1})`,
        detail: `${enemy.name} slid onto ${sum.state}`,
        color: "#fbbf24"
      });
      if (sum.state === "BURNING_OIL") {
        const burnDmg = Math.round(12 * this.getRelicModifiers().fireBonus);
        const dealt = this._damageEnemyDirect(enemy, burnDmg, "FIRE", "HAZARD", ctx);
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.5);
        this._pushStep(ctx, {
          kind: "TILE_REACT",
          col: nc,
          row: nr,
          title: "HAZARD BURN!",
          detail: `${enemy.name} took ${dealt} Fire`,
          color: "#fb923c",
          shake: 5
        });
        this._emitChainEvent(TF_EVENTS.ON_TILE_REACT, { reactType: "BURN", col: nc, row: nr }, ctx);
      } else if (sum.state === "ELECTRIFIED") {
        this._applyTileElement(nc, nr, "shock", ctx);
      } else if (sum.state === "WATER") {
        enemy.wetTimer = 2.5;
        enemy.isSlipping = true;
      } else if (sum.state === "OIL") {
        enemy.oiledTimer = 3.5;
      }
      return;
    }
  }

  _resolveCardAction(card, targetCoord, ctx) {
    const aliveParty = this.getAliveParty();
    const leader = aliveParty[this.selectedPartySlot] || aliveParty[0];
    if (!leader) return;

    const targetCol = targetCoord?.col ?? 1;
    const targetRow = targetCoord?.row ?? 0;
    const targetEnemy = this.getEnemyAt(targetCol, targetRow) || this.getAliveEnemies()[0] || null;

    if (card.kind === "SUMMON") {
      const existingIdx = this.partyUids.findIndex((uid) => {
        const m = this.roster.find((r) => r.uid === uid);
        return m && m.tplId === card.tplId;
      });
      if (existingIdx >= 0) {
        const mon = this.roster.find((r) => r.uid === this.partyUids[existingIdx]);
        mon.hp = Math.min(mon.maxHp, mon.hp + 12);
        mon.shield += 8;
        this._pushStep(ctx, {
          kind: "SUMMON",
          creatureUid: mon.uid,
          title: `${mon.name} Empowered!`,
          detail: "+12 HP & +8 Shield",
          color: "#34d399"
        });
        this._emitChainEvent(TF_EVENTS.ON_SHIELD, { actor: mon, amount: 8 }, ctx);
      } else {
        const deadIdx = this.partyUids.findIndex((uid) => {
          const m = this.roster.find((r) => r.uid === uid);
          return !m || m.hp <= 0;
        });
        const slotIdx = deadIdx >= 0 ? deadIdx : this.selectedPartySlot;
        const newMon = createMonsterInstance(card.tplId, this._uid("mon"), card.starTier || 1, card.fusedTraitId || null, {
          name: card.name,
          color: card.color,
          mutationGeneId: card.mutationGeneId || null,
          socketedGems: card.socketedGems || []
        });
        this.roster.push(newMon);
        this.partyUids[slotIdx] = newMon.uid;
        this._pushStep(ctx, {
          kind: "SUMMON",
          creatureUid: newMon.uid,
          title: `Summoned ${newMon.name}!`,
          detail: `${TF_TRAITS[newMon.traitId]?.name || "Trait"} Active`,
          color: "#34d399"
        });
      }
      this._emitChainEvent(TF_EVENTS.ON_CARD_PLAY, { actor: leader, card }, ctx);
      return;
    }

    const def = CARD_DEFS[card.defId];
    const power = computeCardPower(card);

    if (def.id === "strike_command" && targetEnemy) {
      const totalDmg = leader.atk + (leader.tempAtk || 0) + 6;
      const dealt = this._damageEnemyDirect(targetEnemy, totalDmg, "PHYSICAL", "STRIKE", ctx);
      this._pushStep(ctx, {
        kind: "CARD",
        creatureUid: leader.uid,
        col: targetEnemy.col,
        row: targetEnemy.row,
        title: `${leader.name} Strikes!`,
        detail: `${dealt} DMG to ${targetEnemy.name}`,
        color: "#e2e8f0",
        shake: 4
      });
      this._emitChainEvent(TF_EVENTS.ON_ATTACK, { actor: leader, target: targetEnemy }, ctx);
    } else if (def.id === "kinetic_shove" && targetEnemy) {
      const dealt = this._damageEnemyDirect(targetEnemy, 8, "PHYSICAL", "SHOVE", ctx);
      this._pushStep(ctx, {
        kind: "CARD",
        creatureUid: leader.uid,
        col: targetEnemy.col,
        row: targetEnemy.row,
        title: "Kinetic Shove!",
        detail: `${dealt} DMG to ${targetEnemy.name}`,
        color: "#fbbf24",
        shake: 5
      });
      this._pushEnemy(targetEnemy, ctx);
      this._emitChainEvent(TF_EVENTS.ON_ATTACK, { actor: leader, target: targetEnemy }, ctx);
    } else if (def.id === "tactical_guard") {
      for (const ally of aliveParty) {
        ally.shield += 10;
      }
      this._pushStep(ctx, {
        kind: "CARD",
        creatureUid: leader.uid,
        title: "Tactical Guard",
        detail: "+10 Shield to all Party",
        color: "#60a5fa"
      });
      for (const ally of aliveParty) {
        this._emitChainEvent(TF_EVENTS.ON_SHIELD, { actor: ally, amount: 10 }, ctx);
      }
    } else if (def.id === "cycle_tome") {
      this.drawCards(2);
      const discarded = this.hand.length > 0 ? this.hand.pop() : null;
      if (discarded) this.discardPile.push(discarded);
      this._pushStep(ctx, {
        kind: "CARD",
        creatureUid: leader.uid,
        title: "Cycle Tome",
        detail: discarded ? `Drew 2, Discarded ${getCardDisplay(discarded).name}` : "Drew 2 cards",
        color: "#c084fc"
      });
      if (discarded) {
        this._emitChainEvent(TF_EVENTS.ON_DISCARD, { actor: leader, discarded }, ctx);
      }
    } else if (def.id === "hydro_splash") {
      this._applyTileElement(targetCol, targetRow, "water", ctx);
      if (targetEnemy) {
        const dealt = this._damageEnemyDirect(targetEnemy, 6, "WATER", "SPLASH", ctx);
        this._pushStep(ctx, {
          kind: "CARD",
          creatureUid: leader.uid,
          col: targetCol,
          row: targetRow,
          title: "Hydro Splash",
          detail: `Flooded Tile (${targetCol + 1},${targetRow + 1}) · ${dealt} DMG`,
          color: "#38bdf8"
        });
      } else {
        this._pushStep(ctx, {
          kind: "CARD",
          creatureUid: leader.uid,
          col: targetCol,
          row: targetRow,
          title: "Hydro Splash",
          detail: `Flooded Tile (${targetCol + 1},${targetRow + 1})`,
          color: "#38bdf8"
        });
      }
    } else if (def.id === "pitch_vial") {
      this._applyTileElement(targetCol, targetRow, "oil", ctx);
      if (targetEnemy) {
        const dealt = this._damageEnemyDirect(targetEnemy, 6, "OIL", "OIL", ctx);
        this._pushStep(ctx, {
          kind: "CARD",
          creatureUid: leader.uid,
          col: targetCol,
          row: targetRow,
          title: "Pitch Vial",
          detail: `Oiled Tile (${targetCol + 1},${targetRow + 1}) · ${dealt} DMG`,
          color: "#c084fc"
        });
      } else {
        this._pushStep(ctx, {
          kind: "CARD",
          creatureUid: leader.uid,
          col: targetCol,
          row: targetRow,
          title: "Pitch Vial",
          detail: `Oiled Tile (${targetCol + 1},${targetRow + 1})`,
          color: "#c084fc"
        });
      }
    } else if (def.id === "capture_snare" && targetEnemy) {
      const hpRatio = targetEnemy.hp / targetEnemy.maxHp;
      if (!targetEnemy.isBoss && !targetEnemy.isPylon && hpRatio <= 0.35) {
        targetEnemy.hp = 0;
        targetEnemy.captured = true;
        this.totalKills++;
        const egg = this._createMutatedEggFromEnemy(targetEnemy);
        this.pendingEggs.push(egg);
        audio.playLootBeam(5);
        this.hooks.onShake?.(6);
        this._pushStep(ctx, {
          kind: "CAPTURE",
          creatureUid: leader.uid,
          col: targetEnemy.col,
          row: targetEnemy.row,
          title: egg.mutationGeneId ? "CHROMATIC SNARE!" : "SNARED! +EGG",
          detail: `${targetEnemy.name} -> ${egg.name}`,
          color: "#2dd4bf"
        });
        this._emitChainEvent(TF_EVENTS.ON_KILL, { actor: leader, target: targetEnemy }, ctx);
      } else {
        const dealt = this._damageEnemyDirect(targetEnemy, 8, "PHYSICAL", "SNARE", ctx);
        this._pushStep(ctx, {
          kind: "CARD",
          creatureUid: leader.uid,
          col: targetEnemy.col,
          row: targetEnemy.row,
          title: targetEnemy.isBoss ? "Boss Immune to Snare" : "Weakened Prey",
          detail: `${dealt} DMG (${Math.ceil((targetEnemy.hp / targetEnemy.maxHp) * 100)}% HP; need ≤35%)`,
          color: "#2dd4bf"
        });
      }
    } else if (def.kind === "SPELL_GEM") {
      this._castSpellGem(def.id, power, targetCol, targetRow, leader, ctx, false);
    }

    this._emitChainEvent(TF_EVENTS.ON_CARD_PLAY, { actor: leader, card }, ctx);
  }

  _castSpellGem(gemId, power, targetCol, targetRow, caster, ctx, isEcho = false) {
    const targetEnemy = this.getEnemyAt(targetCol, targetRow) || this.getAliveEnemies()[0] || null;
    const mods = this.getRelicModifiers();

    if (gemId === "spark_bolt") {
      const dmg = Math.round(power * mods.lightningBonus);
      if (targetEnemy) {
        const dealt = this._damageEnemyDirect(targetEnemy, dmg, "LIGHTNING", isEcho ? "ECHO ZAP" : "ZAP", ctx);
        this._pushStep(ctx, {
          kind: "SPELL",
          creatureUid: caster.uid,
          col: targetEnemy.col,
          row: targetEnemy.row,
          title: isEcho ? "Echo Spark Bolt" : "Spark Bolt",
          detail: `${dealt} Lightning DMG`,
          color: "#38bdf8"
        });
      }
      this._applyTileElement(targetCol, targetRow, "shock", ctx);
    } else if (gemId === "cinder_flare") {
      const dmg = Math.round(power * mods.fireBonus);
      if (targetEnemy) {
        const dealt = this._damageEnemyDirect(targetEnemy, dmg, "FIRE", isEcho ? "ECHO FLARE" : "FLARE", ctx);
        targetEnemy.burnTimer = Math.max(targetEnemy.burnTimer, 2.5);
        this._pushStep(ctx, {
          kind: "SPELL",
          creatureUid: caster.uid,
          col: targetEnemy.col,
          row: targetEnemy.row,
          title: isEcho ? "Echo Cinder Flare" : "Cinder Flare",
          detail: `${dealt} Fire DMG + Burn`,
          color: "#f97316"
        });
      }
      this._applyTileElement(targetCol, targetRow, "fire", ctx);
    } else if (gemId === "tidal_pulse") {
      const rowEnemies = this.getAliveEnemies().filter((e) => e.row === targetRow);
      const hitList = rowEnemies.length > 0 ? rowEnemies : this.getAliveEnemies().slice(0, 2);
      const waterDmg = Math.round(power * mods.waterBonus);
      for (const e of hitList) {
        this._damageEnemyDirect(e, waterDmg, "WATER", "TIDAL", ctx);
      }
      this._applyTileElement(targetCol, targetRow, "water", ctx);
      this._applyTileElement((targetCol + 1) % ARENA_COLS, targetRow, "water", ctx);
      this._pushStep(ctx, {
        kind: "SPELL",
        creatureUid: caster.uid,
        col: targetCol,
        row: targetRow,
        title: isEcho ? "Echo Tidal Pulse" : "Tidal Pulse",
        detail: `${waterDmg} AoE Water + Flooded Row`,
        color: "#7dd3fc"
      });
      if (targetEnemy && targetEnemy.hp > 0) {
        this._pushEnemy(targetEnemy, ctx);
      }
    } else if (gemId === "vital_surge") {
      const healAmt = Math.round(power * mods.allPowerBonus);
      const shieldAmt = Math.round(healAmt * 0.85);
      for (const ally of this.getAliveParty()) {
        ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
        ally.shield += shieldAmt;
      }
      this._pushStep(ctx, {
        kind: "SPELL",
        creatureUid: caster.uid,
        title: isEcho ? "Echo Vital Surge" : "Vital Surge",
        detail: `+${healAmt} HP & +${shieldAmt} Shield to Party`,
        color: "#4ade80"
      });
      this._emitChainEvent(TF_EVENTS.ON_HEAL, { actor: caster, amount: healAmt }, ctx);
      this._emitChainEvent(TF_EVENTS.ON_SHIELD, { actor: caster, amount: shieldAmt }, ctx);
    } else if (gemId === "void_shatter") {
      const chaosDmg = Math.round(power * mods.allPowerBonus);
      if (targetEnemy) {
        const dealt = this._damageEnemyDirect(targetEnemy, chaosDmg, "CHAOS", "VOID", ctx);
        this._pushStep(ctx, {
          kind: "SPELL",
          creatureUid: caster.uid,
          col: targetEnemy.col,
          row: targetEnemy.row,
          title: isEcho ? "Echo Void Shatter" : "Void Shatter",
          detail: `${dealt} Chaos DMG`,
          color: "#f472b6",
          shake: 5
        });
      }
      if (!isEcho) {
        const discarded = this.hand.length > 0 ? this.hand.pop() : null;
        if (discarded) {
          this.discardPile.push(discarded);
          this.drawCards(1);
          this._emitChainEvent(TF_EVENTS.ON_DISCARD, { actor: caster, discarded }, ctx);
        }
      }
    }

    if (!isEcho) {
      this._emitChainEvent(TF_EVENTS.ON_SPELL_CAST, { actor: caster, gemId, col: targetCol, row: targetRow }, ctx);
    }
  }

  _applyTileElement(col, row, elem, ctx) {
    const { x, y } = this.getTileCenter(col, row);
    const radius = 50 * this.getRelicModifiers().radiusMult;
    const preSum = this.getTileSummary(col, row);

    if (elem === "water") {
      const wasBurning = preSum.state === "BURNING_OIL";
      this.floor.paintCircle(x, y, radius, "water", this.simBus);
      audio.reaction("splash_water");
      for (const e of this.getAliveEnemies()) {
        if (e.col === col && e.row === row) {
          e.wetTimer = 2.5;
          e.isSlipping = true;
        }
      }
      if (wasBurning) {
        this._triggerSteamVeil(col, row, ctx);
      }
    } else if (elem === "oil") {
      const converted = this.floor.transmute(x, y, radius + 6, "water", "oil", this.simBus);
      if (converted === 0) {
        this.floor.paintCircle(x, y, radius, "oil", this.simBus);
      }
      audio.reaction("transmute_oil");
      for (const e of this.getAliveEnemies()) {
        if (e.col === col && e.row === row) {
          e.oiledTimer = 3.5;
          e.wetTimer = 0;
        }
      }
    } else if (elem === "fire") {
      const ignitedCount = this.floor.igniteAt(x, y, { hopDelay: 0.04, burnDuration: 3.6 }, this.simBus);
      if (ignitedCount > 0) {
        let hits = 0;
        const infernoBonus = this.hasResonance("SLICK_INFERNO") ? 5 : 0;
        for (const e of this.getAliveEnemies()) {
          const sum = this.getTileSummary(e.col, e.row);
          if (sum.burning > 0 || sum.oil > 0 || (e.col === col && e.row === row)) {
            hits++;
            const burnDmg = Math.round((10 + infernoBonus) * this.getRelicModifiers().fireBonus);
            const dealt = this._damageEnemyDirect(e, burnDmg, "FIRE", "BURN!", ctx);
            e.burnTimer = 3.0;
            e.oiledTimer = 0;
            this._pushStep(ctx, {
              kind: "TILE_REACT",
              col: e.col,
              row: e.row,
              title: hits >= 2 ? "INFERNO CHAIN!" : "CHAIN BURN!",
              detail: `${e.name} took ${dealt} Fire`,
              color: "#fb923c",
              shake: hits >= 2 ? 7 : 4,
              flash: hits >= 2 ? "#fb923c" : null
            });
            if (this.hasResonance("SLICK_INFERNO")) {
              for (const ally of this.getAliveParty()) ally.shield += 4;
            }
          }
        }
        this._emitChainEvent(TF_EVENTS.ON_TILE_REACT, { reactType: "BURN", col, row }, ctx);
      } else if (preSum.state === "WATER") {
        this._triggerSteamVeil(col, row, ctx);
      }
    } else if (elem === "shock") {
      this._capturedReactSteps = [];
      const alive = this.getAliveEnemies();
      const runBridge = this._buildReactionRunBridge();
      const engBridge = this._buildReactionEngineBridge();
      this.reactions.resolveElectricCast(x, y, this.floor, alive, runBridge, this.simBus, engBridge);
      const reactSteps = this._capturedReactSteps;
      this._capturedReactSteps = null;

      let firedOverload = false;
      let firedConduct = false;
      for (const rs of reactSteps) {
        if (rs.label === "OVERLOAD!") firedOverload = true;
        if (rs.label === "CONDUCT!") firedConduct = true;
        const target = this.getEnemyAt(rs.col, rs.row);
        if (rs.label === "CONDUCT!" && target && this.hasResonance("CONDUCTIVE_DELUGE")) {
          target.stunTimer = 1;
          target.steamedTimer = 2;
        }
        this._pushStep(ctx, {
          kind: "TILE_REACT",
          col: rs.col,
          row: rs.row,
          title: rs.label,
          detail: `${rs.amount} ${rs.element}`,
          color: rs.color,
          shake: rs.label === "OVERLOAD!" ? 8 : 4,
          flash: rs.label === "OVERLOAD!" ? "#f0abfc" : null
        });
      }
      if (firedOverload) {
        if (this.hasResonance("TEMPEST_PYRE") && !this._tempestManaRefundedTurn) {
          this._tempestManaRefundedTurn = true;
          this.mana += 1;
          this._pushStep(ctx, {
            kind: "RESONANCE",
            title: "Tempest Pyre!",
            detail: "+1 Mana Refunded",
            color: "#f0abfc"
          });
        }
        this._emitChainEvent(TF_EVENTS.ON_TILE_REACT, { reactType: "OVERLOAD", col, row }, ctx);
      } else if (firedConduct) {
        this._emitChainEvent(TF_EVENTS.ON_TILE_REACT, { reactType: "CONDUCT", col, row }, ctx);
      }
    }
  }

  _triggerSteamVeil(col, row, ctx) {
    for (const ally of this.getAliveParty()) ally.shield += 5;
    const enemy = this.getEnemyAt(col, row);
    if (enemy) enemy.steamedTimer = 2;
    audio.reaction("steam");
    this._pushStep(ctx, {
      kind: "TILE_REACT",
      col,
      row,
      title: "STEAM VEIL!",
      detail: "+5 Party Shield" + (enemy ? ` & ${enemy.name} Blinded (-30% ATK)` : ""),
      color: "#e2e8f0"
    });
    this._emitChainEvent(TF_EVENTS.ON_TILE_REACT, { reactType: "STEAM", col, row }, ctx);
  }

  _damageEnemyDirect(enemy, rawAmount, element, label, ctx = null) {
    if (!enemy || enemy.hp <= 0) return 0;
    let dmg = Math.max(1, Math.round(rawAmount));
    if (enemy.isBoss && this.enemies.some((p) => p.isPylon && p.hp > 0)) {
      dmg = Math.max(1, Math.floor(dmg * 0.5));
    }

    // Enemy Counter-Traits (anti-boredom puzzle counters)
    if (enemy.counterTraitId === "HYDRO_WARD" && element === "FIRE" && !enemy._counterFiredTurn) {
      enemy._counterFiredTurn = true;
      enemy.wetTimer = 2;
      enemy.burnTimer = 0;
      const { x, y } = this.getTileCenter(enemy.col, enemy.row);
      this.floor.paintCircle(x, y, 42, "water");
      if (ctx) {
        this._pushStep(ctx, {
          kind: "ENEMY_BUFF",
          col: enemy.col,
          row: enemy.row,
          title: "Counter: Hydro-Ward!",
          detail: `${enemy.name} doused Fire with Water`,
          color: "#38bdf8"
        });
      }
    } else if (
      enemy.counterTraitId === "STATIC_SIPHON" &&
      element === "LIGHTNING" &&
      !enemy.steamedTimer &&
      !enemy.stunTimer &&
      !enemy._counterFiredTurn
    ) {
      enemy._counterFiredTurn = true;
      enemy.shield += 8;
      if (ctx) {
        this._pushStep(ctx, {
          kind: "ENEMY_BUFF",
          col: enemy.col,
          row: enemy.row,
          title: "Counter: Static Siphon!",
          detail: `${enemy.name} absorbed +8 Shield (Steam/Stun stops it!)`,
          color: "#facc15"
        });
      }
    } else if (enemy.counterTraitId === "THORN_CARAPACE" && element === "PHYSICAL" && label === "STRIKE") {
      const lead = this.getAliveParty()[this.selectedPartySlot] || this.getAliveParty()[0];
      if (lead) {
        this._damagePartyMember(lead, 5);
        if (ctx) {
          this._pushStep(ctx, {
            kind: "ENEMY_ATK",
            creatureUid: lead.uid,
            col: enemy.col,
            row: enemy.row,
            title: "Counter: Thorns!",
            detail: `${lead.name} took 5 Thorn DMG`,
            color: "#fb7185"
          });
        }
      }
    }

    let blocked = 0;
    if (enemy.shield > 0) {
      blocked = Math.min(enemy.shield, dmg);
      enemy.shield -= blocked;
      dmg -= blocked;
    }
    enemy.hp = Math.max(0, enemy.hp - dmg);
    const totalShown = dmg + blocked;
    if (ctx && totalShown > 0) {
      ctx._pendingStepDmg = (ctx._pendingStepDmg || 0) + totalShown;
      ctx._pendingElement = element;
    }

    if (enemy.isBoss && !enemy.phase2 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.phase2 = true;
      enemy.atk += 4;
      enemy.shield += 16;
      const openCol = [0, 2, 1].find((c) => !this.getEnemyAt(c, 1));
      if (openCol !== undefined) {
        const pHp = Math.round(enemy.maxHp * 0.22);
        this.enemies.push({
          uid: this._uid("pylon"),
          id: "shield_pylon",
          name: "Phase-2 Pylon",
          icon: "🔷",
          color: "#c084fc",
          element: "ARCANE",
          col: openCol,
          row: 1,
          pos: this.getTileCenter(openCol, 1),
          radius: 20,
          hp: pHp,
          maxHp: pHp,
          atk: 6,
          shield: 8,
          isBoss: false,
          isElite: false,
          isPylon: true,
          counterTraitId: null,
          wetTimer: 0,
          oiledTimer: 0,
          burnTimer: 0,
          stunTimer: 0,
          steamedTimer: 0,
          shockCooldown: 0,
          isSlipping: false,
          intent: { type: "SHIELD_BOSS", value: 14, label: "Phase-2 Aegis" }
        });
      }
      this.log("log-cap", "[BOSS PHASE 2] Nether Rage! +4 ATK & summoned Phase-2 Pylon!");
      if (ctx) {
        this._pushStep(ctx, {
          kind: "BOSS",
          col: enemy.col,
          row: enemy.row,
          title: "BOSS PHASE 2!",
          detail: "Nether Rage + Pylon Summoned!",
          color: "#ef4444",
          shake: 10,
          flash: "#ef4444"
        });
      }
    }

    if (enemy.hp <= 0) {
      this.totalKills++;
      const goldGain = enemy.isBoss ? 12 : enemy.isElite ? 5 : 2;
      this.gold += goldGain;
      if (ctx) {
        this._pushStep(ctx, {
          kind: "KILL",
          col: enemy.col,
          row: enemy.row,
          isBoss: Boolean(enemy.isBoss),
          isElite: Boolean(enemy.isElite),
          goldGain,
          title: enemy.isBoss ? "BOSS VANQUISHED!" : enemy.isElite ? "RARE SLAIN!" : "SLAIN!",
          detail: `+${goldGain} Gold`,
          color: enemy.isBoss ? "#f59e0b" : enemy.isElite ? "#fbbf24" : "#e5c07b",
          shake: enemy.isBoss ? 12 : enemy.isElite ? 7 : 3
        });
      }
      if (enemy.counterTraitId === "PYRE_MARTYR" && !enemy.captured) {
        for (const ally of this.getAliveParty()) this._damagePartyMember(ally, 7);
        if (ctx) {
          this._pushStep(ctx, {
            kind: "ENEMY_ATK",
            col: enemy.col,
            row: enemy.row,
            title: "PYRE MARTYR DETONATED!",
            detail: "7 AoE DMG to Party (Snare prevents blast!)",
            color: "#fb923c",
            shake: 7
          });
        }
      }
      if (enemy.isBoss) {
        for (const p of this.enemies) {
          if (p.isPylon) p.hp = 0;
        }
      }
      if (ctx) {
        const leader = this.getAliveParty()[0];
        if (leader) this._emitChainEvent(TF_EVENTS.ON_KILL, { actor: leader, target: enemy }, ctx);
      }
    }
    return totalShown;
  }

  _emitChainEvent(eventName, payload, ctx) {
    if (ctx.chainCount >= MAX_CHAIN_TRIGGERS) return;
    const alive = this.getAliveParty();

    for (const creature of alive) {
      if (ctx.chainCount >= MAX_CHAIN_TRIGGERS) break;
      const traitList = getMonsterTraitList(creature);
      for (const { trait, gem } of traitList) {
        if (ctx.chainCount >= MAX_CHAIN_TRIGGERS) break;
        if (!trait || trait.trigger !== eventName) continue;

        const turnKey = `${creature.uid}:${trait.id}`;
        const count = this.turnTraitCounts[turnKey] || 0;
        const cap = (trait.maxPerTurn || 3) + (gem?.extraTriggers || 0);
        if (count >= cap) continue;

        if (trait.reactFilter && !trait.reactFilter.includes(payload.reactType)) continue;
        if (trait.id === "PRISM_WARD" && this.manaGainedFromPrismTurn) continue;
        if (trait.id === "MACRO_CONDUCT_SIPHON" && this._conductManaUsedTurn) continue;

        this.turnTraitCounts[turnKey] = count + 1;
        this._executeCreatureTrait(creature, trait, gem, payload, ctx);
      }
    }
  }

  _executeCreatureTrait(creature, trait, gem, payload, ctx) {
    const starBonus = (creature.starTier - 1) * 4;
    const gemMult = gem?.powerMult || 1.0;
    const geneMult = this.getPartyGeneBonus().allPower;
    const scalePower = (v) => Math.max(1, Math.round(v * gemMult * geneMult));

    if (trait.id === "OILFANG_COAT") {
      const alive = this.getAliveEnemies();
      const target = alive.length > 0 ? alive[Math.floor(this.rng() * alive.length)] : null;
      const col = target ? target.col : Math.floor(this.rng() * ARENA_COLS);
      const row = target ? target.row : Math.floor(this.rng() * ARENA_ROWS);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col,
        row,
        title: `${creature.name}: ${trait.name}`,
        detail: `Splashed Oil on (${col + 1},${row + 1})`,
        color: trait.color
      });
      this._applyTileElement(col, row, "oil", ctx);
    } else if (trait.id === "VOLTSPARK_SURGE") {
      const alive = this.getAliveEnemies().sort((a, b) => a.hp - b.hp);
      const target = alive[0];
      if (!target) return;
      const zapDmg = scalePower((10 + starBonus) * this.getRelicModifiers().lightningBonus);
      const dealt = this._damageEnemyDirect(target, zapDmg, "LIGHTNING", "FREE ZAP", ctx);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col: target.col,
        row: target.row,
        title: `${creature.name}: ${trait.name}`,
        detail: `Free Zap! ${dealt} Lightning to ${target.name}`,
        color: trait.color
      });
      this._applyTileElement(target.col, target.row, "shock", ctx);
    } else if (trait.id === "ASHSHELL_BASTION") {
      const aoeDmg = scalePower(Math.max(3, (payload.amount || 8) * 0.4 + starBonus));
      const alive = this.getAliveEnemies();
      if (alive.length === 0) return;
      const aoeTargets = alive.map((e) => ({ col: e.col, row: e.row }));
      for (const e of alive) {
        this._damageEnemyDirect(e, aoeDmg, "FIRE", "CARAPACE", ctx);
      }
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        aoeTargets,
        title: `${creature.name}: ${trait.name}`,
        detail: `${aoeDmg} AoE Fire to ${alive.length} foes`,
        color: trait.color
      });
    } else if (trait.id === "NECRO_ECHO") {
      const topGem = [...this.discardPile].reverse().find((c) => CARD_DEFS[c.defId]?.kind === "SPELL_GEM");
      if (!topGem) return;
      const halfPower = scalePower(Math.max(4, computeCardPower(topGem) * 0.55));
      const alive = this.getAliveEnemies();
      const target = alive[0];
      const col = target ? target.col : 1;
      const row = target ? target.row : 0;
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col,
        row,
        title: `${creature.name}: ${trait.name}`,
        detail: `Echoed ${CARD_DEFS[topGem.defId].name} (55%)`,
        color: trait.color
      });
      this._castSpellGem(topGem.defId, halfPower, col, row, creature, ctx, true);
    } else if (trait.id === "PYRO_FANG") {
      const target = payload.target;
      if (!target || target.hp <= 0) return;
      const bonus = scalePower(5 + starBonus);
      const dealt = this._damageEnemyDirect(target, bonus, "FIRE", "CINDER", ctx);
      target.burnTimer = Math.max(target.burnTimer, 2.0);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col: target.col,
        row: target.row,
        title: `${creature.name}: ${trait.name}`,
        detail: `+${dealt} Burn & Ignited Tile`,
        color: trait.color
      });
      this._applyTileElement(target.col, target.row, "fire", ctx);
    } else if (trait.id === "TIDECALL_AURA") {
      const alive = this.getAliveEnemies();
      const target = alive.length > 0 ? alive[Math.floor(this.rng() * alive.length)] : null;
      const col = target ? target.col : 1;
      const row = target ? target.row : 0;
      const sh = scalePower(4);
      for (const ally of this.getAliveParty()) ally.shield += sh;
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col,
        row,
        title: `${creature.name}: ${trait.name}`,
        detail: `Water Tile (${col + 1},${row + 1}) & +${sh} Party Shield`,
        color: trait.color
      });
      this._applyTileElement(col, row, "water", ctx);
      this._emitChainEvent(TF_EVENTS.ON_SHIELD, { actor: creature, amount: sh }, ctx);
    } else if (trait.id === "STORM_CONDUIT") {
      const alive = this.getAliveEnemies();
      if (alive.length === 0) return;
      const wetTarget = alive.find((e) => e.wetTimer > 0) || alive[0];
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col: wetTarget.col,
        row: wetTarget.row,
        title: `${creature.name}: ${trait.name}`,
        detail: `Electrified ${wetTarget.name}'s Tile`,
        color: trait.color
      });
      this._applyTileElement(wetTarget.col, wetTarget.row, "shock", ctx);
    } else if (trait.id === "CRIMSON_FEAST") {
      const heal = scalePower(8 + starBonus);
      for (const ally of this.getAliveParty()) {
        ally.hp = Math.min(ally.maxHp, ally.hp + heal);
      }
      this.drawCards(1);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        title: `${creature.name}: ${trait.name}`,
        detail: `+${heal} Party HP & Drew 1 Card`,
        color: trait.color
      });
      this._emitChainEvent(TF_EVENTS.ON_HEAL, { actor: creature, amount: heal }, ctx);
    } else if (trait.id === "SOLAR_MEND") {
      const target = this.getAliveEnemies()[0];
      creature.tempAtk = (creature.tempAtk || 0) + 2;
      if (target) {
        const dealt = this._damageEnemyDirect(target, scalePower(9 + starBonus), "FIRE", "SOLAR", ctx);
        this._pushStep(ctx, {
          kind: "TRAIT",
          creatureUid: creature.uid,
          col: target.col,
          row: target.row,
          title: `${creature.name}: ${trait.name}`,
          detail: `${dealt} Fire & +2 ATK`,
          color: trait.color
        });
      }
    } else if (trait.id === "PRISM_WARD") {
      this.manaGainedFromPrismTurn = true;
      this.mana += 1;
      const lowest = [...this.getAliveParty()].sort((a, b) => a.hp - b.hp)[0];
      if (lowest) lowest.shield += scalePower(5);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        title: `${creature.name}: ${trait.name}`,
        detail: "+1 Mana & +5 Shield to lowest ally",
        color: trait.color
      });
    } else if (trait.id === "MACRO_OVERLOAD_NOVA") {
      const col = payload.col ?? 1;
      const row = payload.row ?? 0;
      const dmg = scalePower(10 + starBonus);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col,
        row,
        title: `${creature.name}: Macro Overload`,
        detail: `Auto-Cast Cinder Flare (${dmg} DMG)`,
        color: trait.color
      });
      this._castSpellGem("cinder_flare", dmg, col, row, creature, ctx, true);
    } else if (trait.id === "MACRO_CONDUCT_SIPHON") {
      this._conductManaUsedTurn = true;
      this.mana += 1;
      const heal = scalePower(6);
      const lowest = [...this.getAliveParty()].sort((a, b) => a.hp - b.hp)[0];
      if (lowest) lowest.hp = Math.min(lowest.maxHp, lowest.hp + heal);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        title: `${creature.name}: Macro Conduct`,
        detail: `+1 Mana & +${heal} HP to ${lowest?.name || "Ally"}`,
        color: trait.color
      });
      this._emitChainEvent(TF_EVENTS.ON_HEAL, { actor: creature, amount: heal }, ctx);
    } else if (trait.id === "MACRO_STEAM_FORTIFY") {
      const sh = scalePower(6);
      for (const ally of this.getAliveParty()) ally.shield += sh;
      const target = this.getAliveEnemies().find((e) => e.steamedTimer > 0) || this.getAliveEnemies()[0];
      let dealt = 0;
      if (target) dealt = this._damageEnemyDirect(target, scalePower(8), "ARCANE", "STEAM", ctx);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col: target?.col,
        row: target?.row,
        title: `${creature.name}: Macro Steam`,
        detail: `+${sh} Party Shield` + (dealt ? ` · ${dealt} Arcane DMG` : ""),
        color: trait.color
      });
      this._emitChainEvent(TF_EVENTS.ON_SHIELD, { actor: creature, amount: sh }, ctx);
    } else if (trait.id === "MACRO_SHIELD_SPARK") {
      const alive = this.getAliveEnemies();
      if (alive.length === 0) return;
      const target = alive[Math.floor(this.rng() * alive.length)];
      const dealt = this._damageEnemyDirect(target, scalePower(5 + starBonus), "LIGHTNING", "ARC", ctx);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col: target.col,
        row: target.row,
        title: `${creature.name}: Macro Aegis Arc`,
        detail: `${dealt} Lightning & Electrified Tile`,
        color: trait.color
      });
      this._applyTileElement(target.col, target.row, "shock", ctx);
    } else if (trait.id === "MACRO_DISCARD_FLOOD") {
      const alive = this.getAliveEnemies();
      const target = alive[0];
      const col = target ? target.col : 1;
      const row = target ? target.row : 0;
      const dmg = scalePower(7 + starBonus);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col,
        row,
        title: `${creature.name}: Macro Tidal`,
        detail: `Auto-Cast Tidal Pulse (${dmg} AoE)`,
        color: trait.color
      });
      this._castSpellGem("tidal_pulse", dmg, col, row, creature, ctx, true);
    } else if (trait.id === "MACRO_KILL_CASCADE") {
      const alive = [...this.getAliveEnemies()].sort((a, b) => b.hp - a.hp);
      const target = alive[0];
      if (!target) return;
      const dmg = scalePower(13 + starBonus);
      this._pushStep(ctx, {
        kind: "TRAIT",
        creatureUid: creature.uid,
        col: target.col,
        row: target.row,
        title: `${creature.name}: Macro Blood Echo`,
        detail: `Echoed Void Shatter (${dmg} DMG)`,
        color: trait.color
      });
      this._castSpellGem("void_shatter", dmg, target.col, target.row, creature, ctx, true);
    }
  }

  endTurn() {
    if (this.phase !== "COMBAT" || this.isResolving) return;
    this.isResolving = true;
    this.selectedCardUid = null;

    while (this.hand.length > 0) {
      this.discardPile.push(this.hand.pop());
    }

    const atlas = this.getAtlasMods();
    const enemySteps = [];
    for (const enemy of this.getAliveEnemies()) {
      enemy._counterFiredTurn = false;
      if (atlas.enemyEnragePerTurn > 0 && !enemy.isPylon) {
        enemy.atk += atlas.enemyEnragePerTurn;
      }

      if (enemy.burnTimer > 0) {
        enemy.burnTimer = Math.max(0, enemy.burnTimer - 1);
        const burnDmg = 5 + this.floorNum;
        this._damageEnemyDirect(enemy, burnDmg, "FIRE", "BURN");
        enemySteps.push({
          kind: "ENEMY_DOT",
          col: enemy.col,
          row: enemy.row,
          title: `${enemy.name} Burns`,
          detail: `${burnDmg} Burn DMG`,
          color: "#fb923c"
        });
        if (enemy.hp <= 0) continue;
      }

      if (enemy.stunTimer > 0) {
        enemy.stunTimer = 0;
        enemy.steamedTimer = Math.max(0, (enemy.steamedTimer || 0) - 1);
        enemy.wetTimer = Math.max(0, (enemy.wetTimer || 0) - 1);
        enemy.oiledTimer = Math.max(0, (enemy.oiledTimer || 0) - 1);
        enemy.isSlipping = enemy.wetTimer > 0;
        enemySteps.push({
          kind: "ENEMY_STUN",
          col: enemy.col,
          row: enemy.row,
          title: `${enemy.name} Stunned!`,
          detail: "Skipped action",
          color: "#38bdf8"
        });
        enemy.intent = this._rollEnemyIntent(enemy);
        continue;
      }

      const slipMult = enemy.isSlipping ? 0.8 : 1.0;
      const isSteamed = (enemy.steamedTimer || 0) > 0;
      const steamMult = isSteamed ? 0.7 : 1.0;
      const atkMult = slipMult * steamMult;
      const debuffNotes = [];
      if (enemy.isSlipping) debuffNotes.push("Wet -20%");
      if (isSteamed) debuffNotes.push("Steamed -30%");
      const debuffTag = debuffNotes.length > 0 ? ` (${debuffNotes.join(", ")})` : "";

      const intent = enemy.intent || { type: "ATTACK", dmg: enemy.atk };
      const aliveParty = this.getAliveParty();
      if (aliveParty.length === 0) break;

      if (intent.type === "ATTACK") {
        const targetAlly = aliveParty[Math.floor(this.rng() * aliveParty.length)];
        const raw = Math.max(1, Math.round(intent.dmg * atkMult));
        const dealt = this._damagePartyMember(targetAlly, raw);
        enemySteps.push({
          kind: "ENEMY_ATK",
          creatureUid: targetAlly.uid,
          col: enemy.col,
          row: enemy.row,
          title: `${enemy.name} -> ${targetAlly.name}`,
          detail: `${dealt} DMG${debuffTag}`,
          color: "#f87171"
        });
      } else if (intent.type === "AOE_ATTACK") {
        const raw = Math.max(1, Math.round(intent.dmg * atkMult));
        for (const ally of aliveParty) this._damagePartyMember(ally, raw);
        enemySteps.push({
          kind: "ENEMY_ATK",
          col: enemy.col,
          row: enemy.row,
          title: `${enemy.name}: ${intent.label}`,
          detail: `${raw} AoE DMG to Party${debuffTag}`,
          color: "#f87171"
        });
      } else if (intent.type === "SHIELD") {
        enemy.shield += intent.value;
        enemySteps.push({
          kind: "ENEMY_BUFF",
          col: enemy.col,
          row: enemy.row,
          title: `${enemy.name} Fortifies`,
          detail: `+${intent.value} Shield`,
          color: "#60a5fa"
        });
      } else if (intent.type === "SHIELD_BOSS") {
        const boss = this.enemies.find((e) => e.isBoss && e.hp > 0);
        if (boss) boss.shield += intent.value;
        enemySteps.push({
          kind: "ENEMY_BUFF",
          col: enemy.col,
          row: enemy.row,
          title: "Pylon Aegis",
          detail: `+${intent.value} Shield to Boss`,
          color: "#38bdf8"
        });
      } else if (intent.type === "HAZARD_OIL" || intent.type === "HAZARD_WATER") {
        const mat = intent.type === "HAZARD_OIL" ? "oil" : "water";
        const { x, y } = this.getTileCenter(enemy.col, enemy.row);
        this.floor.paintCircle(x, y, 48, mat, this.simBus);
        const targetAlly = aliveParty[0];
        const raw = Math.max(1, Math.round((intent.dmg || 6) * atkMult));
        this._damagePartyMember(targetAlly, raw);
        enemySteps.push({
          kind: "ENEMY_ATK",
          creatureUid: targetAlly.uid,
          col: enemy.col,
          row: enemy.row,
          title: `${enemy.name}: ${intent.label}`,
          detail: `${raw} DMG${debuffTag} & ${mat.toUpperCase()} Tile`,
          color: mat === "oil" ? "#c084fc" : "#38bdf8"
        });
      }

      enemy.steamedTimer = Math.max(0, (enemy.steamedTimer || 0) - 1);
      enemy.wetTimer = Math.max(0, (enemy.wetTimer || 0) - 1);
      enemy.oiledTimer = Math.max(0, (enemy.oiledTimer || 0) - 1);
      enemy.isSlipping = enemy.wetTimer > 0;
      enemy.intent = this._rollEnemyIntent(enemy);
    }

    this._playStepsSequentially(enemySteps, () => {
      this.isResolving = false;
      if (!this._checkCombatOutcome()) {
        this.turnNum++;
        this._beginPlayerTurn();
      }
      this.hooks.onUpdate?.();
    });
    this.hooks.onUpdate?.();
  }

  _damagePartyMember(ally, dmg) {
    let rem = dmg;
    if (ally.shield > 0) {
      const blocked = Math.min(ally.shield, rem);
      ally.shield -= blocked;
      rem -= blocked;
    }
    ally.hp = Math.max(0, ally.hp - rem);
    return dmg;
  }

  _createMutatedEggFromEnemy(enemy) {
    const keys = Object.keys(CREATURE_TEMPLATES);
    const tplKey = keys[Math.floor(this.rng() * keys.length)];
    const tpl = CREATURE_TEMPLATES[tplKey];
    const bonusPool = TRAIT_GEM_POOL.filter((t) => t !== tpl.traitId);
    const bonusTrait = bonusPool[Math.floor(this.rng() * bonusPool.length)];

    // Condition-based Mutation Gene if enemy was Snared under elemental status!
    let mutationGeneId = null;
    if (enemy.burnTimer > 0) {
      mutationGeneId = this.rng() < 0.55 ? "SOLAR_CROWN" : "IRIDESCENT_SLICK";
    } else if (enemy.wetTimer > 0 || enemy.stunTimer > 0) {
      mutationGeneId = this.rng() < 0.55 ? "PLASMA_SHELL" : "TIDAL_BLOOD";
    } else if (enemy.oiledTimer > 0 || enemy.steamedTimer > 0) {
      mutationGeneId = this.rng() < 0.6 ? "ABYSSAL_CHROMA" : "IRIDESCENT_SLICK";
    }

    const gene = mutationGeneId ? MUTATION_GENES[mutationGeneId] : null;
    return {
      uid: this._uid("egg"),
      tplId: tpl.tplId,
      name: gene ? `${gene.name.split("-")[0]} ${tpl.name}` : `Mut-${tpl.name}`,
      icon: tpl.icon,
      color: gene ? gene.color : tpl.color,
      traitId: tpl.traitId,
      fusedTraitId: bonusTrait,
      mutationGeneId,
      capturedFrom: enemy.name
    };
  }

  _checkCombatOutcome() {
    if (this.getAliveParty().length === 0) {
      this.phase = "DEFEAT";
      audio.playVaal(true);
      this._updateRecords();
      this.log("log-cap", `[DEFEAT] Party fell on Depth ${this.floorNum} Battle ${this.battleNum}.`);
      return true;
    }

    const alive = this.getAliveEnemies();
    if (alive.length === 0) {
      audio.playWaveFinale(this.battleNum === 4);
      if (this.hooks.onWaveClearFinale) {
        this.isResolving = true;
        this.hooks.onWaveClearFinale(this.battleNum === 4);
        this._scheduleTimeout(() => {
          if (this.destroyed) return;
          this.isResolving = false;
          this._handleBattleVictory();
          this.hooks.onUpdate?.();
        }, 250);
      } else {
        this._handleBattleVictory();
      }
      return true;
    }
    return false;
  }

  _handleBattleVictory() {
    const isBoss = this.battleNum === 4;
    const atlas = this.getAtlasMods();
    const goldGain = isBoss ? 15 : 8 + this.battleNum * 2;
    const baseShards = isBoss ? 24 : 10 + this.floorNum * 2;
    const shardGain = Math.round(baseShards * (1 + atlas.shardMult));
    this.gold += goldGain;
    this.forgeGame.shards += shardGain;

    // Hatch snared Eggs (including Chromatic Mutation Eggs!)
    this.lastHatched = [];
    while (this.pendingEggs.length > 0) {
      const egg = this.pendingEggs.shift();
      const hatched = createMonsterInstance(egg.tplId, this._uid("mon"), 1, egg.fusedTraitId, {
        name: egg.name,
        color: egg.color,
        mutationGeneId: egg.mutationGeneId,
        isShiny: Boolean(egg.mutationGeneId)
      });
      this.roster.push(hatched);
      this.masterDeck.push({
        uid: this._uid("card"),
        defId: "summon",
        kind: "SUMMON",
        tplId: hatched.tplId,
        name: hatched.name,
        icon: hatched.icon,
        color: hatched.color,
        starTier: hatched.starTier,
        traitId: hatched.traitId,
        fusedTraitId: hatched.fusedTraitId,
        mutationGeneId: hatched.mutationGeneId,
        socketedGems: hatched.socketedGems
      });
      this.lastHatched.push(hatched);
      this.log(
        "log-cook",
        `[HATCH] ${hatched.name}${hatched.mutationGeneId ? ` [${MUTATION_GENES[hatched.mutationGeneId].name}]` : ""} hatched!`
      );
    }

    // Roll Spell Gem Drops + 1 Trait/Macro Gem drop onto stash!
    const dropCount = (isBoss ? 3 : 2) + atlas.extraDrop;
    const tx = this.stateMgr.commitTransaction("BATTLE_LOOT", (ctx) => {
      const drops = [];
      for (let i = 0; i < dropCount; i++) {
        const minTier = Math.min(6, (isBoss ? 2 : 1) + atlas.beamTierBonus);
        const item = VaultHooks.rollItemOutcome(
          this.forgeGame,
          this.prng,
          this.stateMgr.getFavorMult(),
          minTier,
          ctx
        );
        item.gemDefId = this.prng.pick(SPELL_GEM_IDS);
        drops.push(item);
      }
      return { drops, summary: `Depth ${this.floorNum} Battle ${this.battleNum} drops` };
    });
    this.stateMgr.setFSM("IDLE");

    if (tx?.outcome?.drops) {
      this.forgeGame.altarDrops.push(...tx.outcome.drops);
      const maxTier = Math.max(...tx.outcome.drops.map((d) => d.tier));
      audio.playLootBeam(maxTier);
      this.hooks.onAltarBeam?.(tx.outcome.drops);
    }

    // Drop a Socketable Trait Gem (higher chance of Macro Gem on Boss/Elites)
    const dropPool = isBoss || this.rng() < 0.48 ? MACRO_TRAIT_IDS : TRAIT_GEM_POOL;
    const pickedTraitId = this.prng.pick(dropPool);
    const tGem = createTraitGem(pickedTraitId, this._uid("tgem"), isBoss ? 2 : 1, false);
    this.traitStash.push(tGem);
    this.log("log-trait", `[TRAIT GEM] Looted T${tGem.tier} ${tGem.name}!`);

    if (isBoss) {
      this.phase = "INTERMISSION";
      this.intermissionTab = "FORGE";
      this.fusionReady = true;
      this.flashSurgeUsedFloor = false;
      this.shopGame.pendingCaches += 1;
      this.openShopIntermission();
      this.log("log-cook", `[DEPTH ${this.floorNum} CLEARED] +${goldGain}g, +${shardGain} Shards! Lab, Atlas & Forge open.`);
    } else {
      this.phase = "VICTORY";
      this.log("log-job", `[VICTORY] Depth ${this.floorNum} Battle ${this.battleNum}/4 cleared! +${goldGain}g, +${shardGain} Shards.`);
    }
    this._updateRecords();
  }

  advanceFromVictory(openHub = false) {
    if (openHub) {
      this.phase = "INTERMISSION";
      this.intermissionTab = "FORGE";
      this.openShopIntermission();
      this.hooks.onUpdate?.();
      return;
    }
    if (this.battleNum < 4) {
      this.startBattle(this.floorNum, this.battleNum + 1);
    } else {
      this.startBattle(this.floorNum + 1, 1);
    }
    this.hooks.onUpdate?.();
  }

  deployNextBattleFromIntermission() {
    this.gold = this.shopGame.gold;
    if (this.battleNum >= 4) {
      this.startBattle(this.floorNum + 1, 1);
    } else {
      this.startBattle(this.floorNum, this.battleNum + 1);
    }
    this.hooks.onUpdate?.();
  }

  // --- TRAIT GEM SOCKETS, MACRO SYNTHESIS & VAAL ---
  socketTraitGem(monsterUid, gemUid) {
    const mon = this.roster.find((m) => m.uid === monsterUid);
    const gemIdx = this.traitStash.findIndex((g) => g.uid === gemUid);
    if (!mon || gemIdx === -1) return false;
    if ((mon.socketedGems?.length || 0) >= (mon.socketCapacity || 3)) {
      this.log("log-cap", `[SOCKETS] ${mon.name} is at max ${mon.socketCapacity} Trait Sockets! Unsocket or fuse to expand.`);
      this.hooks.onUpdate?.();
      return false;
    }
    const [gem] = this.traitStash.splice(gemIdx, 1);
    mon.socketedGems = mon.socketedGems || [];
    mon.socketedGems.push(gem);
    this.selectedTraitGemUid = this.traitStash[0]?.uid || null;
    audio.playCoin(3);
    this.log("log-trait", `[SOCKET] Socketed ${gem.name} into ${mon.name}!`);
    this.hooks.onUpdate?.();
    return true;
  }

  unsocketTraitGem(monsterUid, gemUid) {
    const mon = this.roster.find((m) => m.uid === monsterUid);
    if (!mon || !mon.socketedGems) return false;
    const idx = mon.socketedGems.findIndex((g) => g.uid === gemUid);
    if (idx === -1) return false;
    const [gem] = mon.socketedGems.splice(idx, 1);
    this.traitStash.push(gem);
    this.selectedTraitGemUid = gem.uid;
    audio.playCardSelect();
    this.hooks.onUpdate?.();
    return true;
  }

  craftRandomMacroGem() {
    const COST = 12;
    if (this.forgeGame.shards < COST) {
      this.log("log-cap", `[MACRO SYNTH] Need ${COST} Soul Shards!`);
      this.hooks.onUpdate?.();
      return null;
    }
    this.forgeGame.shards -= COST;
    const macroId = this.prng.pick(MACRO_TRAIT_IDS);
    const gem = createTraitGem(macroId, this._uid("tgem"), 1, false);
    this.traitStash.push(gem);
    this.selectedTraitGemUid = gem.uid;
    audio.playMergeFanfare(3);
    this.log("log-cook", `[MACRO SYNTH] Forged ${gem.name}!`);
    this.hooks.onUpdate?.();
    return gem;
  }

  corruptTraitGem(gemUid) {
    const idx = this.traitStash.findIndex((g) => g.uid === gemUid);
    if (idx === -1) return null;
    const gem = this.traitStash[idx];
    if (gem.corrupted) return null;

    const atlas = this.getAtlasMods();
    const noBrick = atlas.noBrick || this.forgeGame.equippedIdols.includes("vaal");
    const r = this.prng.next();

    if (!noBrick && r < 0.25) {
      this.traitStash.splice(idx, 1);
      this.forgeGame.shards += 8;
      this.selectedTraitGemUid = this.traitStash[0]?.uid || null;
      audio.playVaal(false);
      this.hooks.onShake?.(8);
      this.log("log-cap", `[VAAL GEM] ${gem.name} Bricked into +8 Soul Shards!`);
      this.hooks.onUpdate?.();
      return { result: "BRICK" };
    }
    gem.corrupted = true;
    if (r < 0.62) {
      gem.extraTriggers = (gem.extraTriggers || 0) + 1;
      gem.powerMult = Number((gem.powerMult * 1.15).toFixed(2));
      this.log("log-trait", `[VAAL GEM] ${gem.name} Corrupted -> +1 Max Triggers/Turn!`);
    } else {
      gem.powerMult = Number((gem.powerMult * 1.5).toFixed(2));
      this.log("log-cook", `[VAAL GEM] ${gem.name} Vaal Blessed -> 1.5x Trigger Power!`);
    }
    audio.playVaal(true);
    this.hooks.onAltarBeam?.([{ tier: 5, color: "#e879f9" }]);
    this.hooks.onUpdate?.();
    return { result: "BLESSED", gem };
  }

  // --- ATLAS IDOL BOARD ---
  toggleAtlasIdol(idolId) {
    const idol = ATLAS_IDOLS.find((x) => x.id === idolId);
    if (!idol) return false;
    if (!this.ownedAtlasIdols.includes(idolId)) {
      if (this.forgeGame.shards < idol.cost) {
        this.log("log-cap", `[ATLAS] Need ${idol.cost} Shards to unlock ${idol.name}!`);
        this.hooks.onUpdate?.();
        return false;
      }
      this.forgeGame.shards -= idol.cost;
      this.ownedAtlasIdols.push(idolId);
      audio.playLootBeam(4);
      this.log("log-cook", `[ATLAS] Unlocked ${idol.name}!`);
    }
    if (this.equippedAtlasIdols.includes(idolId)) {
      this.equippedAtlasIdols = this.equippedAtlasIdols.filter((x) => x !== idolId);
    } else {
      if (this.equippedAtlasIdols.length >= 4) this.equippedAtlasIdols.shift();
      this.equippedAtlasIdols.push(idolId);
    }
    audio.playCoin(2);
    this.hooks.onUpdate?.();
    return true;
  }

  // --- PERSISTENT MONSTER SANCTUARY (localStorage) ---
  archiveToSanctuary(monsterUid) {
    const mon = this.roster.find((m) => m.uid === monsterUid);
    if (!mon) return false;
    const snapshot = {
      uid: `sanc_${Date.now()}_${this.nextUid++}`,
      tplId: mon.tplId,
      name: mon.name,
      species: mon.species,
      donorSpecies: mon.donorSpecies || null,
      icon: mon.icon,
      color: mon.color,
      secondaryColor: mon.secondaryColor || mon.color,
      element: mon.element,
      starTier: mon.starTier,
      maxHp: mon.maxHp,
      atk: mon.atk,
      traitId: mon.traitId,
      fusedTraitId: mon.fusedTraitId || null,
      mutationGeneId: mon.mutationGeneId || null,
      isShiny: Boolean(mon.isShiny),
      socketCapacity: mon.socketCapacity || 3,
      socketedGems: (mon.socketedGems || []).map((g) => ({ ...g }))
    };
    this.sanctuary.unshift(snapshot);
    if (this.sanctuary.length > 12) this.sanctuary.pop();
    safeWriteStorage(SANCTUARY_KEY, this.sanctuary);
    audio.playLootBeam(5);
    this.log("log-cook", `[SANCTUARY] Archived ${mon.name} permanently across runs!`);
    this.hooks.onUpdate?.();
    return true;
  }

  importFromSanctuary(sanctuaryUid) {
    if (this.sanctuaryImportUsed) {
      this.log("log-cap", "[SANCTUARY] Already imported 1 Sanctuary creature this run!");
      this.hooks.onUpdate?.();
      return null;
    }
    const snap = this.sanctuary.find((s) => s.uid === sanctuaryUid);
    if (!snap) return null;
    const imported = createMonsterInstance(snap.tplId, this._uid("mon"), snap.starTier || 1, snap.fusedTraitId, {
      name: snap.name,
      color: snap.color,
      secondaryColor: snap.secondaryColor,
      donorSpecies: snap.donorSpecies,
      mutationGeneId: snap.mutationGeneId,
      isShiny: snap.isShiny,
      socketCapacity: snap.socketCapacity,
      socketedGems: (snap.socketedGems || []).map((g, idx) => ({ ...g, uid: this._uid(`ig${idx}`) }))
    });
    imported.maxHp = Math.max(imported.maxHp, snap.maxHp || imported.maxHp);
    imported.hp = imported.maxHp;
    imported.atk = Math.max(imported.atk, snap.atk || imported.atk);

    this.roster.push(imported);
    this.sanctuaryImportUsed = true;
    this.partyUids[this.selectedPartySlot] = imported.uid;
    audio.playMergeFanfare(5);
    this.log("log-cook", `[SANCTUARY] Imported ${imported.name} into Active Party Slot #${this.selectedPartySlot + 1}!`);
    this.hooks.onUpdate?.();
    return imported;
  }

  removeFromSanctuary(sanctuaryUid) {
    this.sanctuary = this.sanctuary.filter((s) => s.uid !== sanctuaryUid);
    safeWriteStorage(SANCTUARY_KEY, this.sanctuary);
    this.hooks.onUpdate?.();
  }

  // --- VAAL FORGE BRIDGE (mechanics-forge.js) ---
  collectAltarDrop(uid) {
    VaultForge.collectDrop(this.stateMgr, uid, {
      onTicker: (msg) => { this.forgeBanner = msg; this.log("log-cook", `[FORGE] ${msg}`); },
      onRender: () => this.hooks.onUpdate?.()
    });
  }

  collectAllAltarDrops() {
    VaultForge.collectAllDrops(this.stateMgr, {
      onTicker: (msg) => { this.forgeBanner = msg; this.log("log-cook", `[FORGE] ${msg}`); },
      onRender: () => this.hooks.onUpdate?.()
    });
  }

  selectForgeSlot(slotIdx) {
    const g = this.forgeGame;
    const item = g.mergeGrid[slotIdx];
    if (g.selectedSlot === null) {
      if (item) g.selectedSlot = slotIdx;
    } else if (g.selectedSlot === slotIdx) {
      g.selectedSlot = null;
    } else {
      const a = g.mergeGrid[g.selectedSlot];
      if (a && item && a.tier === item.tier && a.tier < 7) {
        const ok = VaultForge.performMerge(this.stateMgr, g.selectedSlot, slotIdx, {
          onMergeFx: (_idx, base, nextTier) => {
            this.forgeBanner = `Merged into T${nextTier} ${base.name}!`;
            this.log("log-cook", `[FORGE MERGE] ${this.forgeBanner}`);
            this.hooks.onAltarBeam?.([{ tier: nextTier, color: base.color }]);
          },
          onRender: () => this.hooks.onUpdate?.()
        });
        if (ok) g.selectedSlot = slotIdx;
      } else {
        g.selectedSlot = item ? slotIdx : null;
      }
    }
    this.hooks.onUpdate?.();
  }

  vaalCorruptSelected() {
    const o = VaultForge.vaalCorruptSelected(this.stateMgr, {
      onVaalFx: (_idx, outcome) => {
        this.lastVaalResult = outcome;
        this.forgeBanner = outcome.summary;
        this.log(outcome.result === "BRICK" ? "log-cap" : "log-trait", `[VAAL] ${outcome.summary}`);
        if (outcome.result === "UPGRADE") {
          this.hooks.onAltarBeam?.([{ tier: outcome.tier, color: outcome.color }]);
        } else if (outcome.result === "BRICK") {
          this.hooks.onShake?.(8);
        }
      },
      onRender: () => this.hooks.onUpdate?.()
    });
    return o;
  }

  salvageSelectedForgeGem() {
    VaultForge.salvageSelected(this.stateMgr, {
      onTicker: (msg) => { this.forgeBanner = msg; this.log("log-job", `[SALVAGE] ${msg}`); },
      onRender: () => this.hooks.onUpdate?.()
    });
  }

  infuseSelectedGemToDeck(deckCardUid) {
    const g = this.forgeGame;
    if (g.selectedSlot === null) return false;
    const item = g.mergeGrid[g.selectedSlot];
    const card = this.masterDeck.find((c) => c.uid === deckCardUid && CARD_DEFS[c.defId]?.kind === "SPELL_GEM");
    if (!item || !card) return false;

    card.tier = Math.max(card.tier || 1, item.tier);
    if (item.corrupted) {
      card.corrupted = true;
      card.valueMult = 2.5;
    }
    card.customName = `${CARD_DEFS[card.defId].name} T${card.tier}${card.corrupted ? " (Vaal)" : ""}`;
    g.mergeGrid[g.selectedSlot] = null;
    g.selectedSlot = null;
    audio.playMergeFanfare(card.tier);
    this.forgeBanner = `Infused ${card.customName} into Deck!`;
    this.log("log-cook", `[INFUSE] ${this.forgeBanner}`);
    this.hooks.onUpdate?.();
    return true;
  }

  // --- SHOP BRIDGE ---
  openShopIntermission() {
    this.shopGame.gold = this.gold;
    this.shopGame.wave = this.floorNum;
    if (this.shopGame.offeredRelics.length === 0) {
      offerWaveRelics(this.shopGame);
    }
    if (this.shopGame.shopSlots.every((s) => s === null)) {
      this._shopRoll(true);
    }
  }

  _shopCallbacks() {
    return {
      onBanner: (msg) => {
        if (this.destroyed) return;
        this.shopBanner = msg;
        this.log("log-cook", `[SHOP] ${msg}`);
        this._syncShopMonstersToParty();
        this.hooks.onUpdate?.();
      },
      onCacheText: (msg) => {
        if (this.destroyed) return;
        this.cacheStatus = msg;
        this._syncShopMonstersToParty();
        this.hooks.onUpdate?.();
      },
      onRenderShop: () => {
        if (this.destroyed) return;
        this.gold = this.shopGame.gold;
        this._syncShopMonstersToParty();
        this.hooks.onUpdate?.();
      },
      onHudUpdate: () => {
        if (this.destroyed) return;
        this.gold = this.shopGame.gold;
        this.hooks.onUpdate?.();
      }
    };
  }

  _shopRoll(isFreeInitial = false) {
    executeShopRoll(this.shopGame, isFreeInitial, this._shopCallbacks());
  }

  rerollShop() {
    this.shopGame.gold = this.gold;
    executeShopRoll(this.shopGame, false, this._shopCallbacks());
  }

  buyShopSlot(slotIdx) {
    this.shopGame.gold = this.gold;
    const slotWeaponId = this.shopGame.shopSlots[slotIdx];
    buySlot(this.shopGame, slotIdx, this._shopCallbacks());
    if (slotWeaponId && !this.shopGame.shopSlots[slotIdx]) {
      const map = SHOP_MONSTER_MAP[slotWeaponId];
      if (map) {
        const mon = createMonsterInstance(map.tplId, this._uid("mon"), 1);
        this.roster.push(mon);
        this.masterDeck.push({
          uid: this._uid("card"),
          defId: map.cardId,
          kind: CARD_DEFS[map.cardId].kind,
          tier: 1,
          corrupted: false,
          valueMult: 1
        });
      }
      this._syncShopMonstersToParty();
    }
    this.gold = this.shopGame.gold;
    this.hooks.onUpdate?.();
  }

  banishShopSlot(slotIdx) {
    const slotWeaponId = this.shopGame.shopSlots[slotIdx];
    banishSlot(this.shopGame, slotIdx, this._shopCallbacks());
    if (slotWeaponId && this.shopGame.banishedIds.has(slotWeaponId)) {
      const map = SHOP_MONSTER_MAP[slotWeaponId];
      if (map) {
        this.banishedCardIds.add(map.cardId);
        this.masterDeck = this.masterDeck.filter((c) => c.defId !== map.cardId);
      }
    }
    this.hooks.onUpdate?.();
  }

  openBeaconCache() {
    this.shopGame.gold = this.gold;
    openPendingCache(this.shopGame, this._shopCallbacks());
    this.gold = this.shopGame.gold;
    this.hooks.onUpdate?.();
  }

  sellShopWeapon(uid) {
    sellWeapon(this.shopGame, uid, this._shopCallbacks());
    this.gold = this.shopGame.gold;
    this.hooks.onUpdate?.();
  }

  pickShopRelic(idx) {
    const relic = this.shopGame.offeredRelics[idx];
    if (!relic) return;
    selectRelic(this.shopGame, relic, this._shopCallbacks());
    this.log("log-cook", `[RELIC] Acquired ${relic.name}: ${relic.desc}`);
    this.hooks.onUpdate?.();
  }

  _syncShopMonstersToParty() {
    const bestTierByTpl = {};
    for (const w of this.shopGame.player.weapons) {
      const map = SHOP_MONSTER_MAP[w.id];
      if (!map) continue;
      bestTierByTpl[map.tplId] = Math.max(bestTierByTpl[map.tplId] || 1, w.tier);
    }
    for (const m of this.roster) {
      const targetStar = bestTierByTpl[m.tplId];
      if (targetStar && targetStar > m.starTier) {
        const upgraded = createMonsterInstance(m.tplId, m.uid, targetStar, m.fusedTraitId, {
          name: m.name,
          mutationGeneId: m.mutationGeneId,
          socketedGems: m.socketedGems
        });
        m.starTier = upgraded.starTier;
        m.maxHp = upgraded.maxHp;
        m.hp = Math.min(m.maxHp, m.hp + Math.round(upgraded.maxHp * 0.4));
        m.atk = upgraded.atk;
        m.socketCapacity = Math.max(m.socketCapacity || 3, upgraded.socketCapacity);
      }
    }
  }

  // --- MYTHIC PITY PACKS & FUSION LAB ---
  openMythicPack() {
    const COST = 15;
    if (this.forgeGame.shards < COST) {
      this.log("log-cap", `[PITY PACK] Need ${COST} Soul Shards!`);
      this.hooks.onUpdate?.();
      return null;
    }
    this.forgeGame.shards -= COST;
    audio.playTapChest(2, true);

    const tx = this.stateMgr.commitTransaction("MYTHIC_PACK", (ctx) => {
      const item = VaultHooks.rollItemOutcome(
        this.forgeGame,
        this.prng,
        this.stateMgr.getFavorMult(),
        2,
        ctx
      );
      return { drops: [item], summary: `Mythic Pack -> T${item.tier} ${item.name}` };
    });
    this.stateMgr.setFSM("IDLE");

    const rolled = tx?.outcome?.drops?.[0];
    if (!rolled) return null;

    const allTpls = Object.values(CREATURE_TEMPLATES).filter((tpl) => {
      const linked = Object.entries(SHOP_MONSTER_MAP).find(([, v]) => v.tplId === tpl.tplId);
      return !linked || !this.shopGame.banishedIds.has(linked[0]);
    });
    const highPool = allTpls.filter((t) => t.rarity >= 3);
    const chosenTpl = rolled.tier >= 5 && highPool.length > 0
      ? this.prng.pick(highPool)
      : this.prng.pick(allTpls);

    const bonusPool = TRAIT_GEM_POOL.filter((t) => t !== chosenTpl.traitId);
    const bonusTrait = rolled.tier >= 4 ? this.prng.pick(bonusPool) : null;
    const starTier = rolled.tier >= 6 ? 2 : 1;
    const geneKeys = Object.keys(MUTATION_GENES);
    const geneId = rolled.tier >= 5 ? this.prng.pick(geneKeys) : null;

    const mon = createMonsterInstance(chosenTpl.tplId, this._uid("mon"), starTier, bonusTrait, {
      mutationGeneId: geneId,
      isShiny: Boolean(geneId)
    });
    this.roster.push(mon);
    this.masterDeck.push({
      uid: this._uid("card"),
      defId: "summon",
      kind: "SUMMON",
      tplId: mon.tplId,
      name: mon.name,
      icon: mon.icon,
      color: mon.color,
      starTier: mon.starTier,
      traitId: mon.traitId,
      fusedTraitId: mon.fusedTraitId,
      mutationGeneId: mon.mutationGeneId,
      socketedGems: mon.socketedGems
    });

    if (tx.outcome.drops.length > 1) {
      const echoGem = tx.outcome.drops[1];
      echoGem.gemDefId = this.prng.pick(SPELL_GEM_IDS);
      this.forgeGame.altarDrops.push(echoGem);
    }

    audio.playLootBeam(rolled.tier);
    this.hooks.onAltarBeam?.([rolled]);
    const entry = {
      tier: rolled.tier,
      color: rolled.color,
      monster: mon,
      isMythic: rolled.tier >= 5
    };
    this.lastPackResults.unshift(entry);
    if (this.lastPackResults.length > 6) this.lastPackResults.pop();
    this.log(
      rolled.tier >= 5 ? "log-cook" : "log-trait",
      `[PITY PACK T${rolled.tier}] Recruited ${mon.name} (${mon.starTier}★${geneId ? ` · ${MUTATION_GENES[geneId].name}` : ""})!`
    );
    this.hooks.onUpdate?.();
    return entry;
  }

  toggleIdol(idolId) {
    return this.toggleAtlasIdol(idolId);
  }

  fuseTwoMonsters(primaryUid, donorUid) {
    if (!this.fusionReady) {
      this.log("log-cap", "[GENETICS LAB] Already bred on this depth! Clear next depth boss to recharge.");
      return null;
    }
    if (primaryUid === donorUid) return null;
    const primary = this.roster.find((m) => m.uid === primaryUid);
    const donor = this.roster.find((m) => m.uid === donorUid);
    if (!primary || !donor) return null;
    if (this.roster.length <= 3) {
      this.log("log-cap", "[GENETICS LAB] Need at least 4 monsters in Roster before fusing down!");
      return null;
    }

    const geneKeys = Object.keys(MUTATION_GENES);
    const bonusGene = !primary.mutationGeneId && !donor.mutationGeneId
      ? this.prng.pick(geneKeys)
      : null;

    const hybrid = fuseMonsters(primary, donor, this._uid("mon"), bonusGene);
    if (hybrid.overflowGems?.length) {
      this.traitStash.push(...hybrid.overflowGems);
      delete hybrid.overflowGems;
    }

    const pSlot = this.partyUids.indexOf(primary.uid);
    const dSlot = this.partyUids.indexOf(donor.uid);
    this.roster = this.roster.filter((m) => m.uid !== primary.uid && m.uid !== donor.uid);
    this.roster.push(hybrid);

    if (pSlot >= 0) this.partyUids[pSlot] = hybrid.uid;
    if (dSlot >= 0) {
      const replacement = this.roster.find((m) => !this.partyUids.includes(m.uid));
      if (replacement) this.partyUids[dSlot] = replacement.uid;
    }

    this.fusionReady = false;
    audio.playMergeFanfare(5);
    this.hooks.onAltarBeam?.([{ tier: 5, color: hybrid.color }]);
    this.log(
      "log-cook",
      `[GENETICS LAB] Bred ${hybrid.name} (${hybrid.socketCapacity} Sockets${hybrid.mutationGeneId ? ` · ${MUTATION_GENES[hybrid.mutationGeneId].name}` : ""})!`
    );
    this.hooks.onUpdate?.();
    return hybrid;
  }

  swapPartySlot(slotIdx, monsterUid) {
    const existingIdx = this.partyUids.indexOf(monsterUid);
    if (existingIdx === slotIdx) return;
    if (existingIdx >= 0) {
      const tmp = this.partyUids[slotIdx];
      this.partyUids[slotIdx] = monsterUid;
      this.partyUids[existingIdx] = tmp;
    } else {
      this.partyUids[slotIdx] = monsterUid;
    }
    audio.playCoin(1);
    this.hooks.onUpdate?.();
  }
}
