window.VB = window.VB || {};

(function (VB) {
  const { IDOLS } = VB.Config;

  VB.Meta = {
    addPassXp(amt) {
      const g = VB.Game;
      g.passXp += amt;
      while (g.passXp >= g.passGoal) {
        g.passXp -= g.passGoal;
        g.passLvl++;
        g.passGoal = Math.round(g.passGoal * 1.18);
        g.keys += 1;
        g.gold += 500;
        VB.Audio.playLootBeam(4);
        VB.UI.setTicker(`\u{1F389} VAULT PASS LEVEL ${g.passLvl}! Claimed +1\u{1F5DD}\uFE0F Key & +500g!`);
      }
    },

    crackPiggy() {
      const g = VB.Game;
      if (g.piggy < g.piggyCap) {
        VB.UI.setTicker(`Piggy Bank needs ${g.piggyCap.toLocaleString()}g to crack! (Currently ${g.piggy.toLocaleString()}g)`);
        return;
      }

      const payout = g.piggy;
      g.gold += payout;
      g.piggy = 0;
      g.piggyCap = Math.round(g.piggyCap * 1.25);

      VB.Audio.playPiggyBreak();
      const r = document.getElementById('btn-piggy').getBoundingClientRect();
      VB.FX.spawnBeam(r.left + r.width / 2, r.top, '#f472b6', 5);
      VB.FX.spawnFloatText(r.left + r.width / 2, r.top + 30, `+${payout.toLocaleString()}g!`, '#f472b6');

      VB.UI.renderAll();
      VB.State.save();
    },

    clickIdol(id) {
      const g = VB.Game;
      const idol = IDOLS.find((x) => x.id === id);
      if (!idol) return;

      if (!g.ownedIdols.includes(id)) {
        if (g.shards < idol.cost) {
          VB.UI.setTicker(`Need ${idol.cost}\u{1F52E} Shards to unlock ${idol.name}!`);
          return;
        }
        g.shards -= idol.cost;
        g.ownedIdols.push(id);
        VB.Audio.playLootBeam(4);
      }

      if (g.equippedIdols.includes(id)) {
        g.equippedIdols = g.equippedIdols.filter((x) => x !== id);
      } else {
        if (g.equippedIdols.length >= 3) g.equippedIdols.shift();
        g.equippedIdols.push(id);
      }

      VB.Audio.playCoin(2);
      VB.UI.renderAll();
      VB.State.save();
    },

    checkAlbumCompletion() {
      const g = VB.Game;
      if (g.album.every(Boolean)) {
        g.keys += 2;
        g.gold += 3000;
        g.album = new Array(12).fill(false);
        VB.Audio.playLootBeam(6);
        VB.FX.flashScreen('#fbbf24', 0.4);
        VB.UI.setTicker('\u{1F4D6} ALBUM COMPLETED! +2\u{1F5DD}\uFE0F Keys & +3,000g! Album reset for Prestige Cycle!');
        VB.State.save();
      }
    },

    openPrestigeModal() {
      const g = VB.Game;
      if (g.fsm !== 'IDLE') return;
      const eligible = g.gold >= 15000 || g.mergeGrid.some((i) => i && i.tier >= 6);
      if (!eligible) {
        VB.UI.setTicker('Prestige requires 15,000 Gold or a Tier 6+ Relic in Forge!');
        return;
      }

      const nextMult = (1 + (g.prestigeLvl + 1) * 0.25).toFixed(2);
      document.getElementById('prestige-preview').innerHTML =
        `Ascend to <strong>League Prestige ${g.prestigeLvl + 1}</strong>?<br/><br/>` +
        `\u2022 Permanent Divine Favor increases to <strong>${nextMult}x</strong><br/>` +
        `\u2022 Grants <strong>+2\u{1F5DD}\uFE0F Keys</strong> &amp; <strong>${(2500 + (g.prestigeLvl + 1) * 1000).toLocaleString()}g</strong> starting bank<br/>` +
        `\u2022 Resets current Forge Grid &amp; Altar drops (keeps Idols, Shards, Pass &amp; Album).`;
      VB.UI.openModal('modal-prestige');
    },

    confirmPrestige() {
      const g = VB.Game;
      g.prestigeLvl++;
      g.gold = 2500 + g.prestigeLvl * 1000;
      g.dice = 40;
      g.keys += 2;
      g.mergeGrid = new Array(12).fill(null);
      g.altarDrops = [];
      g.selectedSlot = null;

      VB.UI.closeModal('modal-prestige');
      VB.Audio.playLootBeam(7);
      VB.FX.flashScreen('#f472b6', 0.45);
      VB.UI.setTicker(`\u{1F451} LEAGUE PRESTIGE ${g.prestigeLvl}! Permanent ${VB.State.getFavorMult().toFixed(2)}x Divine Favor + 2 Keys!`);
      VB.UI.renderAll();
      VB.State.save();
    },

    buyDice() {
      const g = VB.Game;
      if (g.dice >= g.maxDice) {
        VB.UI.setTicker(`Dice already full (${g.dice}/${g.maxDice})!`);
        return;
      }
      if (g.gold < 300) {
        VB.UI.setTicker('Need 300 Gold to buy 10 Dice!');
        return;
      }
      g.gold -= 300;
      g.dice = Math.min(g.maxDice, g.dice + 10);
      VB.Audio.playCoin(1);
      VB.UI.renderAll();
      VB.State.save();
    },

    emergencyTribute() {
      const g = VB.Game;
      if (g.dice > 5) {
        VB.UI.setTicker('Emergency Tribute available when Dice <= 5.');
        return;
      }
      g.dice += 8;
      VB.Audio.playCoin(0);
      VB.UI.setTicker('Claimed Emergency Tribute: +8\u{1F3B2}!');
      VB.UI.renderAll();
      VB.State.save();
    }
  };
})(window.VB);