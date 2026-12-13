import { VB_CONFIG } from './config.js';
import { VaultHooks } from './hooks.js';
import { VaultMeta } from './mechanics-meta.js';

const { BOARD_TILES, STICKERS, FLASH_DURATION_MS } = VB_CONFIG;

export const VaultBoard = {
  rollTransaction(stateMgr, hooks = {}) {
    const g = stateMgr.game;
    if (g.fsm !== 'IDLE') return null;
    if (g.dice < g.stake) {
      hooks.onTicker?.('Not enough Dice! Buy Dice or claim Free Tribute below.');
      return null;
    }

    return stateMgr.commitTransaction('ROLL_BOARD', (ctx) => {
      g.dice -= g.stake;
      const d1 = stateMgr.prng.int(1, 6);
      const d2 = stateMgr.prng.int(1, 6);
      const steps = d1 + d2;
      const newPos = (g.boardPos + steps) % BOARD_TILES.length;
      const tile = BOARD_TILES[newPos];
      const mult = g.stake * ctx.yieldMult * stateMgr.getFavorMult();
      const greedMult = g.equippedIdols.includes('greed') ? 1.6 : 1.0;

      let goldGain = 0;
      let shardGain = 0;
      let piggyAdd = 0;
      const drops = [];
      let modalEvent = null;

      if (tile.type === 'gold') {
        if (tile.id === 15) {
          shardGain = Math.round(12 * g.stake);
        } else {
          const base = tile.id === 13 ? 300 : tile.id === 5 ? 260 : 190;
          goldGain = Math.round(base * mult * greedMult);
        }
        g.streak++;
      } else if (tile.type === 'tax') {
        piggyAdd = Math.round(280 * g.stake * greedMult);
        goldGain = Math.round(70 * g.stake);
      } else if (tile.type === 'surge') {
        g.flashUntil = Date.now() + FLASH_DURATION_MS;
        goldGain = Math.round(150 * mult);
        g.streak++;
      } else if (tile.type === 'vault') {
        const count = tile.id === 0 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          drops.push(VaultHooks.rollItemOutcome(g, stateMgr.prng, stateMgr.getFavorMult(), tile.id === 8 ? 3 : 2, ctx));
        }
        g.streak++;
      } else if (tile.type === 'chest') {
        modalEvent = { type: 'chest', tier: 1, tapsLeft: 4, ctx };
        g.streak++;
      } else if (tile.type === 'heist') {
        const doors = stateMgr.prng.shuffle([
          { label: 'VAULT GOLD', gold: Math.round(450 * mult * greedMult), shards: 5, drop: null },
          { label: 'EXALTED STASH', gold: Math.round(220 * mult), shards: 15, drop: VaultHooks.rollItemOutcome(g, stateMgr.prng, stateMgr.getFavorMult(), 3, ctx) },
          { label: 'DECOY CACHE', gold: Math.round(120 * mult), shards: 8, drop: null }
        ]);
        modalEvent = { type: 'heist', doors, picked: false, ctx };
      }

      VaultMeta.addPassXp(stateMgr, 15 + g.stake * 4, hooks);

      let newSticker = null;
      if (stateMgr.prng.next() < 0.14 + (g.stake >= 10 ? 0.12 : 0)) {
        const idx = stateMgr.prng.int(0, STICKERS.length - 1);
        if (!g.album[idx]) {
          g.album[idx] = true;
          newSticker = STICKERS[idx];
        }
      }

      return {
        d1, d2, steps, newPos, tile,
        goldGain, shardGain, piggyAdd, drops, modalEvent, newSticker,
        summary: `Rolled ${d1}+${d2}=${steps} -> ${tile.name}`
      };
    });
  }
};