import { VB_CONFIG } from './config.js';
import { createPRNG } from './prng.js';
import { VaultHooks } from './hooks.js';

const { SAVE_KEY, TIERS } = VB_CONFIG;

export function createVaultState() {
  return {
    fsm: 'IDLE',
    gold: 2500,
    shards: 45,
    dice: 30,
    maxDice: 50,
    keys: 1,
    stake: 1,
    boardPos: 0,
    streak: 0,
    pity: 0,
    hardPity: 20,
    softPity: 12,
    guaranteeNextFeatured: false,
    piggy: 200,
    piggyCap: 1500,
    passLvl: 1,
    passXp: 0,
    passGoal: 100,
    prestigeLvl: 0,
    flashUntil: 0,
    ownedIdols: [],
    equippedIdols: [],
    altarDrops: [],
    mergeGrid: new Array(12).fill(null),
    selectedSlot: null,
    album: new Array(12).fill(false),
    auditLog: [],
    uidCounter: 1,
    activeChest: null,
    activeHeist: null,
    pendingBatch: null,
    mergeCombo: 0,
    isAutoMerging: false
  };
}

function repairItem(it) {
  if (!it || typeof it.tier !== 'number' || !TIERS[it.tier]) return it;
  const base = TIERS[it.tier];
  it.icon = base.icon;
  it.color = base.color;
  return it;
}

export class VaultStateManager {
  constructor(seed) {
    this.game = createVaultState();
    this.prng = createPRNG(seed);
  }

  getFavorMult() {
    return 1 + this.game.prestigeLvl * 0.25;
  }

  isFlashActive() {
    return Date.now() < this.game.flashUntil;
  }

  setFSM(next, pillEl = null) {
    this.game.fsm = next;
    if (pillEl) {
      pillEl.textContent = `STATE: ${next}`;
      pillEl.style.borderColor =
        next === 'COMMIT' ? '#f59e0b' :
        next === 'SUSPENSE' ? '#ec4899' : '#334155';
    }
  }

  commitTransaction(actionType, payloadFn) {
    const g = this.game;
    if (g.fsm !== 'IDLE') return null;
    this.setFSM('VALIDATE');

    const idempotencyKey = `tx_${Date.now()}_${this.prng.nonce}`;
    const preState = {
      gold: g.gold,
      shards: g.shards,
      dice: g.dice,
      pity: g.pity,
      boardPos: g.boardPos,
      seed: this.prng.seed,
      nonce: this.prng.nonce
    };

    const ctx = VaultHooks.runBeforeRollHooks(
      g,
      {
        chestBonus: 0,
        softPityOffset: 0,
        highTierMult: 1,
        yieldMult: 1,
        noBrick: false,
        mutators: []
      },
      this.isFlashActive()
    );

    this.setFSM('COMMIT');
    const outcome = payloadFn(ctx);
    if (!outcome || outcome.error) {
      this.setFSM('IDLE');
      return null;
    }

    if (outcome.drops) {
      VaultHooks.runAfterDropHooks(g, this.prng, outcome.drops, ctx);
    }

    this.recordAudit(idempotencyKey, actionType, preState, ctx.mutators, outcome.summary || actionType);
    return { outcome, ctx, idempotencyKey };
  }

  recordAudit(idempotencyKey, action, preState, mutatorsApplied, outcomeSummary) {
    this.game.auditLog.unshift({
      idempotencyKey,
      action,
      preState,
      rngNonceAfter: this.prng.nonce,
      mutatorsApplied,
      outcomeSummary,
      postPityState: {
        pity: this.game.pity,
        guaranteeFeatured: this.game.guaranteeNextFeatured
      }
    });
    if (this.game.auditLog.length > 40) this.game.auditLog.pop();
  }

  save() {
    try {
      const g = this.game;
      const snapshot = {
        gold: g.gold,
        shards: g.shards,
        dice: g.dice,
        maxDice: g.maxDice,
        keys: g.keys,
        stake: g.stake,
        boardPos: g.boardPos,
        streak: g.streak,
        pity: g.pity,
        guaranteeNextFeatured: g.guaranteeNextFeatured,
        piggy: g.piggy,
        piggyCap: g.piggyCap,
        passLvl: g.passLvl,
        passXp: g.passXp,
        passGoal: g.passGoal,
        prestigeLvl: g.prestigeLvl,
        flashUntil: g.flashUntil,
        ownedIdols: g.ownedIdols,
        equippedIdols: g.equippedIdols,
        altarDrops: g.altarDrops,
        mergeGrid: g.mergeGrid,
        album: g.album,
        uidCounter: g.uidCounter,
        prngSeed: this.prng.seed,
        prngNonce: this.prng.nonce
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    } catch (_) {}
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      const defaults = createVaultState();
      Object.assign(this.game, defaults, data);
      this.game.altarDrops = (this.game.altarDrops || []).map(repairItem);
      this.game.mergeGrid = (this.game.mergeGrid || new Array(12).fill(null)).map(repairItem);
      this.game.fsm = 'IDLE';
      this.game.selectedSlot = null;
      this.game.activeChest = null;
      this.game.activeHeist = null;
      this.game.pendingBatch = null;
      this.game.isAutoMerging = false;
      if (typeof data.prngSeed === 'number') this.prng.seed = data.prngSeed;
      if (typeof data.prngNonce === 'number') this.prng.nonce = data.prngNonce;
      return true;
    } catch (_) {
      return false;
    }
  }

  resetSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (_) {}
    Object.assign(this.game, createVaultState());
    this.prng.seed = (Date.now() ^ 0x9e3779b9) >>> 0;
    this.prng.nonce = 0;
  }
}