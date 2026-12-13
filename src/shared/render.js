// src/render.js — SpriteAtlas, floor blitting, VFX state, and Canvas 2D renderers

import {
  BIOME_TINTS,
  THEME_PALETTES,
  TILE,
  getCreatureAllTraits,
  getCreatureAuraLevel,
  shadeHex
} from "./data.js";

export const SpriteAtlas = (() => {
  const cache = new Map();
  const S = 16;

  const BODY_TEMPLATES = {
    Newt:       [".......",".......","...22..","..2115.","..1111.",".31111.",".31221.","..1111.","..3113.","..3.3..",".3...3.",".......",".......","......."],
    Boar:       [".......",".......","..21...",".21115.",".11111.",".12211.",".31111.",".31113.","..3.3..","..3.3..",".......",".......",".......","......."],
    Mite:       [".......",".......","...2...","..215..",".31111.",".12121.",".31111.",".3.313.","3..3.3.",".......",".......",".......",".......","......."],
    Yeti:       [".......","..22...",".2111..",".15111.",".11111.",".12211.",".31113.",".31113.","..3.3..","..3.3..",".......",".......",".......","......."],
    Spark:      [".......","....2..","...22..","..215..","..111..",".31211.","..111..","...31..","...3...",".......",".......",".......",".......","......."],
    Leech:      [".......",".......","...22..","3.215..","33111..",".31211.","..111..","..313..","...3...",".......",".......",".......",".......","......."],
    EnemyBat:   [".......","3.....3","31...13","3112113",".31513.","..111..","..3.3..",".......",".......",".......",".......",".......",".......","......."],
    EnemyElite: ["..4.4..","..414..",".21112.",".15151.",".11211.","3111113","3131313","..3.3..",".3...3.",".......",".......",".......",".......","......."],
    EnemyBoss:  ["4..4..4","4.222.4",".21112.","1151511","1112111","3111113","3131313",".31113.",".3...3.","3.....3",".......",".......",".......","......."],
    Pylon:      [".......","...4...","..424..","..212..","..151..","..121..","..313..","...3...",".......",".......",".......",".......",".......","......."]
  };

  function mirrorHalf16(tpl) {
    return ["........", ...tpl.map(r => "." + r), "........"].map(row => {
      const l = row.split("");
      return [...l, ...[...l].reverse()];
    });
  }

  function setPx(grid, x, y, ch) {
    if (y >= 0 && y < S && x >= 0 && x < S) grid[y][x] = ch;
  }

  function buildFromGrid(grid, palette) {
    const out = grid.map(r => [...r]);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (grid[y][x] !== ".") continue;
        if (
          (y > 0 && grid[y - 1][x] !== ".") ||
          (y < S - 1 && grid[y + 1][x] !== ".") ||
          (x > 0 && grid[y][x - 1] !== ".") ||
          (x < S - 1 && grid[y][x + 1] !== ".")
        ) {
          out[y][x] = "O";
        }
      }
    }
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const g = c.getContext("2d");

    const w = document.createElement("canvas");
    w.width = S;
    w.height = S;
    const wg = w.getContext("2d");

    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const ch = out[y][x];
        if (ch === ".") continue;
        g.fillStyle = palette[ch] || "#fff";
        g.fillRect(x, y, 1, 1);
        if (ch !== "O") {
          wg.fillStyle = "#fff";
          wg.fillRect(x, y, 1, 1);
        }
      }
    }
    return { canvas: c, whiteCanvas: w, dataUrl: c.toDataURL() };
  }

  function applyLineageAndMutations(grid, parts, traitIds, pal) {
    if (parts.includes("Leech") || parts.includes("Spark") || parts.length >= 2) {
      setPx(grid, 1, 4, "W"); setPx(grid, 14, 4, "W");
      setPx(grid, 2, 5, "W"); setPx(grid, 13, 5, "W");
      setPx(grid, 1, 6, "3"); setPx(grid, 14, 6, "3");
      pal.W = shadeHex(pal["1"], 1.35);
    }
    if (parts.includes("Newt") || parts.includes("Boar") || parts.length >= 3) {
      setPx(grid, 7, 2, "2"); setPx(grid, 8, 2, "2");
      setPx(grid, 3, 11, "3"); setPx(grid, 12, 11, "3");
    }
    if (parts.length >= 3 || traitIds.length >= 3) {
      setPx(grid, 6, 1, "4"); setPx(grid, 9, 1, "4");
      setPx(grid, 7, 0, "4"); setPx(grid, 8, 0, "4");
    }
    for (const tId of traitIds) {
      if (tId === "PYRO_CHAIN") {
        setPx(grid, 5, 2, "F"); setPx(grid, 10, 2, "F"); setPx(grid, 4, 3, "F"); setPx(grid, 11, 3, "F");
        pal.F = "#ff9f1c";
      } else if (tId === "VERDANT_BOUNTY") {
        setPx(grid, 6, 2, "N"); setPx(grid, 9, 2, "N"); setPx(grid, 5, 1, "N"); setPx(grid, 10, 1, "N");
        pal.N = "#4ade80";
      } else if (tId === "FROST_AEGIS") {
        setPx(grid, 2, 4, "I"); setPx(grid, 13, 4, "I"); setPx(grid, 1, 5, "I"); setPx(grid, 14, 5, "I");
        pal.I = "#7dd3fc";
      } else if (tId === "THUNDER_ARC") {
        setPx(grid, 2, 3, "L"); setPx(grid, 13, 3, "L"); setPx(grid, 1, 6, "L"); setPx(grid, 14, 6, "L");
        pal.L = "#fde047";
      } else if (tId === "BLOOD_SYPHON") {
        setPx(grid, 5, 7, "B"); setPx(grid, 10, 7, "B"); setPx(grid, 3, 4, "B"); setPx(grid, 12, 4, "B");
        pal.B = "#fb7185";
      } else if (tId === "OVERCLOCK_HAULER") {
        setPx(grid, 4, 11, "M"); setPx(grid, 11, 11, "M"); setPx(grid, 3, 10, "M"); setPx(grid, 12, 10, "M");
        pal.M = "#38bdf8";
      } else if (tId === "ECHO_WEAVER") {
        setPx(grid, 7, 1, "E"); setPx(grid, 8, 1, "E");
        pal.E = "#e879f9";
      }
    }
  }

  return {
    getCreatureSprite(species, traits, baseColor) {
      const key = `${species}|${traits.join(",")}|${baseColor}`;
      if (cache.has(key)) return cache.get(key);
      const parts = species.split("×");
      const grid = mirrorHalf16(BODY_TEMPLATES[parts[0]] || BODY_TEMPLATES.Newt);
      if (parts.length > 1) {
        const sec = mirrorHalf16(BODY_TEMPLATES[parts[1]] || BODY_TEMPLATES.Boar);
        for (let y = 4; y < 10; y++) {
          for (let x = 6; x < 10; x++) {
            if (grid[y][x] === "1" && sec[y][x] === "2") grid[y][x] = "2";
          }
        }
      }
      const pal = {
        "1": baseColor,
        "2": shadeHex(baseColor, 1.3),
        "3": shadeHex(baseColor, 0.65),
        "4": "#ffd33d",
        "5": "#ffffff",
        "O": "#0b0e14"
      };
      applyLineageAndMutations(grid, parts, traits, pal);
      const spr = buildFromGrid(grid, pal);
      cache.set(key, spr);
      return spr;
    },
    getStaticSprite(type, baseColor) {
      const key = `S|${type}|${baseColor}`;
      if (cache.has(key)) return cache.get(key);
      const pal = {
        "1": baseColor,
        "2": shadeHex(baseColor, 1.28),
        "3": shadeHex(baseColor, 0.62),
        "4": "#ffd33d",
        "5": "#fff3b0",
        "O": "#090b10"
      };
      const spr = buildFromGrid(mirrorHalf16(BODY_TEMPLATES[type] || BODY_TEMPLATES.EnemyBat), pal);
      cache.set(key, spr);
      return spr;
    }
  };
})();

const floorBufferCache = new WeakMap();

export function renderFloorGrid(floor, ctx, t) {
  let buf = floorBufferCache.get(floor);
  if (!buf) {
    const c = document.createElement("canvas");
    c.width = floor.cols;
    c.height = floor.rows;
    buf = { canvas: c, ctx: c.getContext("2d") };
    floorBufferCache.set(floor, buf);
  }

  const img = buf.ctx.createImageData(floor.cols, floor.rows);
  const data = img.data;
  for (let i = 0; i < floor.material.length; i++) {
    const p = i * 4;
    const mat = floor.material[i];
    const gx = i % floor.cols;
    const gy = (i / floor.cols) | 0;
    if (mat === "none") {
      if (floor.scorch[i] > 0.02) {
        data[p] = 16;
        data[p + 1] = 13;
        data[p + 2] = 15;
        data[p + 3] = Math.min(140, (floor.scorch[i] * 110) | 0);
      }
      continue;
    }
    if (mat === "water") {
      const sh = Math.sin(gx * 0.45 + gy * 0.35 + t * 4.5) * 18;
      if (floor.shockTimer[i] > 0) {
        data[p] = 190;
        data[p + 1] = 244;
        data[p + 2] = 255;
        data[p + 3] = 235;
      } else {
        data[p] = 24;
        data[p + 1] = Math.min(255, 160 + sh);
        data[p + 2] = Math.min(255, 235 + sh);
        data[p + 3] = 180;
      }
    } else if (mat === "oil") {
      const sh = Math.sin(gx * 0.6 - gy * 0.5 + t * 2.2) * 14;
      data[p] = 56 + sh;
      data[p + 1] = 28 + sh * 0.5;
      data[p + 2] = 84 + sh * 1.3;
      data[p + 3] = 212;
    } else if (mat === "burning_oil") {
      const fl = Math.sin(gx * 1.3 + gy * 1.7 + t * 18) * 35;
      data[p] = 255;
      data[p + 1] = Math.max(70, Math.min(210, 128 + fl));
      data[p + 2] = 28;
      data[p + 3] = 235;
    }
  }
  buf.ctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buf.canvas, 0, 0, floor.cols, floor.rows, 0, 0, floor.cols * floor.cellSize, floor.rows * floor.cellSize);
  ctx.restore();
}

// Ephemeral Canvas VFX state
let floatTexts = [];
let shakeTimer = 0;
let shakeMag = 0;
const ambientSpores = Array.from({ length: 24 }, () => ({
  x: Math.random() * 720,
  y: Math.random() * 500,
  vx: (Math.random() - 0.5) * 14,
  vy: -6 - Math.random() * 10,
  s: 1.5 + Math.random() * 1.5
}));

export function spawnFloatText(x, y, text, color = "#fff") {
  floatTexts.push({ x, y, text, color, life: 0.9 });
}

export function triggerShake(dur = 0.12, mag = 4) {
  shakeTimer = Math.max(shakeTimer, dur);
  shakeMag = Math.max(shakeMag, mag);
}

export function tickRenderFx(dt) {
  if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
  for (const sp of ambientSpores) {
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    if (sp.y < 0) {
      sp.y = 500;
      sp.x = Math.random() * 720;
    }
    if (sp.x < 0) sp.x = 720;
    if (sp.x > 720) sp.x = 0;
  }
  for (const ft of floatTexts) {
    ft.y -= 24 * dt;
    ft.life -= dt;
  }
  floatTexts = floatTexts.filter(f => f.life > 0);
}

export function applyScreenShake(ctx) {
  if (shakeTimer > 0) {
    ctx.translate((Math.random() - 0.5) * shakeMag * 2, (Math.random() - 0.5) * shakeMag * 2);
  }
}

export function drawUnitAura(ctx, cx, cy, creature, radius, animTime) {
  const lvl = getCreatureAuraLevel(creature);
  if (lvl <= 0) return;
  if (lvl >= 3) {
    ctx.strokeStyle = "rgba(255, 211, 61, 0.45)";
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 4 + Math.sin(animTime * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  const orbs = Math.min(4, lvl);
  const runeColors = ["#f97316", "#38bdf8", "#4ade80", "#ffd33d"];
  for (let i = 0; i < orbs; i++) {
    const a = animTime * 3.2 + i * ((Math.PI * 2) / orbs);
    const rx = cx + Math.cos(a) * (radius + 2);
    const ry = cy + Math.sin(a) * (radius + 2);
    ctx.fillStyle = "#090c10";
    ctx.fillRect(Math.round(rx - 3), Math.round(ry - 3), 6, 6);
    ctx.fillStyle = runeColors[i % runeColors.length];
    ctx.fillRect(Math.round(rx - 2), Math.round(ry - 2), 4, 4);
  }
}

export function drawPixelSprite(ctx, sprCanvas, cx, cy, size, facing = 1, bob = 0) {
  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy + bob));
  ctx.scale(facing, 1);
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath();
  ctx.ellipse(0, size * 0.42, size * 0.36, size * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(sprCanvas, Math.round(-size / 2), Math.round(-size / 2), size, size);
  ctx.restore();
}

export function drawJaggedLine(ctx, x1, y1, x2, y2, alpha) {
  const steps = 5;
  ctx.save();
  ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.55})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const pts = [];
  for (let s = 1; s < steps; s++) {
    const f = s / steps;
    const jx = x1 + (x2 - x1) * f + (Math.random() - 0.5) * 16;
    const jy = y1 + (y2 - y1) * f + (Math.random() - 0.5) * 16;
    pts.push({ x: jx, y: jy });
    ctx.lineTo(jx, jy);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(254, 240, 138, ${alpha})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (const pt of pts) ctx.lineTo(pt.x, pt.y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function drawHomestead(ctx, { currentTheme, isNight, homestead, raids, roster, animTime }) {
  const pal = THEME_PALETTES[currentTheme] || THEME_PALETTES.meadow;
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, 0, 720, 500);
  ctx.strokeStyle = pal.grid;
  for (let x = 0; x <= 720; x += TILE) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 480); ctx.stroke();
  }
  for (let y = 0; y <= 480; y += TILE) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(720, y); ctx.stroke();
  }

  ctx.fillStyle = pal.stock;
  ctx.fillRect(homestead.stockpilePos.x * TILE + 3, homestead.stockpilePos.y * TILE + 3, TILE - 6, TILE - 6);
  ctx.strokeStyle = "#7c3aed";
  ctx.strokeRect(homestead.stockpilePos.x * TILE + 3, homestead.stockpilePos.y * TILE + 3, TILE - 6, TILE - 6);
  ctx.fillStyle = currentTheme === "dark" ? "#d2a8ff" : "#4c1d95";
  ctx.font = "bold 10px monospace";
  ctx.fillText("STOCK", homestead.stockpilePos.x * TILE + 8, homestead.stockpilePos.y * TILE + 27);

  const icons = { BRAZIER: "🔥", ICE_CHEST: "❄️", INCUBATOR: "🥚", REFINERY: "⚒️", GUARD_POST: "🛡️", WELL: "⛲", WALL: "🧱", GATE: "🚪" };
  for (const s of homestead.structures) {
    const px = s.x * TILE;
    const py = s.y * TILE;
    ctx.fillStyle =
      s.type === "BRAZIER" ? "#7c2d12" :
      s.type === "ICE_CHEST" ? "#0c4a6e" :
      s.type === "REFINERY" ? "#451a03" :
      s.type === "GUARD_POST" ? "#4c0519" :
      s.type === "WELL" ? "#1d4ed8" :
      s.type === "WALL" ? "#475569" :
      s.type === "GATE" ? "#78350f" : "#334155";
    ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
    ctx.font = "18px sans-serif";
    ctx.fillText(icons[s.type] || "■", px + 13, py + 31);

    if ((s.type === "WALL" || s.type === "GATE") && s.hp < (s.maxHp || 80)) {
      ctx.fillStyle = "#090c10";
      ctx.fillRect(px + 6, py + 2, TILE - 12, 4);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(px + 6, py + 2, (TILE - 12) * Math.max(0, s.hp / 80), 4);
    }
    if (s.type === "REFINERY") {
      const cj = homestead.jobs.find(j => j.type === "CRAFTING" && j.pos.x === s.x && j.pos.y === s.y);
      if (cj) {
        ctx.fillStyle = "#090c10";
        ctx.fillRect(px + 6, py + 38, TILE - 12, 5);
        ctx.fillStyle = "#ffd33d";
        ctx.fillRect(px + 6, py + 38, (TILE - 12) * (cj.progress / 100), 5);
      }
    }
  }

  for (const egg of homestead.eggs) {
    ctx.strokeStyle = egg.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(egg.pos.x * TILE + 24, egg.pos.y * TILE + 24, 17, -Math.PI / 2, -Math.PI / 2 + (egg.progress / 100) * Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  for (const p of homestead.plots) {
    ctx.fillStyle = p.water > 25 ? pal.plotWet : pal.plotDry;
    ctx.fillRect(p.x * TILE + 3, p.y * TILE + 3, TILE - 6, TILE - 6);
    ctx.fillStyle = p.state === "RIPE" ? (p.cropType === "ember_berry" ? "#f97316" : "#22c55e") : "#84cc16";
    const r = 4 + (p.growth / 100) * 10;
    ctx.fillRect(p.x * TILE + 24 - r, p.y * TILE + 24 - r, r * 2, r * 2);
    if (p.state === "RIPE") {
      ctx.strokeStyle = "#fff";
      ctx.strokeRect(p.x * TILE + 24 - r, p.y * TILE + 24 - r, r * 2, r * 2);
    }
  }

  for (const d of homestead.droppedItems) {
    ctx.fillStyle = d.cropType === "monster_compost" ? "#78716c" : d.cropType === "ember_berry" ? "#f97316" : "#22c55e";
    ctx.fillRect(d.pos.x * TILE + 18, d.pos.y * TILE + 18, 12, 12);
    ctx.strokeStyle = "#0b0e14";
    ctx.strokeRect(d.pos.x * TILE + 18, d.pos.y * TILE + 18, 12, 12);
  }

  for (const r of raids.raiders) {
    const spr = SpriteAtlas.getStaticSprite("EnemyBat", "#ef4444");
    drawPixelSprite(ctx, r.flashTimer > 0 ? spr.whiteCanvas : spr.canvas, r.pos.x * TILE + 24, r.pos.y * TILE + 24, 32, -1, Math.sin(animTime * 12) * 2);
  }

  for (const c of roster) {
    if (c.deployment !== "HOMESTEAD") continue;
    const spr = SpriteAtlas.getCreatureSprite(c.species, getCreatureAllTraits(c), c.color);
    const bob = c.resting ? 0 : Math.sin(animTime * 9 + c.pos.x) * 1.8;
    const cx = c.pos.x * TILE + 24;
    const cy = c.pos.y * TILE + 24;
    drawUnitAura(ctx, cx, cy, c, 18, animTime);
    drawPixelSprite(ctx, spr.canvas, cx, cy, 36, c.facing || 1, bob);
    ctx.fillStyle = currentTheme === "dark" ? "#fff" : "#0f172a";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(c.fightingRaid ? "⚔️" : c.resting ? "💤" : c.treatTimer > 0 ? "🍎" : c.currentJob ? c.currentJob.type[0] : "", cx, cy - 20);
    ctx.fillText(c.name.slice(0, 8), cx, cy + 26);
    ctx.textAlign = "left";
  }

  if (isNight) {
    ctx.fillStyle = "rgba(10, 18, 42, 0.28)";
    ctx.fillRect(0, 0, 720, 500);
    for (const s of homestead.structures) {
      if (s.type === "BRAZIER" || s.type === "INCUBATOR") {
        const lx = s.x * TILE + 24;
        const ly = s.y * TILE + 24;
        const grad = ctx.createRadialGradient(lx, ly, 6, lx, ly, 76);
        grad.addColorStop(0, "rgba(255, 170, 60, 0.35)");
        grad.addColorStop(1, "rgba(255, 170, 60, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly, 76, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.fillStyle = currentTheme === "dark" || isNight ? "rgba(255,180,80,0.45)" : "rgba(255,255,255,0.5)";
  for (const sp of ambientSpores) ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.s, sp.s);

  for (const ft of floatTexts) {
    ctx.fillStyle = "#090c10";
    ctx.font = "bold 11px monospace";
    ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
}

export function drawRealm(ctx, { combat, animTime, hoverPos, manualAimMode, mouseDown }) {
  const bt = BIOME_TINTS[combat.node.biome] || { a: "#304738", b: "#36503f", spore: "#4ade80" };
  const TS = 40;
  for (let y = 0; y < 500; y += TS) {
    for (let x = 0; x < 720; x += TS) {
      ctx.fillStyle = ((x / TS + y / TS) % 2 === 0) ? bt.a : bt.b;
      ctx.fillRect(x, y, TS, TS);
    }
  }

  renderFloorGrid(combat.floor, ctx, animTime);

  ctx.fillStyle = bt.spore;
  ctx.globalAlpha = 0.28;
  for (const sp of ambientSpores) ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.s, sp.s);
  ctx.globalAlpha = 1;

  const p = combat.run.player;

  for (const sh of combat.shrines) {
    ctx.strokeStyle = sh.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sh.pos.x, sh.pos.y, sh.radius, 0, Math.PI * 2);
    ctx.stroke();
    if (sh.progress > 0) {
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.arc(sh.pos.x, sh.pos.y, sh.radius * (sh.progress / 2.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 1;
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(sh.icon, sh.pos.x, sh.pos.y + 5);
    ctx.fillStyle = sh.color;
    ctx.font = "bold 10px monospace";
    ctx.fillText(sh.name, sh.pos.x, sh.pos.y - sh.radius - 6);
    ctx.textAlign = "left";
  }

  if (combat.run.portalPos) {
    const pp = combat.run.portalPos;
    const pulse = 20 + Math.sin(animTime * 6) * 4;
    ctx.strokeStyle = "#d2a8ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(168,85,247,0.3)";
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, pulse - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText("PORTAL (+25%)", pp.x, pp.y - 26);
    ctx.textAlign = "left";
  }

  for (const i of combat.pickups) {
    if (i.kind === "GEAR") {
      const grad = ctx.createLinearGradient(i.pos.x, i.pos.y - 62, i.pos.x, i.pos.y);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, i.item.beamColor);
      ctx.fillStyle = grad;
      ctx.fillRect(i.pos.x - 4, i.pos.y - 62, 8, 62);
      ctx.fillStyle = i.item.beamColor;
      ctx.fillRect(i.pos.x - 5, i.pos.y - 5, 10, 10);
      ctx.strokeStyle = "#090c10";
      ctx.strokeRect(i.pos.x - 5, i.pos.y - 5, 10, 10);
    } else if (i.kind === "EGG") {
      ctx.fillStyle = i.egg.color;
      ctx.beginPath();
      ctx.ellipse(i.pos.x, i.pos.y, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    } else if (i.kind === "XP") {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(i.pos.x, i.pos.y - 5);
      ctx.lineTo(i.pos.x + 4, i.pos.y);
      ctx.lineTo(i.pos.x, i.pos.y + 5);
      ctx.lineTo(i.pos.x - 4, i.pos.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0b0e14";
      ctx.stroke();
    } else {
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(i.pos.x - 4, i.pos.y - 4, 8, 8);
      ctx.strokeStyle = "#0b0e14";
      ctx.strokeRect(i.pos.x - 4, i.pos.y - 4, 8, 8);
    }
  }

  for (const pt of combat.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life * 3.5);
    ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - 2), 4, 4);
  }
  ctx.globalAlpha = 1;

  for (const e of combat.enemies) {
    if (e.isBoss && e.novaCharge > 0) {
      ctx.strokeStyle = "rgba(248,81,73,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.pos.x, e.pos.y, 105, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = "rgba(248,81,73,0.2)";
      ctx.beginPath();
      ctx.arc(e.pos.x, e.pos.y, 105 * (1 - e.novaCharge / 1.35), 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.isPylon && e.bossRef) {
      ctx.strokeStyle = "rgba(210,168,255,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.pos.x, e.pos.y);
      ctx.lineTo(e.bossRef.pos.x, e.bossRef.pos.y);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    if (e.wetTimer > 0) {
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(e.pos.x, e.pos.y + 4, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    } else if (e.oiledTimer > 0) {
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(e.pos.x, e.pos.y + 4, e.radius + 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    const type = e.isPylon ? "Pylon" : e.isBoss ? "EnemyBoss" : e.isElite ? "EnemyElite" : "EnemyBat";
    const col =
      e.chillTimer > 0 ? "#60a5fa" :
      e.burnTimer > 0 ? "#fb923c" :
      e.isPylon ? "#d2a8ff" :
      e.isWild ? "#38bdf8" :
      e.isBoss ? (e.phase2 ? "#f43f5e" : "#facc15") :
      e.isElite ? "#c084fc" : "#ef4444";

    const spr = SpriteAtlas.getStaticSprite(type, col);
    const sz = e.isBoss ? 56 : e.isElite ? 38 : 28;
    drawPixelSprite(
      ctx,
      e.flashTimer > 0 ? spr.whiteCanvas : spr.canvas,
      e.pos.x,
      e.pos.y,
      sz,
      e.facing || 1,
      e.stunTimer > 0 ? 0 : Math.sin(animTime * 11 + e.pos.x * 0.05) * 1.8
    );

    if (e.burnTimer > 0) {
      ctx.fillStyle = "rgba(249,115,22,0.34)";
      ctx.beginPath();
      ctx.arc(e.pos.x, e.pos.y, e.radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.stunTimer > 0) {
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.pos.x, e.pos.y - e.radius - 7, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    if (e.isElite || e.isBoss || e.isWild || e.isPylon) {
      ctx.fillStyle = "#090c10";
      ctx.fillRect(e.pos.x - 16, e.pos.y - sz * 0.56, 32, 4);
      ctx.fillStyle = e.isWild ? "#38bdf8" : e.isBoss ? "#facc15" : "#d2a8ff";
      ctx.fillRect(e.pos.x - 16, e.pos.y - sz * 0.56, 32 * Math.max(0, e.hp / e.maxHp), 4);
    }
    if (e.isWild && (e.hp / e.maxHp) <= 0.65) {
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText("E: SNARE!", e.pos.x, e.pos.y - 22 + Math.sin(animTime * 10) * 2);
      ctx.textAlign = "left";
    }
  }

  for (const pr of combat.projectiles) {
    ctx.save();
    ctx.translate(pr.pos.x, pr.pos.y);
    ctx.rotate(Math.atan2(pr.vy, pr.vx));
    if (pr.shape === "ARROW_FIRE") {
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(4, -3.5);
      ctx.lineTo(4, 3.5);
      ctx.closePath();
      ctx.fill();
    } else if (pr.shape === "BOLT") {
      ctx.fillStyle = "#0b0e14";
      ctx.fillRect(-7, -3, 14, 6);
      ctx.fillStyle = pr.color;
      ctx.fillRect(-6, -2, 12, 4);
    } else {
      ctx.fillStyle = "#0b0e14";
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = pr.color;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, -2, 3, 4);
    }
    ctx.restore();
  }

  for (const a of p.allies) {
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.moveTo(p.pos.x, p.pos.y);
    ctx.lineTo(a.pos.x, a.pos.y);
    ctx.stroke();
    drawUnitAura(ctx, a.pos.x, a.pos.y, a, 15, animTime);
    const spr = SpriteAtlas.getCreatureSprite(a.species, getCreatureAllTraits(a), a.color);
    drawPixelSprite(ctx, spr.canvas, a.pos.x, a.pos.y, 32, a.facing || 1, Math.sin(animTime * 10 + a.pos.x) * 2);
  }

  if (p.mount) {
    drawUnitAura(ctx, p.pos.x, p.pos.y, p.mount, 23, animTime);
    const spr = SpriteAtlas.getCreatureSprite(p.mount.species, getCreatureAllTraits(p.mount), p.mount.color);
    drawPixelSprite(ctx, spr.canvas, p.pos.x, p.pos.y, 44, p.facing || 1, Math.sin(animTime * 12) * 2);
  } else {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const arc of combat.lightningArcs) {
    const alpha = Math.max(0, arc.life / arc.maxLife);
    for (const seg of arc.segments) drawJaggedLine(ctx, seg.x1, seg.y1, seg.x2, seg.y2, alpha);
  }
  for (const sr of combat.shockRings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sr.life / sr.maxLife);
    ctx.strokeStyle = sr.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sr.x, sr.y, sr.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (hoverPos) {
    const toolCols = { water: "#38bdf8", oil: "#a855f7", fire: "#f97316", shock: "#facc15" };
    ctx.strokeStyle = toolCols[combat.activeElemTool] || "#ffd33d";
    ctx.beginPath();
    ctx.arc(hoverPos.x, hoverPos.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    if (manualAimMode || mouseDown) {
      ctx.strokeStyle = "#ffd33d";
      ctx.beginPath();
      ctx.moveTo(hoverPos.x - 16, hoverPos.y);
      ctx.lineTo(hoverPos.x + 16, hoverPos.y);
      ctx.moveTo(hoverPos.x, hoverPos.y - 16);
      ctx.lineTo(hoverPos.x, hoverPos.y + 16);
      ctx.stroke();
    }
  }

  for (const f of combat.fx) {
    if (f.kind === "RING") {
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    } else if (f.kind === "LINE") {
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.lineWidth = 1;
    } else {
      ctx.fillStyle = "#090c10";
      ctx.font = "bold 12px monospace";
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
  }

  const activeBoss = combat.enemies.find(e => e.isBoss && e.hp > 0);
  if (activeBoss) {
    const shielded = combat.enemies.some(x => x.isPylon && x.bossRef === activeBoss && x.hp > 0);
    ctx.fillStyle = "rgba(9,12,16,0.85)";
    ctx.fillRect(210, 36, 300, 16);
    ctx.fillStyle = activeBoss.phase2 ? "#f43f5e" : "#facc15";
    ctx.fillRect(212, 38, 296 * Math.max(0, activeBoss.hp / activeBoss.maxHp), 12);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      `${activeBoss.isEndless ? "NETHER OVERLORD" : "REALM OVERLORD"}${shielded ? " 🛡️ SHIELDED" : activeBoss.phase2 ? " 🔥 PHASE 2" : ""}`,
      360,
      47
    );
    ctx.textAlign = "left";
  }

  if (combat.run.bossDefeated && !activeBoss) {
    ctx.fillStyle = "rgba(9,12,16,0.75)";
    ctx.fillRect(190, 36, 340, 18);
    ctx.fillStyle = "#d2a8ff";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`PORTAL OPEN (+25%) · Next Endless Overlord in ${Math.max(0, Math.ceil(combat.nextEndlessBossAt - combat.run.elapsed))}s`, 360, 49);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = "rgba(9,12,16,0.78)";
  ctx.fillRect(8, 8, 560, 22);
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = p.dashCd <= 0 ? "#38bdf8" : "#64748b";
  ctx.fillText(p.dashCd <= 0 ? "DASH[SPACE]" : `DASH:${p.dashCd.toFixed(1)}s`, 14, 23);
  ctx.fillStyle = p.burstCd <= 0 ? "#ffd33d" : "#64748b";
  ctx.fillText(p.burstCd <= 0 ? "BURST[Q]" : `BURST:${p.burstCd.toFixed(1)}s`, 104, 23);
  ctx.fillStyle = p.snareCd <= 0 ? "#4ade80" : "#64748b";
  ctx.fillText(p.snareCd <= 0 ? "SNARE[E]" : `SNARE:${p.snareCd.toFixed(1)}s`, 184, 23);

  const eCd = combat.elemCooldowns[combat.activeElemTool] || 0;
  ctx.fillStyle = eCd <= 0 ? "#e879f9" : "#64748b";
  ctx.fillText(eCd <= 0 ? `ELEM:${combat.activeElemTool.toUpperCase()}[1-4/RMB]` : `ELEM:${eCd.toFixed(1)}s`, 262, 23);

  const waveRem = Math.max(0, Math.ceil((combat.run.waveDuration || 24) - (combat.run.waveTimer || 0)));
  ctx.fillStyle = "#fde047";
  ctx.fillText(`W${combat.run.wave || 1}:${waveRem}s`, 470, 23);

  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(0, 491, 720, 9);
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(0, 491, 720 * (combat.run.xp / combat.run.nextLevelXp), 9);
}

export function drawHoverTooltip(ctx, canvas, { mode, hoverPos, roster, homestead, combat }) {
  if (!hoverPos) return;
  let tip = null;

  if (mode === "HOMESTEAD") {
    const gx = Math.floor(hoverPos.x / TILE);
    const gy = Math.floor(hoverPos.y / TILE);
    const pet = roster.find(
      c => c.deployment === "HOMESTEAD" && Math.hypot(c.pos.x + 0.5 - hoverPos.x / TILE, c.pos.y + 0.5 - hoverPos.y / TILE) < 0.45
    );
    const egg = homestead.eggs.find(e => e.pos.x === gx && e.pos.y === gy);
    const drop = homestead.droppedItems.find(d => Math.floor(d.pos.x) === gx && Math.floor(d.pos.y) === gy);
    const plot = homestead.plots.find(p => p.x === gx && p.y === gy);
    const st = homestead.structures.find(s => s.x === gx && s.y === gy);

    if (pet) {
      tip = `${pet.name} (Click ❤️ / 🍎 Treat) | Stm:${Math.round(pet.needs.stamina)}% | ${pet.fightingRaid ? "DEFENDING" : pet.currentJob ? pet.currentJob.type : "IDLE"}`;
    } else if (egg) {
      tip = `${egg.name} Egg (${egg.idealTemp}) — ${Math.round(egg.progress)}%`;
    } else if (drop) {
      tip = `${drop.cropType} (Fresh:${Math.round(drop.freshness ?? 100)}%)`;
    } else if (plot) {
      tip = `${plot.cropType} | Water:${Math.round(plot.water)}% | Growth:${Math.round(plot.growth)}%`;
    } else if (st) {
      tip = `${st.type}${st.hp ? ` (HP:${st.hp})` : ""}${st.type === "GATE" ? " — Pets pass, Raiders blocked" : ""}`;
    }
  } else if (combat) {
    const e = combat.enemies.find(
      x => (x.isElite || x.isWild || x.isPylon) && Math.hypot(x.pos.x - hoverPos.x, x.pos.y - hoverPos.y) <= x.radius + 10
    );
    if (e) {
      tip = e.isPylon
        ? `SHIELD PYLON HP:${Math.ceil(e.hp)}`
        : e.isWild
        ? `WILD ${e.wildTpl?.name} HP:${Math.ceil(e.hp)}/${e.maxHp} (<65% -> E: Snare)`
        : `${e.isBoss ? "OVERLORD" : "WARDEN"} HP:${Math.ceil(e.hp)} | ${(e.enemyTraits || []).map(t => t.label).join(",") || "Boss"}`;
    } else {
      const cell = combat.floor.sampleAt(hoverPos.x, hoverPos.y);
      if (cell.material !== "none") {
        tip = `Floor: ${cell.material.toUpperCase()}${cell.shockTimer > 0 ? " (ELECTRIFIED)" : ""}`;
      }
    }
  }

  if (!tip) return;
  ctx.font = "11px monospace";
  const w = ctx.measureText(tip).width + 12;
  const tx = Math.min(canvas.width - w - 6, hoverPos.x + 12);
  const ty = Math.max(20, hoverPos.y - 10);
  ctx.fillStyle = "rgba(13,16,21,0.92)";
  ctx.fillRect(tx, ty - 15, w, 20);
  ctx.strokeStyle = "#f0883e";
  ctx.strokeRect(tx, ty - 15, w, 20);
  ctx.fillStyle = "#e6edf3";
  ctx.fillText(tip, tx + 6, ty - 1);
}