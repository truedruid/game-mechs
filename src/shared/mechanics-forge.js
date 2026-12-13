import { VB_CONFIG } from './config.js';
import { audio } from './audio.js';

const { TIERS, AFFIXES } = VB_CONFIG;

export const VaultForge = {
  _collectSingleInternal(g, item) {
    const emptySlot = g.mergeGrid.findIndex((s) => s === null);
    if (emptySlot === -1) {
      g.gold += item.value;
      g.shards += item.tier * 2;
      return false;
    }
    g.mergeGrid[emptySlot] = item;
    return true;
  },

  collectDrop(stateMgr, uid, hooks = {}) {
    const g = stateMgr.game;
    const idx = g.altarDrops.findIndex((d) => d.uid === uid);
    if (idx === -1) return;

    const [item] = g.altarDrops.splice(idx, 1);
    const stored = this._collectSingleInternal(g, item);
    if (!stored) {
      hooks.onTicker?.(`Tray full! Auto-sold ${item.name} for ${item.value.toLocaleString()}g + ${item.tier * 2}\u{1F52E}`);
    }
    audio.playCoin(1);
    hooks.onRender?.();
    stateMgr.save();
  },

  collectAllDrops(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.altarDrops.length === 0) return;

    let storedCount = 0;
    let autoSoldGold = 0;
    let autoSoldShards = 0;

    while (g.altarDrops.length > 0) {
      const item = g.altarDrops.shift();
      if (this._collectSingleInternal(g, item)) {
        storedCount++;
      } else {
        autoSoldGold += item.value;
        autoSoldShards += item.tier * 2;
      }
    }

    audio.playCoin(3);
    if (autoSoldGold > 0) {
      hooks.onTicker?.(`Looted ${storedCount} to Forge; auto-sold overflow for +${autoSoldGold.toLocaleString()}g & +${autoSoldShards}\u{1F52E}.`);
    }
    hooks.onRender?.();
    stateMgr.save();
  },

  performMerge(stateMgr, idxA, idxB, hooks = {}) {
    const g = stateMgr.game;
    const a = g.mergeGrid[idxA];
    const b = g.mergeGrid[idxB];
    if (!a || !b || a.tier !== b.tier || a.tier >= 7) return false;

    const nextTier = a.tier + 1;
    const base = TIERS[nextTier];
    const inheritedCorrupt = a.corrupted || b.corrupted;
    const val = Math.round(base.baseVal * stateMgr.getFavorMult() * (inheritedCorrupt ? 2.2 : 1.0));

    g.mergeGrid[idxA] = null;
    g.mergeGrid[idxB] = {
      uid: g.uidCounter++,
      tier: nextTier,
      name: base.name + (nextTier >= 4 ? ' ' + stateMgr.prng.pick(AFFIXES) : ''),
      icon: base.icon,
      color: base.color,
      value: val,
      corrupted: inheritedCorrupt
    };

    g.mergeCombo++;
    clearTimeout(g._comboTimer);
    g._comboTimer = setTimeout(() => { g.mergeCombo = 0; }, 2200);

    audio.playMergeFanfare(nextTier, g.mergeCombo);
    hooks.onAddPassXp?.(nextTier * 8);
    hooks.onMergeFx?.(idxB, base, nextTier);
    hooks.onRender?.();
    stateMgr.save();
    return true;
  },

  vaalCorruptSelected(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.fsm !== 'IDLE' || g.isAutoMerging || g.selectedSlot === null) return null;

    const slotIdx = g.selectedSlot;
    const item = g.mergeGrid[slotIdx];
    if (!item || item.corrupted) return null;

    const tx = stateMgr.commitTransaction('VAAL_CORRUPT', (ctx) => {
      const r = stateMgr.prng.next();

      if (r < 0.25 && !ctx.noBrick) {
        const shardRescue = item.tier * 5;
        g.shards += shardRescue;
        g.mergeGrid[slotIdx] = null;
        g.selectedSlot = null;
        return { result: 'BRICK', shardRescue, summary: `Vaal bricked ${item.name} (+${shardRescue} Shards)` };
      }

      let bonusShards = 0;
      if (r < 0.25 && ctx.noBrick) {
        bonusShards = item.tier * 4;
        g.shards += bonusShards;
      }

      if (r < 0.55) {
        item.corrupted = true;
        item.value = Math.round(item.value * 2.5);
        return { result: 'IMPLICIT', bonusShards, summary: `Vaal Implicit 2.5x on ${item.name}` };
      }

      if (item.tier < 7) {
        const nt = TIERS[item.tier + 1];
        item.tier = nt.tier;
        item.name = `${nt.name} (Vaal)`;
        item.icon = nt.icon;
        item.color = nt.color;
        item.value = Math.round(nt.baseVal * 1.4 * stateMgr.getFavorMult());
        item.corrupted = true;
        return { result: 'UPGRADE', bonusShards, tier: item.tier, color: item.color, summary: `Vaal +1 Tier -> ${item.name}` };
      }

      item.corrupted = true;
      item.value = Math.round(item.value * 2);
      return { result: 'IMPLICIT_T7', bonusShards, summary: `Vaal Doubled Mirror ${item.name}` };
    });

    if (!tx) return null;
    const o = tx.outcome;
    if (o.result === 'BRICK') audio.playVaal(true);
    else if (o.result === 'UPGRADE') audio.playLootBeam(o.tier);
    else audio.playVaal(false);

    stateMgr.setFSM('IDLE');
    hooks.onVaalFx?.(slotIdx, o, item);
    hooks.onRender?.();
    stateMgr.save();
    return o;
  },

  sellSelected(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.isAutoMerging || g.selectedSlot === null) return;
    const item = g.mergeGrid[g.selectedSlot];
    if (!item) return;

    g.gold += item.value;
    g.mergeGrid[g.selectedSlot] = null;
    g.selectedSlot = null;
    audio.playCoin(3);
    hooks.onRender?.();
    stateMgr.save();
  },

  salvageSelected(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.isAutoMerging || g.selectedSlot === null) return;
    const item = g.mergeGrid[g.selectedSlot];
    if (!item) return;

    const gain = item.tier * 6 + (item.corrupted ? 8 : 0);
    g.shards += gain;
    g.mergeGrid[g.selectedSlot] = null;
    g.selectedSlot = null;
    audio.playCoin(4);
    hooks.onTicker?.(`Salvaged ${item.name} into +${gain}\u{1F52E} Shards!`);
    hooks.onRender?.();
    stateMgr.save();
  }
};