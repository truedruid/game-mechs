window.VB = window.VB || {};

window.VB.Config = {
  SAVE_KEY: 'vaultbreaker_exalted_save_v1',
  DICE_REGEN_MS: 4000,
  FLASH_DURATION_MS: 35000,

  TIERS: [
    null,
    { tier: 1, name: 'Iron Shard',   icon: '\u{1FAA8}', color: '#94a3b8', baseVal: 60,    weight: 44 },
    { tier: 2, name: 'Jade Sigil',   icon: '\u{1F340}', color: '#34d399', baseVal: 150,   weight: 27 },
    { tier: 3, name: 'Chaos Orb',    icon: '\u{1F300}', color: '#38bdf8', baseVal: 380,   weight: 16 },
    { tier: 4, name: 'Void Prism',   icon: '\u{1F52E}', color: '#a855f7', baseVal: 950,   weight: 8.5 },
    { tier: 5, name: 'Exalted Orb',  icon: '\u{1F31F}', color: '#f59e0b', baseVal: 2600,  weight: 3.4 },
    { tier: 6, name: 'Divine Crown', icon: '\u{1F451}', color: '#ef4444', baseVal: 7200,  weight: 0.9 },
    { tier: 7, name: 'MIRROR',       icon: '\u{1FA9E}', color: '#f472b6', baseVal: 22000, weight: 0.2 }
  ],

  AFFIXES: ['of Radiance', 'of Greed', 'of Fury', 'of Eternity', 'of the Vaal', 'of Miracles'],

  BOARD_TILES: [
    { id: 0,  gridRC: [1, 1], type: 'vault', icon: '\u{1F3DB}\uFE0F', name: 'EXALT VAULT',  sub: '2x Beam Drop' },
    { id: 1,  gridRC: [1, 2], type: 'gold',  icon: '\u{1FA99}',       name: 'TREASURY',     sub: '+190g \u00D7 Stake' },
    { id: 2,  gridRC: [1, 3], type: 'chest', icon: '\u{1F9F0}',       name: 'RUNIC CHEST',  sub: '4-Tap Upgrade' },
    { id: 3,  gridRC: [1, 4], type: 'tax',   icon: '\u{1F437}',       name: 'PIGGY TAX',    sub: 'Feeds Bank' },
    { id: 4,  gridRC: [1, 5], type: 'heist', icon: '\u{1F575}\uFE0F', name: 'HEIST RAID',   sub: '3-Door Pick' },
    { id: 5,  gridRC: [2, 5], type: 'gold',  icon: '\u{1F48E}',       name: 'GEM VEIN',     sub: '+260g \u00D7 Stake' },
    { id: 6,  gridRC: [3, 5], type: 'surge', icon: '\u26A1',          name: 'FLASH SURGE',  sub: '2x Window' },
    { id: 7,  gridRC: [4, 5], type: 'chest', icon: '\u{1F9F0}',       name: 'RUNIC CHEST',  sub: '4-Tap Upgrade' },
    { id: 8,  gridRC: [5, 5], type: 'vault', icon: '\u{1F525}',       name: 'DIVINE ALTAR', sub: 'Rare+ Drop' },
    { id: 9,  gridRC: [5, 4], type: 'gold',  icon: '\u{1FA99}',       name: 'MINT',         sub: '+190g \u00D7 Stake' },
    { id: 10, gridRC: [5, 3], type: 'heist', icon: '\u2694\uFE0F',    name: 'AMBUSH RAID',  sub: '3-Door Pick' },
    { id: 11, gridRC: [5, 2], type: 'tax',   icon: '\u{1F437}',       name: 'TITHE',        sub: 'Feeds Bank' },
    { id: 12, gridRC: [5, 1], type: 'chest', icon: '\u{1F9F0}',       name: 'RUNIC CHEST',  sub: '4-Tap Upgrade' },
    { id: 13, gridRC: [4, 1], type: 'gold',  icon: '\u{1F4B0}',       name: 'BOUNTY',       sub: '+300g \u00D7 Stake' },
    { id: 14, gridRC: [3, 1], type: 'surge', icon: '\u{1F525}',       name: 'OVERDRIVE',    sub: '2x Window' },
    { id: 15, gridRC: [2, 1], type: 'gold',  icon: '\u{1F52E}',       name: 'SHARD RIFT',   sub: '+12 Shards \u00D7 Stake' }
  ],

  IDOLS: [
    { id: 'greed',  name: 'Idol of Greed',      cost: 25, desc: '+60% Board Gold & Piggy skim',           hook: 'afterRoll' },
    { id: 'chroma', name: 'Idol of Chromatics', cost: 35, desc: '+25% Chest Tap-Upgrade chance (M25)',    hook: 'beforeRoll' },
    { id: 'echo',   name: 'Idol of Echoes',     cost: 50, desc: '28% chance drops echo a 2nd Beam!',      hook: 'afterRoll' },
    { id: 'vaal',   name: 'Idol of the Vaal',   cost: 45, desc: 'M09 Corruptions never Brick; +Shards',   hook: 'beforeRoll' },
    { id: 'pity',   name: 'Idol of Mercy',      cost: 40, desc: 'Soft Pity begins 4 rolls earlier (M02)', hook: 'beforeRoll' },
    { id: 'prism',  name: 'Idol of Prisms',     cost: 65, desc: '2x Weight on Tier 4\u20137 Loot Beams!',  hook: 'beforeRoll' }
  ],

  STICKERS: [
    '\u{1F5E1}\uFE0F Mirror Blade', '\u{1F6E1}\uFE0F Aegis Dawn', '\u{1F451} Crown of Kings', '\u{1F48D} Ring of Kalandra',
    '\u{1F56F}\uFE0F Eternal Flame', '\u{1F4DC} Atlas Scroll', '\u{1F48E} Heart of Gold', '\u26A1 Storm Herald',
    '\u{1F525} Vaal Aspect', '\u{1F319} Lunar Relic', '\u{1F409} Wyrm Signet', '\u{1FA9E} Astral Shard'
  ]
};