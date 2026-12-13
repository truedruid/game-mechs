window.VB = window.VB || {};

(function (VB) {
  const { BOARD_TILES, TIERS, STICKERS, FLASH_DURATION_MS } = VB.Config;

  VB.Board = {
    setStake(mult) {
      if (VB.Game.fsm !== 'IDLE') return;
      VB.Game.stake = mult;
      VB.Audio.playCoin(0);
      VB.UI.renderStakeControls();
      VB.State.save();
    },

    rollBoard() {
      VB.Audio.init();
      const g = VB.Game;
      if (g.fsm !== 'IDLE') return;
      if (g.dice < g.stake) {
        VB.UI.setTicker('Not enough Dice! Buy Dice or claim Free Tribute below.');
        return;
      }

      const tx = VB.State.commitTransaction('ROLL_BOARD', (ctx) => {
        g.dice -= g.stake;
        const d1 = VB.PRNG.int(1, 6);
        const d2 = VB.PRNG.int(1, 6);
        const steps = d1 + d2;
        const newPos = (g.boardPos + steps) % BOARD_TILES.length;
        const tile = BOARD_TILES[newPos];
        const mult = g.stake * ctx.yieldMult * VB.State.getFavorMult();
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
            drops.push(VB.Hooks.rollItemOutcome(tile.id === 8 ? 3 : 2, ctx));
          }
          g.streak++;
        } else if (tile.type === 'chest') {
          modalEvent = { type: 'chest', tier: 1, tapsLeft: 4, ctx };
          g.streak++;
        } else if (tile.type === 'heist') {
          const doors = VB.PRNG.shuffle([
            { label: 'VAULT GOLD', gold: Math.round(450 * mult * greedMult), shards: 5, drop: null },
            { label: 'EXALTED STASH', gold: Math.round(220 * mult), shards: 15, drop: VB.Hooks.rollItemOutcome(3, ctx) },
            { label: 'DECOY CACHE', gold: Math.round(120 * mult), shards: 8, drop: null }
          ]);
          modalEvent = { type: 'heist', doors, picked: false, ctx };
        }

        VB.Meta.addPassXp(15 + g.stake * 4);

        let newSticker = null;
        if (VB.PRNG.next() < 0.14 + (g.stake >= 10 ? 0.12 : 0)) {
          const idx = VB.PRNG.int(0, STICKERS.length - 1);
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

      if (!tx) return;
      const o = tx.outcome;

      VB.State.setFSM('SUSPENSE');
      document.getElementById('die-1').textContent = o.d1;
      document.getElementById('die-2').textContent = o.d2;

      let stepIdx = 0;
      const hopInterval = setInterval(() => {
        stepIdx++;
        g.boardPos = (g.boardPos + 1) % BOARD_TILES.length;
        VB.Audio.playDiceStep(stepIdx);
        VB.UI.renderBoardPawn();

        if (stepIdx >= o.steps) {
          clearInterval(hopInterval);
          VB.State.setFSM('REVEAL');

          g.gold += o.goldGain;
          g.shards += o.shardGain;
          g.piggy = Math.min(g.piggyCap, g.piggy + o.piggyAdd);

          const tileEl = document.getElementById(`tile-${g.boardPos}`);
          const rect = tileEl.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;

          if (o.goldGain > 0) {
            VB.Audio.playCoin(g.streak);
            VB.FX.spawnFloatText(cx, cy, `+${o.goldGain.toLocaleString()}g`, '#fde047');
          }
          if (o.shardGain > 0) {
            VB.Audio.playCoin(4);
            VB.FX.spawnFloatText(cx, cy - 16, `+${o.shardGain} \u{1F52E}`, '#c084fc');
          }
          if (o.piggyAdd > 0) {
            VB.FX.spawnFloatText(cx, cy, `\u{1F437} +${o.piggyAdd}g`, '#f472b6');
          }
          if (o.tile.type === 'surge') {
            VB.Audio.playLootBeam(4);
            VB.FX.spawnBeam(cx, cy, '#f59e0b', 4);
            VB.FX.spawnFloatText(cx, cy - 18, '\u26A1 2x FLASH SURGE!', '#fbbf24');
          }
          if (o.newSticker) {
            VB.FX.spawnFloatText(cx, cy - 30, `\u{1F4D6} NEW STICKER: ${o.newSticker}`, '#38bdf8');
            VB.Meta.checkAlbumCompletion();
          }
          if (o.drops.length > 0) {
            VB.Forge.spawnDropsToAltar(o.drops);
          }

          VB.UI.setTicker(`Landed on ${o.tile.name}! ${o.summary}`);

          if (o.modalEvent && o.modalEvent.type === 'chest') {
            this.openChestModal(o.modalEvent);
          } else if (o.modalEvent && o.modalEvent.type === 'heist') {
            this.openHeistModal(o.modalEvent);
          } else {
            VB.State.setFSM('SETTLE');
            VB.UI.renderAll();
            VB.State.setFSM('IDLE');
            VB.State.save();
          }
        }
      }, 68);
    },

    openChestModal(chestState) {
      VB.Game.activeChest = chestState;
      this.updateChestUI();
      VB.UI.openModal('modal-chest');
    },

    updateChestUI() {
      const c = VB.Game.activeChest;
      if (!c) return;
      const t = TIERS[c.tier];
      const badge = document.getElementById('chest-tier-badge');
      badge.className = `poe-drop tier-${c.tier}`;
      badge.textContent = `TIER ${c.tier}: ${t.name.toUpperCase()} COFFER`;
      document.getElementById('chest-taps-left').textContent =
        c.tapsLeft > 0 ? `${c.tapsLeft} TAPS REMAINING` : 'OPENING...';

      const btn = document.getElementById('btn-chest-tap');
      btn.style.borderColor = t.color;
      btn.style.boxShadow = `0 0 ${12 + c.tier * 8}px ${t.color}`;
    },

    tapChest() {
      const c = VB.Game.activeChest;
      if (!c || c.tapsLeft <= 0) return;
      c.tapsLeft--;

      const upgradeProb = Math.min(0.85, 0.44 + (c.ctx.chestBonus || 0));
      const upgraded = VB.PRNG.next() < upgradeProb && c.tier < 6;
      if (upgraded) c.tier++;

      const step = 4 - c.tapsLeft;
      VB.Audio.playTapChest(step, upgraded);
      VB.FX.addShake(upgraded ? 8 : 3);
      this.updateChestUI();

      if (upgraded) {
        const r = document.getElementById('btn-chest-tap').getBoundingClientRect();
        VB.FX.spawnBeam(r.left + r.width / 2, r.top + r.height / 2, TIERS[c.tier].color, c.tier);
        VB.FX.spawnFloatText(r.left + r.width / 2, r.top, 'UPGRADED!', TIERS[c.tier].color);
      }

      if (c.tapsLeft <= 0) {
        setTimeout(() => {
          const dropCount = c.tier >= 4 ? 2 : 1;
          const drops = [];
          for (let i = 0; i < dropCount; i++) {
            drops.push(VB.Hooks.rollItemOutcome(c.tier, c.ctx));
          }
          VB.Hooks.runAfterDropHooks(drops, c.ctx);
          VB.State.recordAudit(
            `chest_${Date.now()}`,
            'CHEST_OPEN',
            { tier: c.tier },
            c.ctx.mutators,
            `Opened Tier ${c.tier} Coffer -> ${drops.map((d) => d.name).join(', ')}`
          );

          VB.UI.closeModal('modal-chest');
          VB.Game.activeChest = null;
          VB.Forge.spawnDropsToAltar(drops);
          VB.State.setFSM('IDLE');
          VB.UI.renderAll();
          VB.State.save();
        }, 280);
      }
    },

    openHeistModal(heistState) {
      VB.Game.activeHeist = heistState;
      const container = document.getElementById('heist-doors');
      container.innerHTML = '';
      document.getElementById('btn-heist-close').style.display = 'none';

      heistState.doors.forEach((_, idx) => {
        const el = document.createElement('div');
        el.className = 'door-card';
        el.innerHTML = `<div style="font-size:2rem;">\u{1F6AA}</div><div>VAULT DOOR #${idx + 1}</div>`;
        el.addEventListener('click', () => this.pickHeistDoor(idx));
        container.appendChild(el);
      });
      VB.UI.openModal('modal-heist');
    },

    pickHeistDoor(idx) {
      const h = VB.Game.activeHeist;
      if (!h || h.picked) return;
      h.picked = true;

      const chosen = h.doors[idx];
      VB.Game.gold += chosen.gold;
      VB.Game.shards += chosen.shards;
      if (chosen.drop) {
        const drops = [chosen.drop];
        VB.Hooks.runAfterDropHooks(drops, h.ctx);
        VB.Forge.spawnDropsToAltar(drops);
      }

      VB.Audio.playLootBeam(chosen.drop ? chosen.drop.tier : 3);

      const cards = document.querySelectorAll('#heist-doors .door-card');
      h.doors.forEach((d, i) => {
        cards[i].style.borderColor = i === idx ? '#fde047' : '#334155';
        cards[i].style.opacity = i === idx ? '1' : '0.55';
        cards[i].innerHTML = `
          <div style="font-size:0.75rem;color:${i === idx ? '#fde047' : '#94a3b8'}">${i === idx ? 'CLAIMED!' : 'MISSED'}</div>
          <div style="margin:4px 0;">${d.label}</div>
          <div style="font-size:0.75rem;color:#fbbf24;">+${d.gold.toLocaleString()}g \u2022 +${d.shards}\u{1F52E}</div>
          ${d.drop ? `<div style="font-size:0.72rem;color:${d.drop.color};">${d.drop.icon} ${d.drop.name}</div>` : ''}
        `;
      });

      VB.State.recordAudit(
        `heist_${Date.now()}`,
        'HEIST_PICK',
        { doorIndex: idx },
        h.ctx.mutators,
        `Picked Door #${idx + 1}: ${chosen.label} (+${chosen.gold}g, +${chosen.shards} Shards)`
      );

      document.getElementById('btn-heist-close').style.display = 'inline-block';
      VB.UI.renderAll();
      VB.State.save();
    },

    closeHeistModal() {
      VB.Game.activeHeist = null;
      VB.UI.closeModal('modal-heist');
      VB.State.setFSM('IDLE');
      VB.UI.renderAll();
    },

    batchPull10() {
      VB.Audio.init();
      const g = VB.Game;
      if (g.fsm !== 'IDLE') return;

      const useKey = g.keys >= 1;
      if (!useKey && g.gold < 1200) {
        VB.UI.setTicker('Need 1\u{1F5DD}\uFE0F Vault Key or 1,200 Gold for 10x Breach!');
        return;
      }

      const tx = VB.State.commitTransaction('BATCH_PULL_10', (ctx) => {
        if (useKey) g.keys--;
        else g.gold -= 1200;

        const batch = [];
        for (let i = 0; i < 10; i++) {
          batch.push(VB.Hooks.rollItemOutcome(i === 9 ? 3 : 1, ctx));
        }
        VB.Meta.addPassXp(60);
        return {
          drops: batch,
          summary: `10x Breach (${useKey ? '1 Key' : '1200g'}) -> Max Tier ${Math.max(...batch.map((b) => b.tier))}`
        };
      });

      if (!tx) return;

      VB.State.setFSM('SUSPENSE');
      const batch = tx.outcome.drops;
      const maxTier = Math.max(...batch.map((b) => b.tier));
      const bestDrop = batch.find((b) => b.tier === maxTier);

      const umb = document.getElementById('batch-umbrella');
      umb.className = `poe-drop tier-${maxTier}`;
      umb.textContent = `MAX SIGNAL: TIER ${maxTier} (${TIERS[maxTier].name.toUpperCase()})`;

      const strip = document.getElementById('reel-strip');
      strip.style.transition = 'none';
      strip.style.transform = 'translateX(0px)';
      strip.innerHTML = '';

      for (let i = 0; i < 28; i++) {
        let item;
        if (i === 22) item = bestDrop;
        else if (i === 21 || i === 23) item = TIERS[Math.min(7, maxTier + 1)];
        else item = TIERS[VB.PRNG.int(1, 6)];

        const c = document.createElement('div');
        c.className = `reel-cell tier-${item.tier}`;
        c.innerHTML = `<div style="font-size:1.3rem;">${item.icon}</div><div>${item.name}</div>`;
        strip.appendChild(c);
      }

      document.getElementById('batch-grid').innerHTML = '';
      document.getElementById('btn-batch-collect').style.display = 'none';
      VB.UI.openModal('modal-batch');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const viewportW = document.getElementById('reel-viewport').clientWidth;
          const cellW = 100;
          const leftPad = 8;
          const targetOffset = leftPad + (22 * cellW) + 46 - (viewportW / 2);
          strip.style.transition = 'transform 1.85s cubic-bezier(0.08, 0.85, 0.14, 1)';
          strip.style.transform = `translateX(-${targetOffset}px)`;
        });
      });

      let tick = 0;
      const tickTimer = setInterval(() => {
        tick++;
        VB.Audio.playDiceStep(tick % 7);
        if (tick >= 12) clearInterval(tickTimer);
      }, 115);

      setTimeout(() => {
        VB.State.setFSM('REVEAL');
        VB.Audio.playLootBeam(maxTier);
        VB.FX.addShake(maxTier * 2.5);
        if (maxTier >= 5) VB.FX.flashScreen(TIERS[maxTier].color, 0.35);

        const grid = document.getElementById('batch-grid');
        batch.forEach((d, idx) => {
          setTimeout(() => {
            const card = document.createElement('div');
            card.className = `poe-drop tier-${d.tier}`;
            card.innerHTML = `
              <div style="font-size:1.25rem;">${d.icon}</div>
              <div style="font-size:0.68rem;">${d.name}</div>
              <div style="font-size:0.64rem;opacity:0.8;">${d.value.toLocaleString()}g</div>
            `;
            grid.appendChild(card);
            if (d.tier >= 4) VB.Audio.playLootBeam(d.tier);
          }, idx * 55);
        });

        VB.Game.pendingBatch = batch;
        setTimeout(() => {
          document.getElementById('btn-batch-collect').style.display = 'inline-block';
        }, Math.max(580, batch.length * 55));
      }, 1900);
    },

    closeBatchAndCollect() {
      const batch = VB.Game.pendingBatch || [];
      VB.Game.pendingBatch = null;
      VB.UI.closeModal('modal-batch');
      VB.Forge.spawnDropsToAltar(batch);
      VB.State.setFSM('IDLE');
      VB.UI.renderAll();
      VB.State.save();
    }
  };
})(window.VB);