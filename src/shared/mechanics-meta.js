import { VB_CONFIG } from './config.js';
import { audio } from './audio.js';

const { IDOLS } = VB_CONFIG;

export const VaultMeta = {
  addPassXp(stateMgr, amt, hooks = {}) {
    const g = stateMgr.game;
    g.passXp += amt;
    while (g.passXp >= g.passGoal) {
      g.passXp -= g.passGoal;
      g.passLvl++;
      g.passGoal = Math.round(g.passGoal * 1.18);
      g.keys += 1;
      g.gold += 500;
      audio.playLootBeam(4);
      hooks.onTicker?.(`\u{1F389} VAULT PASS LEVEL ${g.passLvl}! Claimed +1\u{1F5DD}\uFE0F Key & +500g!`);
    }
  },

  crackPiggy(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.piggy < g.piggyCap) {
      hooks.onTicker?.(`Piggy Bank needs ${g.piggyCap.toLocaleString()}g to crack! (Currently ${g.piggy.toLocaleString()}g)`);
      return false;
    }

    const payout = g.piggy;
    g.gold += payout;
    g.piggy = 0;
    g.piggyCap = Math.round(g.piggyCap * 1.25);

    audio.playPiggyBreak();
    hooks.onPiggyBreak?.(payout);
    hooks.onRender?.();
    stateMgr.save();
    return true;
  },

  clickIdol(stateMgr, id, hooks = {}) {
    const g = stateMgr.game;
    const idol = IDOLS.find((x) => x.id === id);
    if (!idol) return;

    if (!g.ownedIdols.includes(id)) {
      if (g.shards < idol.cost) {
        hooks.onTicker?.(`Need ${idol.cost}\u{1F52E} Shards to unlock ${idol.name}!`);
        return;
      }
      g.shards -= idol.cost;
      g.ownedIdols.push(id);
      audio.playLootBeam(4);
    }

    if (g.equippedIdols.includes(id)) {
      g.equippedIdols = g.equippedIdols.filter((x) => x !== id);
    } else {
      if (g.equippedIdols.length >= 3) g.equippedIdols.shift();
      g.equippedIdols.push(id);
    }

    audio.playCoin(2);
    hooks.onRender?.();
    stateMgr.save();
  },

  checkAlbumCompletion(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.album.every(Boolean)) {
      g.keys += 2;
      g.gold += 3000;
      g.album = new Array(12).fill(false);
      audio.playLootBeam(6);
      hooks.onAlbumComplete?.();
      hooks.onTicker?.('\u{1F4D6} ALBUM COMPLETED! +2\u{1F5DD}\uFE0F Keys & +3,000g! Album reset for Prestige Cycle!');
      stateMgr.save();
    }
  },

  confirmPrestige(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    g.prestigeLvl++;
    g.gold = 2500 + g.prestigeLvl * 1000;
    g.dice = 40;
    g.keys += 2;
    g.mergeGrid = new Array(12).fill(null);
    g.altarDrops = [];
    g.selectedSlot = null;

    audio.playLootBeam(7);
    hooks.onPrestige?.(g.prestigeLvl);
    hooks.onTicker?.(`\u{1F451} LEAGUE PRESTIGE ${g.prestigeLvl}! Permanent ${stateMgr.getFavorMult().toFixed(2)}x Divine Favor + 2 Keys!`);
    hooks.onRender?.();
    stateMgr.save();
  },

  buyDice(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.dice >= g.maxDice) {
      hooks.onTicker?.(`Dice already full (${g.dice}/${g.maxDice})!`);
      return;
    }
    if (g.gold < 300) {
      hooks.onTicker?.('Need 300 Gold to buy 10 Dice!');
      return;
    }
    g.gold -= 300;
    g.dice = Math.min(g.maxDice, g.dice + 10);
    audio.playCoin(1);
    hooks.onRender?.();
    stateMgr.save();
  },

  emergencyTribute(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.dice > 5) {
      hooks.onTicker?.('Emergency Tribute available when Dice <= 5.');
      return;
    }
    g.dice += 8;
    audio.playCoin(0);
    hooks.onTicker?.('Claimed Emergency Tribute: +8\u{1F3B2}!');
    hooks.onRender?.();
    stateMgr.save();
  }
};