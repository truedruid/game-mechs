window.VB = window.VB || {};

(function (VB) {
  const { SAVE_KEY, TIERS } = VB.Config;

  function createDefaultState() {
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

  VB.Game = createDefaultState();

  VB.State = {
    getFavorMult() {
      return 1 + VB.Game.prestigeLvl * 0.25;
    },

    isFlashActive() {
      return Date.now() < VB.Game.flashUntil;
    },

    setFSM(next) {
      VB.Game.fsm = next;
      const pill = document.getElementById('state-pill');
      if (pill) {
        pill.textContent = `STATE: ${next}`;
        pill.style.borderColor =
          next === 'COMMIT' ? '#f59e0b' :
          next === 'SUSPENSE' ? '#ec4899' : '#334155';
      }
    },

    commitTransaction(actionType, payloadFn) {
      if (VB.Game.fsm !== 'IDLE') return null;
      this.setFSM('VALIDATE');

      const idempotencyKey = `tx_${Date.now()}_${VB.PRNG.nonce}`;
      const preState = {
        gold: VB.Game.gold,
        shards: VB.Game.shards,
        dice: VB.Game.dice,
        pity: VB.Game.pity,
        boardPos: VB.Game.boardPos,
        seed: VB.PRNG.seed,
        nonce: VB.PRNG.nonce
      };

      const ctx = VB.Hooks.runBeforeRollHooks({
        chestBonus: 0,
        softPityOffset: 0,
        highTierMult: 1,
        yieldMult: 1,
        noBrick: false,
        mutators: []
      });

      this.setFSM('COMMIT');
      const outcome = payloadFn(ctx);
      if (!outcome || outcome.error) {
        this.setFSM('IDLE');
        return null;
      }

      if (outcome.drops) {
        VB.Hooks.runAfterDropHooks(outcome.drops, ctx);
      }

      this.recordAudit(idempotencyKey, actionType, preState, ctx.mutators, outcome.summary || actionType);
      return { outcome, ctx, idempotencyKey };
    },

    recordAudit(idempotencyKey, action, preState, mutatorsApplied, outcomeSummary) {
      VB.Game.auditLog.unshift({
        idempotencyKey,
        action,
        preState,
        rngNonceAfter: VB.PRNG.nonce,
        mutatorsApplied,
        outcomeSummary,
        postPityState: {
          pity: VB.Game.pity,
          guaranteeFeatured: VB.Game.guaranteeNextFeatured
        }
      });
      if (VB.Game.auditLog.length > 40) VB.Game.auditLog.pop();
    },

    save() {
      try {
        const g = VB.Game;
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
          prngSeed: VB.PRNG.seed,
          prngNonce: VB.PRNG.nonce
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
      } catch (_) { /* ignore storage quota errors */ }
    },

    load() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const data = JSON.parse(raw);
        const defaults = createDefaultState();
        Object.assign(VB.Game, defaults, data);
        VB.Game.altarDrops = (VB.Game.altarDrops || []).map(repairItem);
        VB.Game.mergeGrid = (VB.Game.mergeGrid || new Array(12).fill(null)).map(repairItem);
        VB.Game.fsm = 'IDLE';
        VB.Game.selectedSlot = null;
        VB.Game.activeChest = null;
        VB.Game.activeHeist = null;
        VB.Game.pendingBatch = null;
        VB.Game.isAutoMerging = false;
        if (typeof data.prngSeed === 'number') VB.PRNG.seed = data.prngSeed;
        if (typeof data.prngNonce === 'number') VB.PRNG.nonce = data.prngNonce;
        return true;
      } catch (_) {
        return false;
      }
    },

    resetSave() {
      localStorage.removeItem(SAVE_KEY);
      Object.assign(VB.Game, createDefaultState());
      VB.PRNG.seed = (Date.now() ^ 0x9e3779b9) >>> 0;
      VB.PRNG.nonce = 0;
      VB.UI.setTicker('Save wiped. Fresh Exile run initialized!');
      VB.UI.renderAll();
    }
  };
})(window.VB);