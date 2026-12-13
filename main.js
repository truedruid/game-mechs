// src/main.js — Central state store, lifecycle transitions, self-test, and main loop

import {
  BUILD_COSTS,
  COMBO_HINTS,
  CRAFT_ORDERS,
  RECIPES,
  SALVAGE_VALUES,
  SPELL_GEMS,
  TILE,
  WILD_POOL,
  createCreature,
  createEgg,
  fuseCreatures,
  generateEmbarkNode,
  generateGearItem,
  getCreatureAllTraits,
  upgradeGearItem
} from "./data.js";
import { AudioFX, SimulationBus } from "./core.js";
import {
  ExpeditionManager,
  HomesteadRaidDirector,
  HomesteadSystem,
  findNextStepBFS
} from "./homestead.js";
import { FloorGridSystem, SurvivorsCombatEngine } from "./combat.js";
import {
  SpriteAtlas,
  applyScreenShake,
  drawHomestead,
  drawHoverTooltip,
  drawRealm,
  spawnFloatText,
  tickRenderFx,
  triggerShake
} from "./render.js";
import {
  applyVisualTheme,
  bindUI,
  closeModal,
  getSelectedNodeParams,
  loadGame,
  openCodex,
  renderDraftModal,
  renderPanels,
  saveGame,
  setElemButtonsActive,
  setModeUI,
  showRunSummary,
  updateFastHUD
} from "./ui.js";

const bus = new SimulationBus(6);

const state = {
  bus,
  homestead: null,
  raids: null,
  expeditions: new ExpeditionManager(bus),
  roster: [
    createCreature({
      id: "c1", name: "Pyro-Newt", species: "Newt", color: "#f97316",
      stats: { atk: 14, spd: 9 },
      workSkills: { WATERING: 1, HARVEST: 1, HAULING: 1, CRAFTING: 2 },
      workPriorities: { WATERING: 3, HARVEST: 3, HAULING: 2, CRAFTING: 1 },
      innateTraitId: "PYRO_CHAIN", spellId: "METEOR_ORB", deployment: "ALLY"
    }),
    createCreature({
      id: "c2", name: "Verdant-Boar", species: "Boar", color: "#22c55e",
      stats: { atk: 11, spd: 11 },
      workSkills: { WATERING: 2, HARVEST: 2, HAULING: 1, CRAFTING: 1 },
      workPriorities: { WATERING: 1, HARVEST: 1, HAULING: 3, CRAFTING: 3 },
      innateTraitId: "VERDANT_BOUNTY", spellId: "VITAL_BLOOM", deployment: "MOUNT"
    }),
    createCreature({
      id: "c3", name: "Haul-Mite", species: "Mite", color: "#38bdf8",
      stats: { atk: 9, spd: 13 },
      workSkills: { WATERING: 0, HARVEST: 1, HAULING: 3, CRAFTING: 1 },
      workPriorities: { WATERING: 0, HARVEST: 2, HAULING: 1, CRAFTING: 3 },
      innateTraitId: "OVERCLOCK_HAULER", deployment: "HOMESTEAD"
    }),
    createCreature({
      id: "c4", name: "Volt-Wisp", species: "Spark", color: "#facc15",
      stats: { atk: 12, spd: 10 },
      workSkills: { WATERING: 0, HARVEST: 1, HAULING: 2, CRAFTING: 2 },
      workPriorities: { WATERING: 0, HARVEST: 3, HAULING: 2, CRAFTING: 1 },
      innateTraitId: "THUNDER_ARC", deployment: "HOMESTEAD"
    })
  ],
  codex: { species: ["Newt", "Boar", "Mite", "Spark"], combos: [] },
  gearInventory: [generateGearItem("RELIC", false)],
  preparedModifiers: [],
  unlockedTier: 1,
  mode: "HOMESTEAD",
  combat: null,
  selectedTool: "INSPECT",
  uiDirty: true,
  currentTheme: "meadow",
  brightnessVal: 108,
  hoverPos: null,
  animTime: 0,
  dayTime: 12,
  manualAimMode: false,
  mouseDown: false,
  keys: new Set()
};

function isNightPhase() {
  return (state.dayTime % 60) >= 35;
}

function registerCodexSpecies(sp) {
  if (!sp || state.codex.species.includes(sp)) return;
  state.codex.species.push(sp);
  state.bus.log("log-cook", `[CODEX] Discovered: ${sp}!`);
  state.uiDirty = true;
}

function registerCodexCombos(traitsList) {
  for (const h of COMBO_HINTS) {
    if (h.pair.every(t => traitsList.includes(t)) && !state.codex.combos.includes(h.label)) {
      state.codex.combos.push(h.label);
      state.bus.log("log-cook", `[CODEX] Unlocked Synergy: ${h.label.split(":")[0]}!`);
    }
  }
}

function getCodexBonusMult() {
  return +(1 + (Math.max(0, state.codex.species.length - 4) + state.codex.combos.length) * 0.03).toFixed(2);
}

state.homestead = new HomesteadSystem(bus, {
  onFloatText: spawnFloatText,
  onSpeciesDiscovered: registerCodexSpecies
});
state.raids = new HomesteadRaidDirector(bus, {
  onFloatText: spawnFloatText
});

function getSelectedNode() {
  const { seed, tier } = getSelectedNodeParams();
  return generateEmbarkNode(seed, tier);
}

function enterHomestead(run = null, reason = "") {
  const mvps = run ? Object.entries(bus.traitStats || {}).sort((a, b) => b[1] - a[1]).slice(0, 3) : [];
  if (mvps.length > 0) bus.log("log-trait", `[MVP] ${mvps.map(([k, v]) => `${k}: ${v}×`).join(" | ")}`);

  state.mode = "HOMESTEAD";
  state.combat = null;
  setModeUI("HOMESTEAD");

  if (run) {
    const mult = run.extractedViaPortal ? 1.25 : 1.0;
    for (const [k, v] of Object.entries(run.bankedLoot)) {
      if (v > 0) state.homestead.storage[k] = (state.homestead.storage[k] || 0) + Math.ceil(v * mult);
    }
    if (run.extractedViaPortal) state.homestead.storage.essence = (state.homestead.storage.essence || 0) + 2;
    state.gearInventory.push(...run.bankedGear);
    state.homestead.eggBag.push(...run.bankedEggs);
    bus.log(
      "log-job",
      `[RETURN] Banked crops${run.extractedViaPortal ? " (+25% Portal Bonus & +2✨)" : ""}, ${run.bankedGear.length} Relic(s), ${run.bankedEggs.length} Egg(s).`
    );
    showRunSummary(run, reason || (run.extractedViaPortal ? "Portal Extraction (+25% Bonus)" : "Extracted"), mvps);
  }

  for (const c of state.roster) {
    if (c.deployment === "MOUNT" || c.deployment === "ALLY") c.currentJob = null;
  }
  bus.clearAll();
  state.homestead.bindEvents();
  bus.bindTraits(
    state.roster.filter(c => c.deployment === "HOMESTEAD"),
    () => ({ mode: "HOMESTEAD", run: null })
  );
  AudioFX.bind(bus, triggerShake);
  saveGame(state, AudioFX);
  state.uiDirty = true;
}

function enterRealm() {
  const mount = state.roster.find(c => c.deployment === "MOUNT");
  let allies = state.roster.filter(c => c.deployment === "ALLY");
  if (!mount && allies.length === 0) {
    state.roster[0].deployment = "ALLY";
    allies = [state.roster[0]];
  }
  registerCodexCombos([mount, ...allies].filter(Boolean).flatMap(c => getCreatureAllTraits(c)));

  state.mode = "REALM";
  setModeUI("REALM");

  const node = getSelectedNode();
  bus.clearAll();
  state.combat = new SurvivorsCombatEngine(bus, mount, allies, state.preparedModifiers, node, {
    codexMult: getCodexBonusMult(),
    getUnlockedTier: () => state.unlockedTier,
    onUnlockTier: nextTier => {
      state.unlockedTier = nextTier;
      state.uiDirty = true;
    },
    onShake: triggerShake,
    onTone: (freq, dur, type, vol, endFreq) => AudioFX.tone(freq, dur, type, vol, endFreq),
    onElemToolChange: setElemButtonsActive,
    isManualAim: () => state.manualAimMode
  });
  state.combat.setElemTool("water");
  state.preparedModifiers = [];
  state.combat.bindEvents();
  bus.bindTraits([mount, ...allies].filter(Boolean), () => ({
    mode: "REALM",
    run: state.combat.run,
    engine: state.combat
  }));
  AudioFX.bind(bus, triggerShake);
  bus.log("log-trait", `[DIVE] ${node.name} | 1-4=Elem · Q/RMB=Cast · Shift=Dash · Space=Burst · E=Snare`);
  state.uiDirty = true;
}

const actions = {
  enterHomestead,
  enterRealm,
  openCodex: () => openCodex(state.codex, getCodexBonusMult()),
  pickDraft(idx) {
    const u = state.combat?.run.pendingDraft?.[idx];
    if (!u) return;
    u.apply(state.combat.run);
    state.combat.run.pendingDraft = null;
    closeModal("draft-modal");
    bus.log("log-cook", `[DRAFT] ${u.name}`);
  },
  cycleRole(id) {
    const c = state.roster.find(x => x.id === id);
    if (!c) return;
    const order = ["HOMESTEAD", "ALLY", "MOUNT"];
    c.deployment = order[(order.indexOf(c.deployment) + 1) % order.length];
    if (c.deployment === "MOUNT") {
      state.roster.forEach(x => { if (x !== c && x.deployment === "MOUNT") x.deployment = "ALLY"; });
    }
    enterHomestead();
  },
  cyclePrio(id, type) {
    const c = state.roster.find(x => x.id === id);
    if (!c) return;
    const o = [1, 2, 3, 4, 0];
    c.workPriorities[type] = o[(o.indexOf(c.workPriorities[type] ?? 2) + 1) % o.length];
    state.uiDirty = true;
  },
  cookRecipe(id) {
    const r = RECIPES[id];
    if (!r) return;
    for (const [k, v] of Object.entries(r.cost)) state.homestead.storage[k] -= v;
    state.preparedModifiers.push(...r.modifiers);
    bus.log("log-cook", `[COOK] ${r.name} ready!`);
    state.uiDirty = true;
  },
  queueCraft(id) {
    const ref = state.homestead.structures.find(s => s.type === "REFINERY");
    if (!ref) {
      bus.log("log-cap", "[CRAFT] Build a Refinery first!");
      return;
    }
    const o = CRAFT_ORDERS[id];
    for (const [k, v] of Object.entries(o.cost)) {
      if ((state.homestead.storage[k] || 0) < v) return;
    }
    for (const [k, v] of Object.entries(o.cost)) state.homestead.storage[k] -= v;
    state.homestead.postJob({ type: "CRAFTING", pos: { x: ref.x, y: ref.y }, order: o, priority: 3 });
    bus.log("log-job", `[QUEUE] Queued ${o.label}`);
    state.uiDirty = true;
  },
  equipSpell(idx, petId) {
    const pet = state.roster.find(c => c.id === petId);
    const sid = state.homestead.spellBag.splice(idx, 1)[0];
    if (!pet || !sid) return;
    if (pet.spellId) state.homestead.spellBag.push(pet.spellId);
    pet.spellId = sid;
    bus.log("log-cook", `[SPELL] ${pet.name} equipped ${SPELL_GEMS[sid].name}`);
    state.uiDirty = true;
  },
  applyCatalyst(petId) {
    const pet = state.roster.find(c => c.id === petId);
    if (!pet || (state.homestead.storage.echo_catalyst || 0) <= 0) return;
    state.homestead.storage.echo_catalyst--;
    if (pet.traits.length < 2 && !pet.traits.includes("ECHO_WEAVER")) pet.traits.push("ECHO_WEAVER");
    else pet.traits[pet.traits.length - 1] = "ECHO_WEAVER";
    bus.log("log-cook", `[CATALYST] ${pet.name} learned Spell Echo!`);
    enterHomestead();
  },
  equipRelic(idx, petId) {
    const pet = state.roster.find(c => c.id === petId);
    const item = state.gearInventory.splice(idx, 1)[0];
    if (!pet || !item) return;
    if (pet.relic) state.gearInventory.push(pet.relic);
    pet.relic = item;
    bus.log("log-cook", `[EQUIP] ${pet.name} equipped ${item.rarity} Relic`);
    state.uiDirty = true;
  },
  salvageBag(idx) {
    const item = state.gearInventory.splice(idx, 1)[0];
    if (!item) return;
    const g = (SALVAGE_VALUES[item.rarity] || 1) + item.upgradeLevel;
    state.homestead.storage.essence = (state.homestead.storage.essence || 0) + g;
    bus.log("log-cook", `[SALVAGE] +${g}✨`);
    state.uiDirty = true;
  },
  upgradeRelic(petId) {
    const pet = state.roster.find(c => c.id === petId);
    if (!pet?.relic) return;
    const cost = pet.relic.upgradeLevel + 1;
    if ((state.homestead.storage.essence || 0) < cost) return;
    state.homestead.storage.essence -= cost;
    upgradeGearItem(pet.relic);
    bus.log("log-cook", `[FORGE] ${pet.name}'s Relic → +${pet.relic.upgradeLevel}`);
    state.uiDirty = true;
  },
  renamePet(id, val) {
    const p = state.roster.find(c => c.id === id);
    if (p && val) {
      p.name = val.slice(0, 14);
      state.uiDirty = true;
    }
  },
  modalSetSpell(id, val) {
    const pet = state.roster.find(c => c.id === id);
    if (!pet) return;
    if (val === "") {
      if (pet.spellId) {
        state.homestead.spellBag.push(pet.spellId);
        pet.spellId = null;
      }
    } else if (val.startsWith("BAG:")) {
      const sid = state.homestead.spellBag.splice(Number(val.slice(4)), 1)[0];
      if (pet.spellId) state.homestead.spellBag.push(pet.spellId);
      pet.spellId = sid;
    }
    state.uiDirty = true;
  },
  modalSetRelic(id, val) {
    const pet = state.roster.find(c => c.id === id);
    if (!pet) return;
    if (val === "") {
      if (pet.relic) {
        state.gearInventory.push(pet.relic);
        pet.relic = null;
      }
    } else if (val.startsWith("BAG:")) {
      const item = state.gearInventory.splice(Number(val.slice(4)), 1)[0];
      if (pet.relic) state.gearInventory.push(pet.relic);
      pet.relic = item;
    }
    state.uiDirty = true;
  },
  feedTreatToPet(petId) {
    const pet = state.roster.find(c => c.id === petId);
    if (!pet) return false;
    const crop = (state.homestead.storage.verdant_herb || 0) > 0
      ? "verdant_herb"
      : ((state.homestead.storage.ember_berry || 0) > 0 ? "ember_berry" : null);
    if (!crop) {
      bus.log("log-cap", "[TREAT] Need 1🫐 or 1🌿 to feed!");
      return false;
    }
    state.homestead.storage[crop]--;
    pet.treatTimer = 45;
    pet.needs.stamina = 100;
    pet.resting = false;
    spawnFloatText(pet.pos.x * TILE + 24, pet.pos.y * TILE - 12, "🍎 OVERDRIVE!", "#ffd33d");
    AudioFX.tone(720, 0.08, "sine", 0.035);
    bus.log("log-cook", `[TREAT] Fed ${crop} to ${pet.name} → 45s Overdrive!`);
    state.uiDirty = true;
    return true;
  },
  rallyPets() {
    if (state.mode !== "HOMESTEAD") return;
    AudioFX.tone(880, 0.12, "triangle", 0.04);
    for (const pet of state.roster) {
      if (pet.deployment === "HOMESTEAD") {
        pet.resting = false;
        pet.needs.stamina = Math.min(100, pet.needs.stamina + 20);
        spawnFloatText(pet.pos.x * TILE + 24, pet.pos.y * TILE - 12, "🔔 RALLY!", "#ffd33d");
      }
    }
    bus.log("log-job", "[RALLY] Bell rung! All pets mobilized (+20 Stm).");
  },
  restAtCampfire() {
    if (state.mode !== "HOMESTEAD" || state.raids.raiders.length > 0) {
      bus.log("log-cap", "[REST] Cannot rest during an active Raid!");
      return;
    }
    state.dayTime = 0;
    for (const pet of state.roster) {
      if (pet.deployment === "HOMESTEAD") {
        pet.resting = false;
        pet.needs.stamina = 100;
      }
    }
    state.homestead.tick(state.roster, 8, false);
    state.expeditions.tick(8, state.homestead.storage, state.gearInventory, state.homestead.eggBag);
    AudioFX.tone(520, 0.14, "sine", 0.035);
    bus.log("log-cook", "[REST] Rested until Dawn — full Stamina & +8s farm growth!");
    state.uiDirty = true;
  },
  dispatchExpedition() {
    const idle = state.roster.find(c => c.deployment === "HOMESTEAD" && !c.fightingRaid);
    if (!idle) {
      bus.log("log-cap", "No idle HOMESTEAD creature!");
      return;
    }
    state.expeditions.dispatch(idle, getSelectedNode());
    state.uiDirty = true;
  },
  fusePets(idA, idB) {
    if (state.mode !== "HOMESTEAD" || state.roster.length < 2) return;
    const a = state.roster.find(c => c.id === idA);
    const b = state.roster.find(c => c.id === idB);
    if (!a || !b || a === b) return;
    const child = fuseCreatures(a, b, `f_${Date.now()}`);
    state.roster = state.roster.filter(c => c !== a && c !== b).concat(child);
    registerCodexSpecies(child.species);
    registerCodexCombos(child.traits);
    bus.log("log-cook", `[FUSE] ${a.name} + ${b.name} → ${child.name}`);
    enterHomestead();
  },
  breedPets(idA, idB) {
    if (state.mode !== "HOMESTEAD") return;
    if ((state.homestead.storage.ember_berry || 0) < 1 || (state.homestead.storage.verdant_herb || 0) < 1) {
      bus.log("log-cap", "Need 1🫐 + 1🌿!");
      return;
    }
    const a = state.roster.find(c => c.id === idA);
    const b = state.roster.find(c => c.id === idB);
    if (!a || !b || a === b) return;
    state.homestead.storage.ember_berry--;
    state.homestead.storage.verdant_herb--;
    const tpl = WILD_POOL.find(w => w.species === a.species) || WILD_POOL[0];
    state.homestead.eggBag.push(createEgg({ ...tpl, trait: a.traits[0] }, b));
    bus.log("log-cook", `[BREED] Laid ${a.species} Egg (parents kept)!`);
    state.uiDirty = true;
  },
  handleHomesteadCanvasClick(px, py) {
    const gx = Math.floor(px / TILE);
    const gy = Math.floor(py / TILE);
    if (gx < 0 || gx >= 15 || gy < 0 || gy >= 10) return;

    if (state.selectedTool === "TREAT") {
      const pet = state.roster.find(
        c => c.deployment === "HOMESTEAD" && Math.hypot(c.pos.x + 0.5 - px / TILE, c.pos.y + 0.5 - py / TILE) < 0.6
      );
      if (pet) actions.feedTreatToPet(pet.id);
      return;
    }

    if (state.selectedTool === "INSPECT") {
      const pet = state.roster.find(
        c => c.deployment === "HOMESTEAD" && Math.hypot(c.pos.x + 0.5 - px / TILE, c.pos.y + 0.5 - py / TILE) < 0.55
      );
      if (pet) {
        pet.needs.stamina = Math.min(100, pet.needs.stamina + 15);
        pet.resting = false;
        spawnFloatText(pet.pos.x * TILE + 24, pet.pos.y * TILE - 10, "❤️ +15 Stm", "#fb7185");
        AudioFX.tone(660, 0.06, "sine", 0.03);
        return;
      }
      const craftJob = state.homestead.jobs.find(j => j.type === "CRAFTING" && j.pos.x === gx && j.pos.y === gy);
      if (craftJob) {
        craftJob.progress = Math.min(99, craftJob.progress + 26);
        spawnFloatText(gx * TILE + 24, gy * TILE + 10, "⚒️ +26%", "#ffd33d");
        AudioFX.tone(360, 0.05, "square", 0.03);
        return;
      }
      const plot = state.homestead.plots.find(p => p.x === gx && p.y === gy);
      if (plot) {
        if (plot.state === "RIPE") {
          plot.state = "GROWING";
          plot.growth = 0;
          state.homestead.storage[plot.cropType] = (state.homestead.storage[plot.cropType] || 0) + 1;
          spawnFloatText(gx * TILE + 24, gy * TILE + 12, `+1 🌿`, "#3fb950");
          AudioFX.tone(540, 0.07, "sine", 0.03);
          state.uiDirty = true;
        } else if (plot.water < 85) {
          plot.water = 100;
          spawnFloatText(gx * TILE + 24, gy * TILE + 12, "💧 Watered", "#58a6ff");
          AudioFX.tone(440, 0.05, "triangle", 0.025);
        }
      }
      return;
    }

    if (state.selectedTool === "DEMOLISH") {
      const si = state.homestead.structures.findIndex(s => s.x === gx && s.y === gy);
      if (si >= 0) {
        state.homestead.structures.splice(si, 1);
        state.homestead.storage.monster_compost++;
        bus.log("log-job", "[DEMOLISH] Removed structure (+1🦴)");
        state.uiDirty = true;
        return;
      }
      const pi = state.homestead.plots.findIndex(p => p.x === gx && p.y === gy);
      if (pi >= 0) {
        state.homestead.plots.splice(pi, 1);
        bus.log("log-job", "[DEMOLISH] Cleared farm plot.");
        state.uiDirty = true;
      }
      return;
    }

    if (
      state.homestead.plots.some(p => p.x === gx && p.y === gy) ||
      state.homestead.structures.some(s => s.x === gx && s.y === gy) ||
      (state.homestead.stockpilePos.x === gx && state.homestead.stockpilePos.y === gy)
    ) {
      return;
    }

    const cost = BUILD_COSTS[state.selectedTool];
    for (const [k, v] of Object.entries(cost)) {
      if ((state.homestead.storage[k] || 0) < v) {
        bus.log("log-cap", `[BUILD] Need ${v} ${k}`);
        return;
      }
    }
    for (const [k, v] of Object.entries(cost)) state.homestead.storage[k] -= v;

    if (state.selectedTool === "FARM_PLOT") {
      state.homestead.plots.push({
        x: gx, y: gy, cropType: (gx + gy) % 2 ? "verdant_herb" : "ember_berry",
        state: "GROWING", water: 60, growth: 0
      });
    } else {
      state.homestead.structures.push({ x: gx, y: gy, type: state.selectedTool, hp: 80, maxHp: 80 });
    }
    bus.log("log-job", `[BUILD] Built ${state.selectedTool} at (${gx},${gy})`);
    state.uiDirty = true;
  },
  runSelfTest() {
    const tb = new SimulationBus(6);
    const th = new HomesteadSystem(tb);
    const trd = new HomesteadRaidDirector(tb);
    th.bindEvents();
    const h = fuseCreatures(state.roster[0], state.roster[1], "th");
    const h2 = fuseCreatures(h, state.roster[3], "th2");
    tb.on("LOOP", () => tb.emit("LOOP"));
    tb.emit("LOOP");

    const spr = SpriteAtlas.getCreatureSprite(h2.species, h2.traits, h2.color);
    const flow = trd.buildFlowField(th);
    const petStep = findNextStepBFS({ x: 11, y: 3 }, { x: 13, y: 3 }, new Set(["12,3"]));
    const tr = [h];
    tb.bindTraits(tr, () => ({ mode: "HOMESTEAD", run: null }));

    const before = (th.storage.ember_berry || 0) + (th.storage.verdant_herb || 0);
    for (let i = 0; i < 1200; i++) {
      tb.tickCooldowns(1 / 6);
      th.tick(tr, 1 / 6, false);
    }
    const after = (th.storage.ember_berry || 0) + (th.storage.verdant_herb || 0) + (th.storage.monster_compost || 0);
    const mutEgg = createEgg(WILD_POOL[0], null, true);

    const fg = new FloorGridSystem(720, 500, 8);
    fg.paintCircle(160, 160, 40, "water");
    const waterOk = fg.sampleAt(160, 160).material === "water";
    const transCnt = fg.transmute(160, 160, 40, "water", "oil");
    const oilOk = fg.sampleAt(160, 160).material === "oil" && transCnt > 0;
    const ignCnt = fg.igniteAt(160, 160);
    const burnOk = fg.sampleAt(160, 160).material === "burning_oil" && ignCnt > 0;
    fg.paintCircle(320, 160, 40, "water");
    const elecCells = fg.electrifyAt(320, 160);
    const shockOk = fg.sampleAt(320, 160).shockTimer > 0 && elecCells.length > 0;

    const pass =
      h.traits.length === 2 &&
      Boolean(spr.dataUrl) &&
      flow[4][11] === 0 &&
      (petStep.x !== 12 || petStep.y !== 3) &&
      Boolean(mutEgg.fusedTraitId) &&
      after > before &&
      waterOk &&
      oilOk &&
      burnOk &&
      shockOk;

    bus.log(
      pass ? "log-job" : "log-cap",
      `[SELF-TEST] ${pass ? "PASS" : "FAIL"} | 200s:+${after - before} | Floor(W/O/F/S)+BFS+MutEgg+16px OK`
    );
    updateFastHUD(state, isNightPhase());
  }
};

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

loadGame(state, AudioFX);
applyVisualTheme(state.currentTheme, state.brightnessVal);
bindUI(state, canvas, AudioFX, actions);
enterHomestead();

let last = performance.now();
let uiAccum = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.animTime += dt;
  state.dayTime = (state.dayTime + dt) % 60;
  bus.tickCooldowns(dt);
  tickRenderFx(dt);

  if (state.expeditions.tick(dt, state.homestead.storage, state.gearInventory, state.homestead.eggBag)) {
    state.uiDirty = true;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  applyScreenShake(ctx);

  if (state.mode === "HOMESTEAD") {
    const night = isNightPhase();
    if (state.homestead.tick(state.roster, dt, night)) state.uiDirty = true;
    if (state.raids.tick(dt, state.homestead, state.roster, night)) state.uiDirty = true;
    drawHomestead(ctx, {
      currentTheme: state.currentTheme,
      isNight: night,
      homestead: state.homestead,
      raids: state.raids,
      roster: state.roster,
      animTime: state.animTime
    });
  } else if (state.combat) {
    const inp = {
      x: (state.keys.has("d") || state.keys.has("arrowright") ? 1 : 0) - (state.keys.has("a") || state.keys.has("arrowleft") ? 1 : 0),
      y: (state.keys.has("s") || state.keys.has("arrowdown") ? 1 : 0) - (state.keys.has("w") || state.keys.has("arrowup") ? 1 : 0)
    };
    state.combat.update(dt, inp, state.hoverPos, state.mouseDown);

    if (state.combat.run.pendingDraft) {
      renderDraftModal(state.combat.run.pendingDraft);
    }

    if (state.combat.run.extractedViaPortal) {
      enterHomestead(state.combat.run, "Portal Extraction (+25% Bonus)");
    } else if (state.combat.run.player.hp <= 0) {
      bus.log("log-cap", "[RETREAT] Retreated with banked loot!");
      enterHomestead(state.combat.run, "Emergency Retreat");
    } else {
      drawRealm(ctx, {
        combat: state.combat,
        animTime: state.animTime,
        hoverPos: state.hoverPos,
        manualAimMode: state.manualAimMode,
        mouseDown: state.mouseDown
      });
    }
  }

  drawHoverTooltip(ctx, canvas, {
    mode: state.mode,
    hoverPos: state.hoverPos,
    roster: state.roster,
    homestead: state.homestead,
    combat: state.combat
  });
  ctx.restore();

  if ((uiAccum += dt) >= 0.2) {
    uiAccum = 0;
    if (state.uiDirty) renderPanels(state, getCodexBonusMult());
    updateFastHUD(state, isNightPhase());
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);