window.VB = window.VB || {};

(function (VB) {
  const { BOARD_TILES, IDOLS, STICKERS, DICE_REGEN_MS } = VB.Config;

  VB.UI = {
    setTicker(msg) {
      document.getElementById('ui-ticker').textContent = msg;
    },

    openModal(id) {
      document.getElementById(id).classList.add('open');
    },

    closeModal(id) {
      document.getElementById(id).classList.remove('open');
    },

    openAuditModal() {
      document.getElementById('audit-pre').textContent = JSON.stringify(VB.Game.auditLog, null, 2);
      this.openModal('modal-audit');
    },

    initBoardDOM() {
      const grid = document.getElementById('board-grid');
      BOARD_TILES.forEach((t) => {
        const el = document.createElement('div');
        el.className = `tile type-${t.type}`;
        el.id = `tile-${t.id}`;
        el.style.gridRow = t.gridRC[0];
        el.style.gridColumn = t.gridRC[1];
        el.innerHTML = `
          <div class="tile-icon">${t.icon}</div>
          <div class="tile-name">${t.name}</div>
          <div class="tile-sub">${t.sub}</div>
        `;
        grid.appendChild(el);
      });
      this.renderBoardPawn();
    },

    renderBoardPawn() {
      document.querySelectorAll('.tile').forEach((el) => {
        el.classList.remove('active-pawn');
        const b = el.querySelector('.pawn-badge');
        if (b) b.remove();
      });
      const active = document.getElementById(`tile-${VB.Game.boardPos}`);
      if (active) {
        active.classList.add('active-pawn');
        const badge = document.createElement('span');
        badge.className = 'pawn-badge';
        badge.textContent = 'YOU';
        active.appendChild(badge);
      }
    },

    renderStakeControls() {
      document.querySelectorAll('#stake-group .stake-btn').forEach((btn) => {
        const s = Number(btn.dataset.stake);
        btn.classList.toggle('active', s === VB.Game.stake);
      });
      document.getElementById('ui-roll-cost').textContent = VB.Game.stake;
    },

    renderAltar() {
      const stage = document.getElementById('altar-stage');
      const drops = VB.Game.altarDrops;
      document.getElementById('ui-drop-count').textContent = `${drops.length} drops`;

      if (drops.length === 0) {
        stage.innerHTML = `<div style="color:var(--muted);font-size:0.78rem;text-align:center;">
          Roll the Board or launch a <strong>10x Pull</strong>.<br/>
          Tier 4\u20137 drops fire vertical Light Beams &amp; PoE audio chimes!
        </div>`;
        return;
      }

      stage.innerHTML = '';
      drops.forEach((d) => {
        const el = document.createElement('div');
        el.className = `poe-drop tier-${d.tier}`;
        el.dataset.uid = d.uid;
        el.innerHTML = `${d.icon} <strong>${d.name}</strong> <span style="opacity:0.85;">(${d.value.toLocaleString()}g)</span>`;
        el.addEventListener('click', () => VB.Forge.collectDrop(d.uid));
        stage.appendChild(el);
      });
    },

    renderMergeGrid() {
      const g = VB.Game;
      const grid = document.getElementById('merge-grid');
      grid.innerHTML = '';
      const selItem = g.selectedSlot !== null ? g.mergeGrid[g.selectedSlot] : null;

      g.mergeGrid.forEach((it, idx) => {
        const el = document.createElement('div');
        el.id = `slot-${idx}`;
        el.className = 'merge-slot';
        if (it) {
          el.classList.add('filled', `tier-${it.tier}`);
          if (g.selectedSlot === idx) el.classList.add('selected');
          else if (selItem && selItem.tier === it.tier && it.tier < 7) el.classList.add('merge-hint');

          el.innerHTML = `
            ${it.corrupted ? '<span class="corrupt-tag">VAAL</span>' : ''}
            <div class="slot-tier">T${it.tier}</div>
            <div class="slot-icon">${it.icon}</div>
            <div class="slot-name">${it.name.split(' ').slice(0, 2).join(' ')}</div>
          `;
        } else {
          el.innerHTML = `<span style="font-size:0.65rem;color:#334155;">EMPTY</span>`;
        }
        el.addEventListener('click', () => VB.Forge.clickMergeSlot(idx));
        grid.appendChild(el);
      });

      const insp = document.getElementById('inspector-bar');
      if (!selItem) {
        insp.innerHTML = `<span style="color:var(--muted);">Select a Relic to Inspect, Move, Merge, Vaal Corrupt (M09), or Salvage (M12).</span>`;
      } else {
        insp.innerHTML = `
          <div>
            <strong style="color:${selItem.color}">${selItem.icon} ${selItem.name}</strong>
            <span style="color:#fbbf24;margin-left:6px;">Worth ${selItem.value.toLocaleString()}g</span>
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button id="btn-insp-vaal" class="btn-crimson" style="padding:4px 8px;font-size:0.72rem;" ${selItem.corrupted ? 'disabled' : ''}>\u{1FA78} VAAL CORRUPT (M09)</button>
            <button id="btn-insp-salvage" style="padding:4px 8px;font-size:0.72rem;">\u{1F52E} SALVAGE (+${selItem.tier * 6})</button>
            <button id="btn-insp-sell" class="btn-gold" style="padding:4px 8px;font-size:0.72rem;">\u{1FA99} SELL</button>
          </div>
        `;
        document.getElementById('btn-insp-vaal').addEventListener('click', () => VB.Forge.vaalCorruptSelected());
        document.getElementById('btn-insp-salvage').addEventListener('click', () => VB.Forge.salvageSelected());
        document.getElementById('btn-insp-sell').addEventListener('click', () => VB.Forge.sellSelected());
      }
    },

    renderIdols() {
      const g = VB.Game;
      const grid = document.getElementById('idol-grid');
      document.getElementById('ui-idol-slots').textContent = `${g.equippedIdols.length}/3`;
      grid.innerHTML = '';

      IDOLS.forEach((id) => {
        const owned = g.ownedIdols.includes(id.id);
        const eq = g.equippedIdols.includes(id.id);
        const el = document.createElement('div');
        el.className = `idol-card ${eq ? 'equipped' : ''} ${owned ? '' : 'locked'}`;
        el.innerHTML = `
          <div class="row-between">
            <strong>${id.name}</strong>
            <span style="color:${eq ? '#c084fc' : owned ? '#34d399' : '#fbbf24'};font-weight:800;">
              ${eq ? 'EQUIPPED' : owned ? 'EQUIP' : `\u{1F52E} ${id.cost}`}
            </span>
          </div>
          <div style="color:var(--muted);font-size:0.68rem;">${id.desc}</div>
        `;
        el.addEventListener('click', () => VB.Meta.clickIdol(id.id));
        grid.appendChild(el);
      });
    },

    renderAlbum() {
      const g = VB.Game;
      const grid = document.getElementById('album-grid');
      const count = g.album.filter(Boolean).length;
      document.getElementById('ui-album-count').textContent = `${count}/12`;
      grid.innerHTML = '';

      STICKERS.forEach((s, i) => {
        const el = document.createElement('div');
        el.className = `sticker ${g.album[i] ? 'owned' : ''}`;
        el.innerHTML = `<div style="font-size:1rem;">${s.split(' ')[0]}</div><div>${s.split(' ').slice(1).join(' ')}</div>`;
        grid.appendChild(el);
      });
    },

    renderAll() {
      const g = VB.Game;
      document.getElementById('ui-gold').textContent = g.gold.toLocaleString();
      document.getElementById('ui-shards').textContent = g.shards.toLocaleString();
      document.getElementById('ui-dice').textContent = g.dice;
      document.getElementById('ui-max-dice').textContent = g.maxDice;
      document.getElementById('ui-keys').textContent = g.keys;
      document.getElementById('ui-favor').textContent = VB.State.getFavorMult().toFixed(2) + 'x';
      document.getElementById('ui-streak').textContent = `\u{1F525} Streak: ${g.streak}`;

      document.getElementById('ui-pass-lvl').textContent = g.passLvl;
      document.getElementById('ui-pass-next').textContent = `${g.passXp}/${g.passGoal} XP \u2022 +1\u{1F5DD}\uFE0F & +500g`;
      document.getElementById('bar-pass').style.width = `${Math.min(100, (g.passXp / g.passGoal) * 100)}%`;

      document.getElementById('ui-pity-txt').textContent =
        `${g.pity} / ${g.hardPity}${g.guaranteeNextFeatured ? ' (GUARANTEED T6+!)' : ''}`;
      document.getElementById('bar-pity').style.width = `${Math.min(100, (g.pity / g.hardPity) * 100)}%`;

      document.getElementById('bar-piggy').style.width = `${Math.min(100, (g.piggy / g.piggyCap) * 100)}%`;
      document.getElementById('ui-piggy-sub').textContent =
        `Unlocks at ${g.piggyCap.toLocaleString()}g \u2022 Skims Taxes & Bonus Gold`;
      document.getElementById('btn-piggy').textContent = g.piggy >= g.piggyCap
        ? `\u{1F4A5} BREAK (${g.piggy.toLocaleString()}g!)`
        : `\u{1F512} ${g.piggy.toLocaleString()}/${g.piggyCap.toLocaleString()}g`;

      this.renderStakeControls();
      this.renderBoardPawn();
      this.renderAltar();
      this.renderMergeGrid();
      this.renderIdols();
      this.renderAlbum();
    },

    bindEvents() {
      document.getElementById('btn-sound').addEventListener('click', () => VB.Audio.toggle());
      document.getElementById('btn-audit').addEventListener('click', () => this.openAuditModal());
      document.getElementById('btn-audit-close').addEventListener('click', () => this.closeModal('modal-audit'));
      document.getElementById('btn-prestige').addEventListener('click', () => VB.Meta.openPrestigeModal());
      document.getElementById('btn-cancel-prestige').addEventListener('click', () => this.closeModal('modal-prestige'));
      document.getElementById('btn-confirm-prestige').addEventListener('click', () => VB.Meta.confirmPrestige());
      document.getElementById('btn-reset-save').addEventListener('click', () => VB.State.resetSave());

      document.getElementById('btn-piggy').addEventListener('click', () => VB.Meta.crackPiggy());
      document.getElementById('btn-roll').addEventListener('click', () => VB.Board.rollBoard());
      document.getElementById('btn-pull10').addEventListener('click', () => VB.Board.batchPull10());
      document.getElementById('btn-loot-all').addEventListener('click', () => VB.Forge.collectAllDrops());
      document.getElementById('btn-buy-dice').addEventListener('click', () => VB.Meta.buyDice());
      document.getElementById('btn-tribute').addEventListener('click', () => VB.Meta.emergencyTribute());

      document.getElementById('btn-auto-merge').addEventListener('click', () => VB.Forge.autoMergeAll());
      document.getElementById('btn-salvage-low').addEventListener('click', () => VB.Forge.salvageLowTiers());

      document.getElementById('btn-chest-tap').addEventListener('click', () => VB.Board.tapChest());
      document.getElementById('btn-heist-close').addEventListener('click', () => VB.Board.closeHeistModal());
      document.getElementById('btn-batch-collect').addEventListener('click', () => VB.Board.closeBatchAndCollect());

      document.querySelectorAll('#stake-group .stake-btn').forEach((btn) => {
        btn.addEventListener('click', () => VB.Board.setStake(Number(btn.dataset.stake)));
      });
    },

    startTimers() {
      setInterval(() => {
        const flashPanel = document.getElementById('panel-flash');
        const flashTxt = document.getElementById('ui-flash-txt');
        if (VB.State.isFlashActive()) {
          const secs = Math.ceil((VB.Game.flashUntil - Date.now()) / 1000);
          flashPanel.classList.add('flash-active');
          flashTxt.style.color = '#fbbf24';
          flashTxt.textContent = `\u26A1 FLASH SURGE ACTIVE: 2x YIELD & 1.5x LUCK (${secs}s)`;
        } else {
          flashPanel.classList.remove('flash-active');
          flashTxt.style.color = 'var(--muted)';
          flashTxt.textContent = 'Flash Window (M27): Dormant \u2014 land on Surge!';
        }
      }, 250);

      setInterval(() => {
        if (VB.Game.dice < VB.Game.maxDice) {
          VB.Game.dice++;
          document.getElementById('ui-dice').textContent = VB.Game.dice;
          VB.State.save();
        }
      }, DICE_REGEN_MS);
    },

    boot() {
      const loaded = VB.State.load();
      VB.FX.init();
      this.initBoardDOM();
      this.bindEvents();
      this.renderAll();
      this.startTimers();
      if (loaded) {
        this.setTicker('Loaded saved Exile run. Ready to roll & juice!');
      }
    }
  };

  document.addEventListener('DOMContentLoaded', () => VB.UI.boot());
})(window.VB);