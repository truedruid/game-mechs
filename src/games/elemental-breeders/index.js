import {
  BUILD_COSTS,
  CRAFT_ORDERS,
  RECIPES,
  SPELL_GEMS,
  TILE,
  TRAITS,
  WEAPON_DEFS,
  WILD_POOL,
  createCreature,
  createEgg,
  fuseCreatures,
  generateEmbarkNode,
  generateGearItem,
  getCreatureAllTraits,
  hashSeed
} from "../../shared/data.js";
import { SimulationBus } from "../../shared/core.js";
import { audio } from "../../shared/audio.js";
import { FXEngine } from "../../shared/fx.js";
import { mulberry32 } from "../../shared/rng.js";
import { SurvivorsCombatEngine } from "../../shared/combat.js";
import { HomesteadRaidDirector, HomesteadSystem } from "../../shared/homestead.js";
import {
  SpriteAtlas,
  applyScreenShake,
  drawHomestead,
  drawHoverTooltip,
  drawRealm,
  spawnFloatText,
  tickRenderFx,
  triggerShake
} from "../../shared/render.js";
import {
  banishSlot,
  buySlot,
  executeShopRoll,
  offerWaveRelics,
  openPendingCache,
  selectRelic,
  sellWeapon
} from "../../shared/shop.js";

const STYLES = `
  .eb-root {
    display: grid;
    grid-template-columns: minmax(0, 720px) minmax(280px, 1fr);
    gap: 14px;
    align-items: start;
    color: #e6edf3;
    font-family: Inter, system-ui, -apple-system, sans-serif;
    user-select: none;
  }
  @media (max-width: 1080px) {
    .eb-root { grid-template-columns: 1fr; }
  }
  .eb-stage-col {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .eb-topbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    background: #111622;
    border: 1px solid #263147;
    border-radius: 10px;
    padding: 8px 12px;
    font-size: 12px;
  }
  .eb-stat-group {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    font-weight: 600;
  }
  .eb-stat {
    background: #0b0f18;
    border: 1px solid #222c40;
    border-radius: 6px;
    padding: 4px 8px;
    font-variant-numeric: tabular-nums;
  }
  .eb-canvas-wrap {
    position: relative;
    width: 100%;
    max-width: 720px;
    aspect-ratio: 720 / 500;
    background: #0a0d14;
    border: 1px solid #2a364f;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 12px 30px rgba(0,0,0,0.45);
  }
  .eb-canvas {
    width: 100%;
    height: 100%;
    display: block;
    image-rendering: pixelated;
    cursor: crosshair;
  }
  .eb-controls-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    justify-content: space-between;
    background: #111622;
    border: 1px solid #263147;
    border-radius: 10px;
    padding: 8px 10px;
    font-size: 12px;
  }
  .eb-btn {
    background: #1a2336;
    color: #e6edf3;
    border: 1px solid #334361;
    border-radius: 6px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background 120ms, border-color 120ms, transform 80ms;
  }
  .eb-btn:hover:not(:disabled) {
    background: #24314b;
    border-color: #4f6794;
  }
  .eb-btn:active:not(:disabled) {
    transform: translateY(1px);
  }
  .eb-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .eb-btn.active {
    background: #2b3f66;
    border-color: #60a5fa;
    color: #fff;
  }
  .eb-btn.primary {
    background: #2563eb;
    border-color: #3b82f6;
    color: #fff;
  }
  .eb-btn.primary:hover:not(:disabled) {
    background: #1d4ed8;
  }
  .eb-btn.gold {
    background: #854d0e;
    border-color: #eab308;
    color: #fef08a;
  }
  .eb-btn.danger {
    background: #7f1d1d;
    border-color: #ef4444;
    color: #fecaca;
  }
  .eb-side-col {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .eb-panel {
    background: #111622;
    border: 1px solid #263147;
    border-radius: 10px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .eb-panel h3 {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.03em;
    color: #93c5fd;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .eb-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 240px;
    overflow-y: auto;
  }
  .eb-card {
    background: #0b0f18;
    border: 1px solid #222c40;
    border-radius: 8px;
    padding: 7px 9px;
    font-size: 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .eb-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .eb-log {
    background: #090d14;
    border: 1px solid #1e293b;
    border-radius: 8px;
    padding: 8px;
    height: 150px;
    overflow-y: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .log-cook { color: #fde047; }
  .log-trait { color: #a78bfa; }
  .log-job { color: #4ade80; }
  .log-cap { color: #f87171; }
  .eb-overlay {
    position: absolute;
    inset: 0;
    background: rgba(8, 11, 18, 0.92);
    backdrop-filter: blur(4px);
    z-index: 20;
    display: none;
    flex-direction: column;
    padding: 14px;
    gap: 10px;
    overflow-y: auto;
  }
  .eb-overlay.open {
    display: flex;
  }
  .eb-shop-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  @media (max-width: 720px) {
    .eb-shop-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  .eb-slot-card {
    background: #131a29;
    border: 1px solid #2e3d5c;
    border-radius: 8px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
    font-size: 11px;
  }
  .eb-loadout-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .eb-draft-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-top: 8px;
  }
  .eb-draft-card {
    background: #141c2e;
    border: 1px solid #3b4f7a;
    border-radius: 10px;
    padding: 12px;
    cursor: pointer;
    text-align: left;
    color: #e6edf3;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .eb-draft-card:hover {
    border-color: #fde047;
    background: #1b263e;
  }
`;

function buildFinitePool() {
  const pool = [];
  const ids = Object.keys(WEAPON_DEFS);
  for (const id of ids) {
    for (let i = 0; i < 6; i++) pool.push(id);
  }
  return pool;
}

export function mount(containerEl, { seed = "1337" } = {}) {
  const numericSeed = hashSeed(String(seed));
  const simRng = mulberry32(numericSeed);
  const shopRng = mulberry32(numericSeed ^ 0x9e3779b9);
  const campRng = mulberry32(numericSeed ^ 0x85ebca6b);

  const bus = new SimulationBus(6);
  const fx = new FXEngine(containerEl);

  const styleEl = document.createElement("style");
  styleEl.textContent = STYLES;

  const root = document.createElement("div");
  root.className = "eb-root";
  root.innerHTML = `
    <div class="eb-stage-col">
      <div class="eb-topbar">
        <div class="eb-stat-group">
          <span class="eb-stat" id="eb-mode-badge">REALM</span>
          <span class="eb-stat" id="eb-hp">HP 100/100</span>
          <span class="eb-stat" id="eb-wave">Wave 1</span>
          <span class="eb-stat" id="eb-gold">🪙 6g</span>
          <span class="eb-stat" id="eb-eggs">🥚 0</span>
          <span class="eb-stat" id="eb-kills">💀 0</span>
        </div>
        <div class="eb-stat-group">
          <button class="eb-btn" id="eb-btn-mute">🔊 Sound</button>
          <button class="eb-btn" id="eb-btn-camp">🏕️ Camp</button>
          <button class="eb-btn gold" id="eb-btn-shop-now">🛒 Wave Shop</button>
        </div>
      </div>

      <div class="eb-canvas-wrap">
        <canvas class="eb-canvas" id="eb-canvas" width="720" height="500"></canvas>
        <div class="eb-overlay" id="eb-draft-overlay"></div>
        <div class="eb-overlay" id="eb-shop-overlay"></div>
        <div class="eb-overlay" id="eb-summary-overlay"></div>
      </div>

      <div class="eb-controls-bar" id="eb-realm-controls">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button class="eb-btn active" data-elem="water">1: 💧 Water</button>
          <button class="eb-btn" data-elem="oil">2: 🛢️ Oil</button>
          <button class="eb-btn" data-elem="fire">3: 🔥 Fire</button>
          <button class="eb-btn" data-elem="shock">4: ⚡ Shock</button>
        </div>
        <div style="color:#94a3b8;font-size:11px;">
          WASD Move · Mouse Aim · LMB Fire · RMB Cast · Space Dash · Q Burst · E Snare (&lt;65%)
        </div>
      </div>

      <div class="eb-controls-bar" id="eb-camp-controls" style="display:none;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="eb-btn active" data-tool="INSPECT">🔍 Inspect/Pet</button>
          <button class="eb-btn" data-tool="TREAT">🍎 Feed Treat</button>
          <button class="eb-btn" data-tool="FARM_PLOT">🌱 Plot (1🦴)</button>
          <button class="eb-btn" data-tool="WELL">⛲ Well (1🌿1🦴)</button>
          <button class="eb-btn" data-tool="INCUBATOR">🥚 Incubator (1✨)</button>
          <button class="eb-btn danger" data-tool="DEMOLISH">💣 Clear</button>
        </div>
        <button class="eb-btn primary" id="eb-btn-dive">⚔️ Embark Realm</button>
      </div>
    </div>

    <div class="eb-side-col">
      <div class="eb-panel" id="eb-side-squad"></div>
      <div class="eb-panel" id="eb-side-camp"></div>
      <div class="eb-panel">
        <h3><span>Telemetry &amp; Reactions</span><span id="eb-seed-tag" style="color:#64748b;font-weight:500;">Seed: ${String(seed)}</span></h3>
        <div class="eb-log" id="eb-log"></div>
      </div>
    </div>
  `;

  containerEl.innerHTML = "";
  containerEl.appendChild(styleEl);
  containerEl.appendChild(root);

  const canvas = root.querySelector("#eb-canvas");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const draftOverlay = root.querySelector("#eb-draft-overlay");
  const shopOverlay = root.querySelector("#eb-shop-overlay");
  const summaryOverlay = root.querySelector("#eb-summary-overlay");

  const state = {
    mode: "REALM",
    seed: String(seed),
    tier: 1,
    unlockedTier: 1,
    preparedModifiers: [],
    gearInventory: [generateGearItem("RELIC", false, campRng)],
    codex: { species: ["Newt", "Boar", "Mite", "Spark"], combos: [] },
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
    homestead: null,
    raids: null,
    combat: null,
    shopGame: null,
    shopOpen: false,
    selectedTool: "INSPECT",
    breedA: "c1",
    breedB: "c2",
    hoverPos: null,
    mouseDown: false,
    keys: new Set(),
    animTime: 0,
    dayTime: 12,
    destroyed: false
  };

  state.homestead = new HomesteadSystem(bus, {
    rng: campRng,
    onFloatText: (x, y, text, color) => spawnFloatText(x, y, text, color),
    onSpeciesDiscovered: (sp) => {
      if (sp && !state.codex.species.includes(sp)) {
        state.codex.species.push(sp);
        bus.log("log-cook", `[CODEX] Discovered species: ${sp}!`);
      }
    }
  });
  state.raids = new HomesteadRaidDirector(bus, {
    onFloatText: (x, y, text, color) => spawnFloatText(x, y, text, color)
  });

  function createShopSession(initialGold = 8) {
    return {
      rng: shopRng,
      rollState: "IDLE",
      gold: initialGold,
      wave: 1,
      pool: buildFinitePool(),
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
          { uid: 0, id: "water_geyser", tier: 1, cdTimer: 0 }
        ]
      }
    };
  }

  let shopBanner = "";
  let cacheStatus = "";

  const shopCallbacks = {
    onBanner: (msg) => {
      shopBanner = msg;
      bus.log("log-cook", `[SHOP] ${msg}`);
      if (msg.startsWith("MERGE!")) {
        const rect = canvas.getBoundingClientRect();
        fx.spawnBeam(rect.width / 2, rect.height * 0.48, "#fde047", 5);
        fx.spawnFloatText(rect.width / 2, rect.height * 0.35, msg, "#fde047");
      }
      renderShopOverlay();
    },
    onCacheText: (msg) => {
      cacheStatus = msg;
      renderShopOverlay();
    },
    onRenderShop: () => renderShopOverlay(),
    onHudUpdate: () => updateTopHud()
  };

  function getCanvasCoords(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * canvas.width,
      y: ((ev.clientY - r.top) / r.height) * canvas.height
    };
  }

  function renderElemButtons(tool) {
    root.querySelectorAll("[data-elem]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.elem === tool);
    });
  }

  function enterRealm() {
    state.mode = "REALM";
    state.shopOpen = false;
    shopOverlay.classList.remove("open");
    draftOverlay.classList.remove("open");
    summaryOverlay.classList.remove("open");
    root.querySelector("#eb-realm-controls").style.display = "flex";
    root.querySelector("#eb-camp-controls").style.display = "none";

    let mountUnit = state.roster.find(c => c.deployment === "MOUNT");
    let allies = state.roster.filter(c => c.deployment === "ALLY");
    if (!mountUnit && allies.length === 0) {
      state.roster[0].deployment = "MOUNT";
      mountUnit = state.roster[0];
    }

    const node = generateEmbarkNode(`${state.seed}_t${state.tier}`, state.tier);
    state.shopGame = createShopSession(8);

    bus.clearAll();
    const combat = new SurvivorsCombatEngine(bus, mountUnit, allies, state.preparedModifiers, node, {
      rng: simRng,
      initialGold: state.shopGame.gold,
      waveDuration: 24,
      codexMult: +(1 + Math.max(0, state.codex.species.length - 4) * 0.03).toFixed(2),
      getUnlockedTier: () => state.unlockedTier,
      onUnlockTier: (nextTier) => { state.unlockedTier = nextTier; },
      onShake: (dur, mag) => {
        triggerShake(dur, mag);
        fx.addShake(mag * 1.4);
      },
      onTone: (freq, dur, type, vol, endFreq) => audio.tone(freq, dur, type, vol, endFreq),
      onElemToolChange: renderElemButtons,
      isManualAim: () => false
    });
    combat.syncShopLoadout(state.shopGame.player.weapons, state.shopGame.relics);
    combat.setElemTool("water");
    combat.bindEvents();

    bus.bindTraits([mountUnit, ...allies].filter(Boolean), () => ({
      mode: "REALM",
      run: combat.run,
      engine: combat,
      rng: combat.rng
    }));
    audio.bind(bus, (dur, mag) => {
      triggerShake(dur, mag);
      fx.addShake(mag * 1.2);
    });

    bus.on("ELEM_REACTION", (data) => {
      if (data.type === "ignite_pool" || data.type === "overload") {
        const rect = canvas.getBoundingClientRect();
        const sx = (data.x / canvas.width) * rect.width;
        const sy = (data.y / canvas.height) * rect.height;
        fx.spawnRing(sx, sy, data.type === "overload" ? 75 : 46, data.type === "overload" ? "#e879f9" : "#f97316");
      }
    });

    state.preparedModifiers = [];
    state.combat = combat;
    bus.log("log-trait", `[DIVE] ${node.name} (Seed: ${state.seed}) | 1-4/RMB=Elem · Space=Dash · Q=Burst · E=Snare`);
    renderSidePanels();
    updateTopHud();
  }

  function enterCamp(fromRun = null, reason = "") {
    state.mode = "HOMESTEAD";
    state.shopOpen = false;
    shopOverlay.classList.remove("open");
    draftOverlay.classList.remove("open");
    root.querySelector("#eb-realm-controls").style.display = "none";
    root.querySelector("#eb-camp-controls").style.display = "flex";

    if (fromRun) {
      const mult = fromRun.extractedViaPortal ? 1.25 : 1.0;
      for (const [k, v] of Object.entries(fromRun.bankedLoot)) {
        if (v > 0) state.homestead.storage[k] = (state.homestead.storage[k] || 0) + Math.ceil(v * mult);
      }
      if (fromRun.extractedViaPortal) {
        state.homestead.storage.essence = (state.homestead.storage.essence || 0) + 2;
        audio.playBeaconChime();
      }
      state.gearInventory.push(...fromRun.bankedGear);
      state.homestead.eggBag.push(...fromRun.bankedEggs);
      bus.log(
        "log-job",
        `[CAMP] ${reason || "Returned"} | +${fromRun.bankedEggs.length} Egg(s), +${fromRun.bankedGear.length} Relic(s)${fromRun.extractedViaPortal ? ", +25% Portal Bonus" : ""}`
      );
      showSummaryOverlay(fromRun, reason || "Returned to Camp");
    }

    state.combat = null;
    for (const c of state.roster) {
      if (c.deployment === "MOUNT" || c.deployment === "ALLY") c.currentJob = null;
    }

    bus.clearAll();
    state.homestead.bindEvents();
    bus.bindTraits(
      state.roster.filter(c => c.deployment === "HOMESTEAD"),
      () => ({ mode: "HOMESTEAD", run: null, rng: campRng })
    );
    audio.bind(bus, triggerShake);
    renderSidePanels();
    updateTopHud();
  }

  function openWaveShop() {
    if (!state.combat || state.shopOpen) return;
    state.shopOpen = true;
    state.combat.run.waveCleared = true;
    state.shopGame.gold = state.combat.run.gold;
    state.shopGame.wave = state.combat.run.wave;
    if (state.combat.run.wave % 2 === 1) state.shopGame.pendingCaches += 1;
    shopBanner = `Wave ${state.combat.run.wave} Cleared!`;
    cacheStatus = "";
    offerWaveRelics(state.shopGame);
    executeShopRoll(state.shopGame, true, shopCallbacks);
    shopOverlay.classList.add("open");
    audio.playBeaconChime();
    renderShopOverlay();
  }

  function closeWaveShopAndContinue() {
    if (!state.combat) return;
    state.combat.run.gold = state.shopGame.gold;
    state.combat.syncShopLoadout(state.shopGame.player.weapons, state.shopGame.relics);
    state.combat.startNextWave();
    state.shopOpen = false;
    shopOverlay.classList.remove("open");
    renderSidePanels();
    updateTopHud();
  }

  function renderDraftOverlay() {
    const picks = state.combat?.run.pendingDraft;
    if (!picks) {
      draftOverlay.classList.remove("open");
      return;
    }
    draftOverlay.classList.add("open");
    draftOverlay.innerHTML = `
      <div style="font-size:16px;font-weight:800;color:#fde047;">LEVEL ${state.combat.run.level} — CHOOSE UPGRADE</div>
      <div style="font-size:12px;color:#94a3b8;">Select one trait evolution or synergy catalyst:</div>
      <div class="eb-draft-grid">
        ${picks.map((u, idx) => `
          <button class="eb-draft-card" data-draft-idx="${idx}">
            <div style="font-weight:800;color:${u.isUnion ? "#fde047" : "#93c5fd"};">${u.name}</div>
            <div style="font-size:11px;color:#cbd5e1;line-height:1.4;">${u.desc}</div>
          </button>
        `).join("")}
      </div>
    `;
    draftOverlay.querySelectorAll("[data-draft-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.draftIdx);
        const u = state.combat?.run.pendingDraft?.[idx];
        if (!u) return;
        u.apply(state.combat.run);
        state.combat.run.pendingDraft = null;
        draftOverlay.classList.remove("open");
        audio.playCoin(2);
        bus.log("log-cook", `[DRAFT] ${u.name}`);
      });
    });
  }

  function renderShopOverlay() {
    if (!state.shopOpen || !state.shopGame) return;
    const g = state.shopGame;
    const rerollCost = Math.max(0, (g.freeRerolls > 0 ? 0 : 3) - (g.relics.some(r => r.id === "merchant_seal") ? 1 : 0));

    shopOverlay.innerHTML = `
      <div class="eb-row">
        <div>
          <span style="font-size:15px;font-weight:800;color:#fde047;">WAVE ${g.wave} INTERMISSION SHOP</span>
          <span style="margin-left:10px;font-size:12px;color:#93c5fd;">🪙 ${g.gold}g · Pool: ${g.pool.length} · Banishes: ${g.banishes}</span>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="eb-btn" id="eb-shop-camp">🏕️ Extract to Camp</button>
          <button class="eb-btn primary" id="eb-shop-next">⚔️ Deploy Wave ${g.wave + 1}</button>
        </div>
      </div>
      ${shopBanner ? `<div style="font-size:12px;color:#fde047;background:#1e1b10;border:1px solid #854d0e;padding:5px 8px;border-radius:6px;">${shopBanner}</div>` : ""}

      ${g.offeredRelics.length > 0 ? `
        <div>
          <div style="font-size:11px;font-weight:700;color:#c084fc;margin-bottom:5px;">CHOOSE 1 WAVE RELIC</div>
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
            ${g.offeredRelics.map((r, idx) => `
              <button class="eb-draft-card" data-relic-idx="${idx}" style="padding:8px;">
                <div style="font-weight:700;color:${r.color};">${r.icon} ${r.name}</div>
                <div style="font-size:11px;color:#cbd5e1;">${r.desc}</div>
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <div class="eb-row">
        <div style="display:flex;gap:6px;align-items:center;">
          <button class="eb-btn gold" id="eb-shop-reroll" ${g.rollState !== "IDLE" ? "disabled" : ""}>
            🎲 Reroll (${g.freeRerolls > 0 ? `FREE x${g.freeRerolls}` : `${rerollCost}g`})
          </button>
          <button class="eb-btn" id="eb-shop-cache" ${g.pendingCaches <= 0 || g.rollState !== "IDLE" ? "disabled" : ""}>
            📡 Open Cache (${g.pendingCaches})
          </button>
          ${cacheStatus ? `<span style="font-size:11px;color:#38bdf8;">${cacheStatus}</span>` : ""}
        </div>
        <span style="font-size:11px;color:#94a3b8;">3-of-a-kind auto-merges into 2★ / 3★!</span>
      </div>

      <div class="eb-shop-grid">
        ${g.shopSlots.map((id, idx) => {
          if (!id) {
            return `<div class="eb-slot-card" style="opacity:0.4;justify-content:center;align-items:center;">EMPTY</div>`;
          }
          const def = WEAPON_DEFS[id];
          const ownedT1 = g.player.weapons.filter(w => w.id === id && w.tier === 1).length;
          return `
            <div class="eb-slot-card">
              <div>
                <div class="eb-row">
                  <strong style="color:${def.color};">${def.icon} ${def.name}</strong>
                  <span style="color:#fde047;font-weight:700;">${def.cost}g</span>
                </div>
                <div style="color:#94a3b8;margin-top:4px;line-height:1.35;">${def.desc}</div>
                ${ownedT1 > 0 ? `<div style="color:#4ade80;margin-top:4px;font-weight:700;">Owned 1★: ${ownedT1}/3 ${ownedT1 === 2 ? "(MERGE READY!)" : ""}</div>` : ""}
              </div>
              <div class="eb-row" style="margin-top:4px;">
                <button class="eb-btn primary" data-buy-idx="${idx}" ${g.gold < def.cost ? "disabled" : ""}>Buy</button>
                <button class="eb-btn danger" data-banish-idx="${idx}" ${g.banishes <= 0 ? "disabled" : ""}>Banish</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <div>
        <div style="font-size:11px;font-weight:700;color:#93c5fd;margin-bottom:5px;">EQUIPPED ELEMENTAL MODULES (${g.player.weapons.length}/6)</div>
        <div class="eb-loadout-grid">
          ${g.player.weapons.map(w => {
            const def = WEAPON_DEFS[w.id];
            const refund = Math.max(1, Math.floor((def.cost * Math.pow(2.5, w.tier - 1)) * 0.6));
            return `
              <div class="eb-slot-card">
                <div class="eb-row">
                  <strong style="color:${def.color};">${def.icon} ${def.name}</strong>
                  <span style="color:#fde047;font-weight:800;">${"★".repeat(w.tier)}</span>
                </div>
                <div class="eb-row">
                  <span style="color:#94a3b8;">${def.element}</span>
                  <button class="eb-btn" data-sell-uid="${w.uid}" ${g.player.weapons.length <= 1 ? "disabled" : ""}>Sell +${refund}g</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;

    shopOverlay.querySelector("#eb-shop-next").addEventListener("click", closeWaveShopAndContinue);
    shopOverlay.querySelector("#eb-shop-camp").addEventListener("click", () => enterCamp(state.combat?.run, "Extracted from Intermission"));
    shopOverlay.querySelector("#eb-shop-reroll").addEventListener("click", () => executeShopRoll(g, false, shopCallbacks));
    shopOverlay.querySelector("#eb-shop-cache").addEventListener("click", () => openPendingCache(g, shopCallbacks));

    shopOverlay.querySelectorAll("[data-buy-idx]").forEach(btn => {
      btn.addEventListener("click", () => buySlot(g, Number(btn.dataset.buyIdx), shopCallbacks));
    });
    shopOverlay.querySelectorAll("[data-banish-idx]").forEach(btn => {
      btn.addEventListener("click", () => banishSlot(g, Number(btn.dataset.banishIdx), shopCallbacks));
    });
    shopOverlay.querySelectorAll("[data-sell-uid]").forEach(btn => {
      btn.addEventListener("click", () => sellWeapon(g, Number(btn.dataset.sellUid), shopCallbacks));
    });
    shopOverlay.querySelectorAll("[data-relic-idx]").forEach(btn => {
      btn.addEventListener("click", () => {
        const relic = g.offeredRelics[Number(btn.dataset.relicIdx)];
        if (relic) selectRelic(g, relic, shopCallbacks);
      });
    });
  }

  function showSummaryOverlay(run, reason) {
    summaryOverlay.classList.add("open");
    summaryOverlay.innerHTML = `
      <div style="font-size:17px;font-weight:800;color:#fde047;">EXPEDITION REPORT — ${reason}</div>
      <div style="font-size:13px;color:#cbd5e1;line-height:1.6;">
        • Waves Cleared: <strong>${run.wave}</strong> · Kills: <strong>${run.kills}</strong><br/>
        • Crops Banked: <strong>${run.bankedLoot.ember_berry || 0}</strong> 🫐, <strong>${run.bankedLoot.verdant_herb || 0}</strong> 🌿, <strong>${run.bankedLoot.monster_compost || 0}</strong> 🦴<br/>
        • Relics Banked: <strong>${run.bankedGear.length}</strong> · Eggs Snared: <strong>${run.bankedEggs.length}</strong> 🥚
      </div>
      <div>
        <button class="eb-btn primary" id="eb-summary-ok">Open Camp Breeding Panel</button>
      </div>
    `;
    summaryOverlay.querySelector("#eb-summary-ok").addEventListener("click", () => {
      summaryOverlay.classList.remove("open");
    });
  }

  function hatchEggImmediate(eggIndex) {
    const egg = state.homestead.eggBag.splice(eggIndex, 1)[0];
    if (!egg) return;
    const baby = createCreature({
      id: `c_${Date.now()}_${Math.floor(campRng() * 1e6).toString(36)}`,
      name: egg.name,
      species: egg.species,
      color: egg.color,
      stats: { atk: 11 + Math.floor(campRng() * 4), spd: 9 + Math.floor(campRng() * 4) },
      workSkills: egg.workSkills,
      innateTraitId: egg.innateTraitId,
      fusedTraitId: egg.fusedTraitId,
      deployment: "HOMESTEAD"
    });
    baby.pos = { x: 8, y: 3 };
    state.roster.push(baby);
    if (!state.codex.species.includes(baby.species)) state.codex.species.push(baby.species);
    audio.playLootBeam(baby.traits.length >= 2 ? 5 : 3);
    bus.log("log-cook", `[HATCHERY] Hatched ${baby.name} (${baby.traits.map(t => TRAITS[t]?.name || t).join(" + ")})!`);
    renderSidePanels();
    updateTopHud();
  }

  function renderSidePanels() {
    const squadPanel = root.querySelector("#eb-side-squad");
    const campPanel = root.querySelector("#eb-side-camp");

    const mountUnit = state.roster.find(c => c.deployment === "MOUNT");
    const allies = state.roster.filter(c => c.deployment === "ALLY");

    squadPanel.innerHTML = `
      <h3>
        <span>Squad &amp; Roster (${state.roster.length})</span>
        <span style="color:#94a3b8;font-weight:500;">Mount: ${mountUnit?.name || "None"} · Allies: ${allies.length}</span>
      </h3>
      <div class="eb-list">
        ${state.roster.map(c => {
          const traits = getCreatureAllTraits(c).map(t => TRAITS[t]?.name || t).join(", ");
          const roleColor = c.deployment === "MOUNT" ? "#fde047" : c.deployment === "ALLY" ? "#38bdf8" : "#4ade80";
          return `
            <div class="eb-card">
              <div class="eb-row">
                <strong style="color:${c.color};">${c.name} <span style="color:#94a3b8;font-weight:500;">(${c.species})</span></strong>
                <button class="eb-btn" data-role-id="${c.id}" style="border-color:${roleColor};color:${roleColor};">${c.deployment}</button>
              </div>
              <div style="font-size:11px;color:#94a3b8;">ATK ${c.stats.atk} · SPD ${c.stats.spd} · ${traits}</div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    squadPanel.querySelectorAll("[data-role-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        const c = state.roster.find(x => x.id === btn.dataset.roleId);
        if (!c) return;
        const order = ["HOMESTEAD", "ALLY", "MOUNT"];
        c.deployment = order[(order.indexOf(c.deployment) + 1) % order.length];
        if (c.deployment === "MOUNT") {
          state.roster.forEach(x => { if (x !== c && x.deployment === "MOUNT") x.deployment = "ALLY"; });
        }
        audio.playCoin(1);
        renderSidePanels();
      });
    });

    const st = state.homestead.storage;
    if (state.mode === "REALM" && state.shopGame) {
      campPanel.innerHTML = `
        <h3><span>Synced Shop Modules &amp; Relics</span><span>Wave ${state.combat?.run.wave || 1}</span></h3>
        <div class="eb-list">
          ${state.shopGame.player.weapons.map(w => {
            const def = WEAPON_DEFS[w.id];
            return `
              <div class="eb-card">
                <div class="eb-row">
                  <strong style="color:${def.color};">${def.icon} ${def.name}</strong>
                  <span style="color:#fde047;">${"★".repeat(w.tier)}</span>
                </div>
                <div style="font-size:11px;color:#94a3b8;">${def.desc}</div>
              </div>
            `;
          }).join("")}
          ${state.shopGame.relics.map(r => `
            <div class="eb-card">
              <strong style="color:${r.color};">${r.icon} ${r.name}</strong>
              <div style="font-size:11px;color:#94a3b8;">${r.desc}</div>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      campPanel.innerHTML = `
        <h3><span>Camp Hatchery &amp; Breeding</span><span>🫐${st.ember_berry || 0} 🌿${st.verdant_herb || 0} 🦴${st.monster_compost || 0} ✨${st.essence || 0}</span></h3>
        <div style="font-size:11px;color:#94a3b8;">Incubating: ${state.homestead.eggs.length} | Egg Bag: ${state.homestead.eggBag.length}</div>
        <div class="eb-list">
          ${state.homestead.eggBag.length === 0 ? `<div style="font-size:11px;color:#64748b;">Snare Wild Strays (&lt;65% HP, E) or Breed creatures below to obtain Mutated Eggs.</div>` : ""}
          ${state.homestead.eggBag.map((egg, idx) => `
            <div class="eb-card">
              <div class="eb-row">
                <strong style="color:${egg.color};">🥚 ${egg.name} (${egg.species})</strong>
                <button class="eb-btn primary" data-hatch-idx="${idx}">Hatch</button>
              </div>
              <div style="font-size:11px;color:#94a3b8;">
                Traits: ${[egg.innateTraitId, egg.fusedTraitId].filter(Boolean).map(t => TRAITS[t]?.name || t).join(" + ")}
              </div>
            </div>
          `).join("")}
        </div>
        <div class="eb-card" style="margin-top:4px;">
          <div style="font-weight:700;color:#cbd5e1;">Breed Pair (Cost: 1🫐 + 1🌿)</div>
          <div class="eb-row">
            <select id="eb-breed-a" class="eb-btn">${state.roster.map(c => `<option value="${c.id}" ${c.id === state.breedA ? "selected" : ""}>${c.name}</option>`).join("")}</select>
            <select id="eb-breed-b" class="eb-btn">${state.roster.map(c => `<option value="${c.id}" ${c.id === state.breedB ? "selected" : ""}>${c.name}</option>`).join("")}</select>
            <button class="eb-btn gold" id="eb-btn-breed">🥚 Breed</button>
            <button class="eb-btn" id="eb-btn-fuse">🧬 Fuse</button>
          </div>
        </div>
        <div class="eb-row">
          ${Object.values(RECIPES).map(r => `<button class="eb-btn" data-recipe="${r.id}">🍲 ${r.name}</button>`).join("")}
          ${Object.values(CRAFT_ORDERS).slice(0, 2).map(o => `<button class="eb-btn" data-craft="${o.id}">⚒️ ${o.label}</button>`).join("")}
        </div>
      `;

      campPanel.querySelectorAll("[data-hatch-idx]").forEach(btn => {
        btn.addEventListener("click", () => hatchEggImmediate(Number(btn.dataset.hatchIdx)));
      });
      campPanel.querySelector("#eb-breed-a")?.addEventListener("change", e => { state.breedA = e.target.value; });
      campPanel.querySelector("#eb-breed-b")?.addEventListener("change", e => { state.breedB = e.target.value; });
      campPanel.querySelector("#eb-btn-breed")?.addEventListener("click", () => {
        const a = state.roster.find(c => c.id === state.breedA);
        const b = state.roster.find(c => c.id === state.breedB);
        if (!a || !b || a === b) {
          bus.log("log-cap", "[BREED] Pick two distinct creatures!");
          return;
        }
        if ((st.ember_berry || 0) < 1 || (st.verdant_herb || 0) < 1) {
          bus.log("log-cap", "[BREED] Need 1🫐 + 1🌿!");
          return;
        }
        st.ember_berry--;
        st.verdant_herb--;
        const tpl = WILD_POOL.find(w => w.species === a.species) || WILD_POOL[0];
        state.homestead.eggBag.push(createEgg({ ...tpl, trait: a.traits[0] }, b, true, campRng));
        audio.playCoin(3);
        bus.log("log-cook", `[BREED] ${a.name} × ${b.name} laid Mutated ${a.species} Egg!`);
        renderSidePanels();
      });
      campPanel.querySelector("#eb-btn-fuse")?.addEventListener("click", () => {
        if (state.roster.length < 3) {
          bus.log("log-cap", "[FUSE] Keep at least 3 creatures before fusing!");
          return;
        }
        const a = state.roster.find(c => c.id === state.breedA);
        const b = state.roster.find(c => c.id === state.breedB);
        if (!a || !b || a === b) return;
        const child = fuseCreatures(a, b, `f_${Date.now()}`);
        state.roster = state.roster.filter(c => c !== a && c !== b).concat(child);
        state.breedA = state.roster[0].id;
        state.breedB = state.roster[1]?.id || state.roster[0].id;
        audio.playMergeFanfare(4);
        bus.log("log-cook", `[FUSE] ${a.name} + ${b.name} → ${child.name}!`);
        renderSidePanels();
      });
      campPanel.querySelectorAll("[data-recipe]").forEach(btn => {
        btn.addEventListener("click", () => {
          const r = RECIPES[btn.dataset.recipe];
          if (!r) return;
          for (const [k, v] of Object.entries(r.cost)) {
            if ((st[k] || 0) < v) {
              bus.log("log-cap", `[COOK] Need ${v} ${k}`);
              return;
            }
          }
          for (const [k, v] of Object.entries(r.cost)) st[k] -= v;
          state.preparedModifiers.push(...r.modifiers);
          audio.playCoin(2);
          bus.log("log-cook", `[COOK] Prepared ${r.name} for next Realm dive!`);
          renderSidePanels();
        });
      });
      campPanel.querySelectorAll("[data-craft]").forEach(btn => {
        btn.addEventListener("click", () => {
          const ref = state.homestead.structures.find(s => s.type === "REFINERY");
          if (!ref) return;
          const o = CRAFT_ORDERS[btn.dataset.craft];
          for (const [k, v] of Object.entries(o.cost)) {
            if ((st[k] || 0) < v) {
              bus.log("log-cap", `[CRAFT] Need ${v} ${k}`);
              return;
            }
          }
          for (const [k, v] of Object.entries(o.cost)) st[k] -= v;
          state.homestead.postJob({ type: "CRAFTING", pos: { x: ref.x, y: ref.y }, order: o, priority: 3 });
          bus.log("log-job", `[CRAFT] Queued ${o.label}`);
          renderSidePanels();
        });
      });
    }
  }

  let lastLogCount = 0;
  function updateTopHud() {
    const modeBadge = root.querySelector("#eb-mode-badge");
    const hpEl = root.querySelector("#eb-hp");
    const waveEl = root.querySelector("#eb-wave");
    const goldEl = root.querySelector("#eb-gold");
    const eggsEl = root.querySelector("#eb-eggs");
    const killsEl = root.querySelector("#eb-kills");
    const shopBtn = root.querySelector("#eb-btn-shop-now");

    if (state.mode === "REALM" && state.combat) {
      const r = state.combat.run;
      modeBadge.textContent = `REALM · ${state.combat.node.name}`;
      hpEl.textContent = `HP ${Math.max(0, Math.ceil(r.player.hp))}/${r.player.maxHp}`;
      waveEl.textContent = `Wave ${r.wave} (${Math.max(0, Math.ceil(r.waveDuration - r.waveTimer))}s)`;
      goldEl.textContent = `🪙 ${r.gold}g`;
      eggsEl.textContent = `🥚 ${r.bankedEggs.length}`;
      killsEl.textContent = `💀 ${r.kills}`;
      shopBtn.style.display = "inline-block";
    } else {
      modeBadge.textContent = "CAMP HOMESTEAD";
      hpEl.textContent = `Roster ${state.roster.length}`;
      waveEl.textContent = `Tier ${state.unlockedTier}`;
      goldEl.textContent = `✨ ${state.homestead.storage.essence || 0}`;
      eggsEl.textContent = `🥚 ${state.homestead.eggBag.length + state.homestead.eggs.length}`;
      killsEl.textContent = `Raids ${state.raids.raiders.length}`;
      shopBtn.style.display = "none";
    }

    if (bus.telemetry.length !== lastLogCount) {
      lastLogCount = bus.telemetry.length;
      const logEl = root.querySelector("#eb-log");
      logEl.innerHTML = bus.telemetry
        .slice(-24)
        .map(item => `<div class="${item.cls}">${item.text}</div>`)
        .join("");
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  function handleCampCanvasClick(px, py) {
    const gx = Math.floor(px / TILE);
    const gy = Math.floor(py / TILE);
    if (gx < 0 || gx >= 15 || gy < 0 || gy >= 10) return;

    if (state.selectedTool === "INSPECT") {
      const pet = state.roster.find(
        c => c.deployment === "HOMESTEAD" && Math.hypot(c.pos.x + 0.5 - px / TILE, c.pos.y + 0.5 - py / TILE) < 0.65
      );
      if (pet) {
        pet.needs.stamina = Math.min(100, pet.needs.stamina + 18);
        pet.resting = false;
        spawnFloatText(pet.pos.x * TILE + 24, pet.pos.y * TILE - 10, "❤️ +18 Stm", "#fb7185");
        audio.tone(660, 0.06, "sine", 0.03);
        return;
      }
      const plot = state.homestead.plots.find(p => p.x === gx && p.y === gy);
      if (plot) {
        if (plot.state === "RIPE") {
          plot.state = "GROWING";
          plot.growth = 0;
          state.homestead.storage[plot.cropType] = (state.homestead.storage[plot.cropType] || 0) + 1;
          spawnFloatText(gx * TILE + 24, gy * TILE + 12, "+1 🌿", "#3fb950");
          audio.tone(540, 0.07, "sine", 0.03);
          renderSidePanels();
        } else if (plot.water < 85) {
          plot.water = 100;
          spawnFloatText(gx * TILE + 24, gy * TILE + 12, "💧 Watered", "#58a6ff");
          audio.tone(440, 0.05, "triangle", 0.025);
        }
      }
      return;
    }

    if (state.selectedTool === "TREAT") {
      const pet = state.roster.find(
        c => c.deployment === "HOMESTEAD" && Math.hypot(c.pos.x + 0.5 - px / TILE, c.pos.y + 0.5 - py / TILE) < 0.65
      );
      if (!pet) return;
      const crop = (state.homestead.storage.verdant_herb || 0) > 0
        ? "verdant_herb"
        : ((state.homestead.storage.ember_berry || 0) > 0 ? "ember_berry" : null);
      if (!crop) {
        bus.log("log-cap", "[TREAT] Need 1🫐 or 1🌿!");
        return;
      }
      state.homestead.storage[crop]--;
      pet.treatTimer = 45;
      pet.needs.stamina = 100;
      pet.resting = false;
      spawnFloatText(pet.pos.x * TILE + 24, pet.pos.y * TILE - 12, "🍎 OVERDRIVE!", "#ffd33d");
      renderSidePanels();
      return;
    }

    if (state.selectedTool === "DEMOLISH") {
      const si = state.homestead.structures.findIndex(s => s.x === gx && s.y === gy);
      if (si >= 0) {
        state.homestead.structures.splice(si, 1);
        state.homestead.storage.monster_compost++;
        renderSidePanels();
        return;
      }
      const pi = state.homestead.plots.findIndex(p => p.x === gx && p.y === gy);
      if (pi >= 0) {
        state.homestead.plots.splice(pi, 1);
        renderSidePanels();
      }
      return;
    }

    if (
      state.homestead.plots.some(p => p.x === gx && p.y === gy) ||
      state.homestead.structures.some(s => s.x === gx && s.y === gy) ||
      (state.homestead.stockpilePos.x === gx && state.homestead.stockpilePos.y === gy)
    ) return;

    const cost = BUILD_COSTS[state.selectedTool];
    if (!cost) return;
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
    renderSidePanels();
  }

  // UI Button bindings
  root.querySelectorAll("[data-elem]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.combat?.setElemTool(btn.dataset.elem);
      renderElemButtons(btn.dataset.elem);
    });
  });

  root.querySelectorAll("[data-tool]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.selectedTool = btn.dataset.tool;
      root.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("active", b === btn));
    });
  });

  const muteBtn = root.querySelector("#eb-btn-mute");
  muteBtn.addEventListener("click", () => {
    const enabled = audio.toggle();
    muteBtn.textContent = enabled ? "🔊 Sound" : "🔇 Muted";
  });

  root.querySelector("#eb-btn-camp").addEventListener("click", () => {
    if (state.mode === "REALM") enterCamp(state.combat?.run, "Manual Camp Return");
    else enterRealm();
  });
  root.querySelector("#eb-btn-shop-now").addEventListener("click", () => {
    if (state.mode === "REALM" && state.combat && !state.shopOpen) openWaveShop();
  });
  root.querySelector("#eb-btn-dive").addEventListener("click", enterRealm);

  // Input handlers with strict teardown tracking
  const onKeyDown = (e) => {
    if (state.destroyed) return;
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    const k = e.key.toLowerCase();
    state.keys.add(k);

    if (state.mode !== "REALM" || !state.combat || state.shopOpen || state.combat.run.pendingDraft) return;
    if (k === " ") {
      e.preventDefault();
      const inp = {
        x: (state.keys.has("d") || state.keys.has("arrowright") ? 1 : 0) - (state.keys.has("a") || state.keys.has("arrowleft") ? 1 : 0),
        y: (state.keys.has("s") || state.keys.has("arrowdown") ? 1 : 0) - (state.keys.has("w") || state.keys.has("arrowup") ? 1 : 0)
      };
      state.combat.triggerDash(inp);
    } else if (k === "shift") {
      const inp = {
        x: (state.keys.has("d") || state.keys.has("arrowright") ? 1 : 0) - (state.keys.has("a") || state.keys.has("arrowleft") ? 1 : 0),
        y: (state.keys.has("s") || state.keys.has("arrowdown") ? 1 : 0) - (state.keys.has("w") || state.keys.has("arrowup") ? 1 : 0)
      };
      state.combat.triggerDash(inp);
    } else if (k === "q") {
      state.combat.triggerSquadBurst();
    } else if (k === "e") {
      state.combat.triggerSnare();
    } else if (k === "1") {
      state.combat.setElemTool("water");
    } else if (k === "2") {
      state.combat.setElemTool("oil");
    } else if (k === "3") {
      state.combat.setElemTool("fire");
    } else if (k === "4") {
      state.combat.setElemTool("shock");
    }
  };

  const onKeyUp = (e) => {
    state.keys.delete(e.key.toLowerCase());
  };

  const onMouseMove = (e) => {
    state.hoverPos = getCanvasCoords(e);
  };

  const onMouseLeave = () => {
    state.hoverPos = null;
    state.mouseDown = false;
  };

  const onMouseDown = (e) => {
    audio.init();
    const pos = getCanvasCoords(e);
    state.hoverPos = pos;
    if (state.mode === "HOMESTEAD") {
      handleCampCanvasClick(pos.x, pos.y);
      return;
    }
    if (!state.combat || state.shopOpen || state.combat.run.pendingDraft) return;
    if (e.button === 2) {
      state.combat.castElementalTool(pos.x, pos.y);
    } else if (e.button === 0) {
      state.mouseDown = true;
    }
  };

  const onMouseUp = () => {
    state.mouseDown = false;
  };

  const onContextMenu = (e) => {
    e.preventDefault();
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mouseleave", onMouseLeave);
  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  canvas.addEventListener("contextmenu", onContextMenu);

  // Boot directly into Realm combat
  enterRealm();

  let rafId = null;
  let last = performance.now();
  let hudAccum = 0;

  function loop(now) {
    if (state.destroyed) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    state.animTime += dt;
    state.dayTime = (state.dayTime + dt) % 60;
    bus.tickCooldowns(dt);
    tickRenderFx(dt);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    applyScreenShake(ctx);

    if (state.mode === "HOMESTEAD") {
      const isNight = (state.dayTime % 60) >= 35;
      if (state.homestead.tick(state.roster, dt, isNight)) renderSidePanels();
      if (state.raids.tick(dt, state.homestead, state.roster, isNight)) renderSidePanels();
      drawHomestead(ctx, {
        currentTheme: "meadow",
        isNight,
        homestead: state.homestead,
        raids: state.raids,
        roster: state.roster,
        animTime: state.animTime
      });
    } else if (state.combat) {
      if (!state.shopOpen) {
        const inp = {
          x: (state.keys.has("d") || state.keys.has("arrowright") ? 1 : 0) - (state.keys.has("a") || state.keys.has("arrowleft") ? 1 : 0),
          y: (state.keys.has("s") || state.keys.has("arrowdown") ? 1 : 0) - (state.keys.has("w") || state.keys.has("arrowup") ? 1 : 0)
        };
        state.combat.update(dt, inp, state.hoverPos, state.mouseDown);

        if (state.combat.run.pendingDraft && !draftOverlay.classList.contains("open")) {
          renderDraftOverlay();
        }
        if (state.combat.run.waveCleared && !state.shopOpen && !state.combat.run.extractedViaPortal) {
          openWaveShop();
        }
      }

      if (state.combat.run.extractedViaPortal) {
        enterCamp(state.combat.run, "Portal Extraction (+25% Bonus)");
      } else if (state.combat.run.player.hp <= 0) {
        bus.log("log-cap", "[RETREAT] Defeated! Retreated to Camp with banked loot.");
        enterCamp(state.combat.run, "Emergency Retreat");
      } else {
        drawRealm(ctx, {
          combat: state.combat,
          animTime: state.animTime,
          hoverPos: state.hoverPos,
          manualAimMode: state.mouseDown,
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

    if ((hudAccum += dt) >= 0.16) {
      hudAccum = 0;
      updateTopHud();
    }

    rafId = requestAnimationFrame(loop);
  }

  rafId = requestAnimationFrame(loop);

  return function cleanup() {
    state.destroyed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("mousemove", onMouseMove);
    canvas.removeEventListener("mouseleave", onMouseLeave);
    canvas.removeEventListener("mousedown", onMouseDown);
    window.removeEventListener("mouseup", onMouseUp);
    canvas.removeEventListener("contextmenu", onContextMenu);
    fx.destroy();
    bus.clear();
    containerEl.innerHTML = "";
  };
}