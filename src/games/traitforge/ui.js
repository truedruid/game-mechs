import { FXEngine } from "../../shared/fx.js";
import { audio } from "../../shared/audio.js";
import {
  ARENA_COLS,
  ARENA_H,
  ARENA_ROWS,
  ARENA_W,
  TILE_H,
  TILE_W
} from "./engine.js";
import {
  CARD_DEFS,
  TF_TRAITS,
  VB_CONFIG,
  WEAPON_DEFS,
  getCardDisplay,
  getShopDisplayInfo
} from "./data.js";

const STYLES = `
  .tf-root {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: #e6edf3;
    font-family: Inter, system-ui, -apple-system, sans-serif;
    user-select: none;
    background: radial-gradient(circle at 20% 0%, #171d32 0%, #090d16 70%);
    border: 1px solid #263147;
    border-radius: 12px;
    padding: 12px;
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
    transition: border-color 220ms, box-shadow 220ms;
  }
  .tf-root.chain-vignette {
    box-shadow: inset 0 0 80px rgba(239, 68, 68, 0.34), inset 0 0 28px rgba(244, 114, 182, 0.28), 0 18px 40px rgba(0, 0, 0, 0.65);
  }
  .tf-root.flash-surge {
    border-color: #38bdf8;
    box-shadow: 0 0 26px rgba(56, 189, 248, 0.25), 0 18px 40px rgba(0, 0, 0, 0.6);
  }
  .tf-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }
  .tf-hud {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    background: #0d1320;
    border: 1px solid #28354d;
    border-radius: 10px;
    padding: 8px 12px;
    font-size: 12px;
  }
  .tf-hud-group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .tf-stat {
    background: #080c14;
    border: 1px solid #233049;
    border-radius: 6px;
    padding: 4px 8px;
    font-weight: 700;
    font-size: 11px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .tf-btn {
    background: #172136;
    color: #e2e8f0;
    border: 1px solid #334566;
    border-radius: 6px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: background 120ms, border-color 120ms, transform 80ms;
  }
  .tf-btn:hover:not(:disabled) {
    background: #233252;
    border-color: #60a5fa;
  }
  .tf-btn:active:not(:disabled) {
    transform: translateY(1px);
  }
  .tf-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .tf-btn.primary {
    background: #1d4ed8;
    border-color: #3b82f6;
    color: #fff;
  }
  .tf-btn.gold {
    background: #713f12;
    border-color: #eab308;
    color: #fef08a;
  }
  .tf-btn.vaal {
    background: #581c87;
    border-color: #c084fc;
    color: #f5d0fe;
  }
  .tf-btn.danger {
    background: #7f1d1d;
    border-color: #ef4444;
    color: #fecaca;
  }
  .tf-btn.active {
    background: #2563eb;
    border-color: #93c5fd;
    color: #fff;
  }

  .tf-main-grid {
    display: grid;
    grid-template-columns: 275px minmax(360px, 1fr) 265px;
    gap: 10px;
    align-items: stretch;
  }
  @media (max-width: 1100px) {
    .tf-main-grid {
      grid-template-columns: 1fr;
    }
  }

  .tf-panel {
    background: #0d1320;
    border: 1px solid #24314a;
    border-radius: 10px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .tf-panel-title {
    font-size: 11px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #93c5fd;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .tf-party-slot {
    background: #11192b;
    border: 1px solid #2b3a59;
    border-radius: 8px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    cursor: pointer;
    transition: border-color 140ms, transform 140ms, box-shadow 140ms;
  }
  .tf-party-slot.selected {
    border-color: #60a5fa;
    box-shadow: 0 0 0 1px rgba(96, 165, 250, 0.4);
  }
  .tf-party-slot.pulsing {
    border-color: #fde047;
    box-shadow: 0 0 22px rgba(250, 204, 21, 0.72), inset 0 0 12px rgba(250, 204, 21, 0.22);
    transform: translateX(12px) scale(1.04);
  }
  .tf-party-slot.drop-ready {
    border-color: #38bdf8;
    box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.45), 0 0 18px rgba(56, 189, 248, 0.28);
  }
  .tf-party-slot.dead {
    opacity: 0.45;
    filter: grayscale(0.7);
  }

  .tf-hp-track {
    position: relative;
    height: 7px;
    background: #070a11;
    border: 1px solid #1f2a40;
    border-radius: 999px;
    overflow: hidden;
  }
  .tf-hp-trail {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    background: rgba(254, 240, 138, 0.88);
    transition: width 360ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .tf-hp-fill {
    position: relative;
    z-index: 1;
    height: 100%;
    transition: width 140ms ease-out;
  }

  .tf-trait-pill {
    font-size: 10px;
    background: #090e19;
    border: 1px solid #283654;
    border-radius: 5px;
    padding: 3px 6px;
    line-height: 1.35;
  }

  .tf-arena-wrap {
    position: relative;
    width: 100%;
    min-height: 280px;
    aspect-ratio: 3 / 2;
    background: #070b12;
    border: 1px solid #2f3f61;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: inset 0 0 42px rgba(0, 0, 0, 0.72);
    transition: border-color 180ms, box-shadow 180ms, transform 90ms ease-out, filter 90ms ease-out;
  }
  .tf-arena-wrap.flash-surge {
    border-color: #38bdf8;
    box-shadow: inset 0 0 48px rgba(56, 189, 248, 0.25), 0 0 22px rgba(250, 204, 21, 0.22);
  }
  .tf-arena-wrap.cast-ready {
    border-color: rgba(250, 204, 21, 0.68);
    box-shadow: inset 0 0 42px rgba(250, 204, 21, 0.12), 0 0 18px rgba(250, 204, 21, 0.18);
  }
  .tf-arena-wrap.impact-kick {
    transform: scale(1.014);
    filter: contrast(1.24) brightness(1.16) saturate(1.15);
  }
  .tf-arena-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .tf-arena-grid {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(2, 1fr);
  }
  .tf-tile {
    border: 1px solid rgba(148, 163, 184, 0.14);
    padding: 6px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
    cursor: default;
    transition: background 120ms, box-shadow 120ms, transform 120ms;
  }
  .tf-tile.targetable {
    cursor: crosshair;
    box-shadow: inset 0 0 0 1px rgba(250, 204, 21, 0.42), inset 0 0 14px rgba(250, 204, 21, 0.08);
  }
  .tf-tile.targetable::after {
    content: "";
    position: absolute;
    inset: 4px;
    border: 1px dashed rgba(250, 204, 21, 0.45);
    border-radius: 5px;
    pointer-events: none;
  }
  .tf-tile.targetable:hover {
    background: rgba(250, 204, 21, 0.16);
    box-shadow: inset 0 0 0 2px rgba(250, 204, 21, 0.92), inset 0 0 26px rgba(250, 204, 21, 0.22);
  }
  .tf-tile.targetable:hover::after {
    border-color: rgba(253, 224, 71, 0.95);
    border-style: solid;
  }
  .tf-tile.chain-linked {
    background: rgba(56, 189, 248, 0.14);
    box-shadow: inset 0 0 0 2px rgba(56, 189, 248, 0.7), inset 0 0 20px rgba(56, 189, 248, 0.16);
  }
  .tf-tile-badge {
    font-size: 9px;
    font-weight: 800;
    padding: 2px 5px;
    border-radius: 4px;
    background: rgba(8, 12, 20, 0.84);
    border: 1px solid rgba(148, 163, 184, 0.25);
    align-self: flex-start;
  }
  .tf-forecast-chip {
    font-size: 9px;
    font-weight: 900;
    padding: 2px 6px;
    border-radius: 4px;
    background: rgba(10, 15, 28, 0.92);
    border: 1px solid currentColor;
    letter-spacing: 0.03em;
    align-self: flex-start;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
  }
  @keyframes tfCalloutSlam {
    0% { opacity: 0; transform: translate(-50%, -50%) scale(1.38); }
    22% { opacity: 1; transform: translate(-50%, -50%) scale(0.96); }
    38% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    85% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    100% { opacity: 0; transform: translate(-50%, -58%) scale(1.04); }
  }
  .tf-impact-callout {
    position: absolute;
    left: 50%;
    top: 18%;
    transform: translate(-50%, -50%);
    z-index: 6;
    pointer-events: none;
    text-align: center;
    padding: 6px 16px;
    border-radius: 8px;
    background: rgba(7, 10, 18, 0.88);
    border: 1px solid currentColor;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.72), 0 0 24px currentColor;
    animation: tfCalloutSlam 820ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }
  .tf-beam-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 25;
  }

  @keyframes tfHitShake {
    0% { transform: translateX(0) scale(1); filter: brightness(1); }
    25% { transform: translateX(-4px) scale(1.03); filter: brightness(1.65); }
    60% { transform: translateX(4px) scale(0.98); filter: brightness(1.3); }
    100% { transform: translateX(0) scale(1); filter: brightness(1); }
  }
  @keyframes tfChainGlow {
    0%, 100% { box-shadow: 0 0 10px rgba(168, 85, 247, 0.35); }
    50% { box-shadow: 0 0 20px rgba(250, 204, 21, 0.55); }
  }
  @keyframes tfBossPulse {
    0%, 100% { box-shadow: 0 0 12px rgba(239, 68, 68, 0.32); }
    50% { box-shadow: 0 0 22px rgba(239, 68, 68, 0.68); }
  }
  @keyframes tfSnarePulse {
    0%, 100% { box-shadow: 0 0 10px rgba(45, 212, 191, 0.35); }
    50% { box-shadow: 0 0 20px rgba(45, 212, 191, 0.78), inset 0 0 10px rgba(45, 212, 191, 0.2); }
  }
  @keyframes tfPreviewFlow {
    to { stroke-dashoffset: -28; }
  }
  .tf-preview-arc {
    stroke-dasharray: 8 6;
    animation: tfPreviewFlow 0.55s linear infinite;
  }
  .tf-tile-badge.intent-atk {
    background: rgba(69, 10, 10, 0.88);
    border-color: rgba(248, 113, 113, 0.75);
    color: #fecaca !important;
  }
  @keyframes tfEndPulse {
    0%, 100% { box-shadow: 0 0 8px rgba(245, 158, 11, 0.35); }
    50% { box-shadow: 0 0 18px rgba(251, 191, 36, 0.8); }
  }
  .tf-btn.ready-end {
    border-color: #fbbf24;
    animation: tfEndPulse 1.3s ease-in-out infinite;
  }
  .tf-enemy-card {
    background: rgba(11, 16, 28, 0.88);
    border: 1px solid #334566;
    border-radius: 8px;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    backdrop-filter: blur(2px);
    transition: transform 120ms, border-color 120ms, box-shadow 120ms;
  }
  .tf-enemy-card.boss {
    border-color: #ef4444;
    box-shadow: 0 0 12px rgba(239, 68, 68, 0.28);
  }
  .tf-enemy-card.phase2 {
    border-color: #f87171;
    animation: tfBossPulse 1.4s ease-in-out infinite;
  }
  .tf-enemy-card.snareable {
    border-color: #2dd4bf;
    animation: tfSnarePulse 1.2s ease-in-out infinite;
  }
  .tf-enemy-card.hit {
    animation: tfHitShake 220ms ease-out;
    border-color: #fde047;
  }

  .tf-resonance-bar {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 2px;
    padding-top: 6px;
    border-top: 1px solid #1e293b;
  }
  .tf-resonance-pill {
    font-size: 10px;
    border-radius: 6px;
    padding: 4px 6px;
    background: rgba(15, 23, 42, 0.9);
    border: 1px solid #334155;
    line-height: 1.3;
  }

  @keyframes tfChainBounce {
    0% { transform: scale(1); }
    35% { transform: scale(1.24) rotate(-2deg); }
    70% { transform: scale(0.95) rotate(1deg); }
    100% { transform: scale(1); }
  }
  @keyframes tfChainPrismatic {
    0%, 100% { border-color: #f43f5e; box-shadow: 0 0 16px rgba(244, 63, 94, 0.55); }
    50% { border-color: #e879f9; box-shadow: 0 0 24px rgba(232, 121, 249, 0.75); }
  }
  .tf-chain-banner {
    background: linear-gradient(90deg, #0c1c2e, #12263f);
    border: 1px solid #38bdf8;
    border-radius: 8px;
    padding: 7px 10px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    transition: border-color 180ms, background 220ms;
  }
  .tf-chain-banner.tier-cyan {
    background: linear-gradient(90deg, #0b2239, #10324f);
    border-color: #38bdf8;
    box-shadow: 0 0 12px rgba(56, 189, 248, 0.28);
  }
  .tf-chain-banner.tier-gold {
    background: linear-gradient(90deg, #3b2308, #633409);
    border-color: #fbbf24;
    box-shadow: 0 0 18px rgba(245, 158, 11, 0.42), inset 0 0 14px rgba(251, 191, 36, 0.18);
  }
  .tf-chain-banner.tier-prismatic {
    background: linear-gradient(90deg, #4c0519, #581c87 55%, #7f1d1d);
    border-color: #f43f5e;
    animation: tfChainPrismatic 0.75s ease-in-out infinite;
  }
  .tf-chain-num {
    display: inline-block;
    font-size: 19px;
    font-weight: 900;
    transform-origin: center;
  }
  .tf-chain-num.tick {
    animation: tfChainBounce 240ms cubic-bezier(0.16, 1, 0.3, 1);
  }

  .tf-log {
    background: #070b12;
    border: 1px solid #1d283d;
    border-radius: 8px;
    padding: 8px;
    flex: 1;
    min-height: 185px;
    max-height: 270px;
    overflow-y: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .tf-log .log-cook { color: #fde047; }
  .tf-log .log-trait { color: #c084fc; }
  .tf-log .log-job { color: #4ade80; }
  .tf-log .log-cap { color: #f87171; }

  .tf-hand-bar {
    background: #0d1320;
    border: 1px solid #26334d;
    border-radius: 10px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .tf-hand-cards {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 8px 6px 6px;
  }
  .tf-card {
    position: relative;
    overflow: hidden;
    min-width: 146px;
    max-width: 162px;
    background: linear-gradient(160deg, #162038 0%, #0f1627 100%);
    border: 1px solid #354769;
    border-radius: 9px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
    cursor: pointer;
    text-align: left;
    color: #e2e8f0;
    transition: transform 120ms cubic-bezier(0.16, 1, 0.3, 1), border-color 120ms, box-shadow 120ms;
  }
  @media (min-width: 820px) {
    .tf-card {
      transform: rotate(var(--fan-rot, 0deg)) translateY(var(--fan-y, 0px));
    }
  }
  .tf-card.foil::after {
    content: "";
    position: absolute;
    inset: -40%;
    background: linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, 0.14) 50%, transparent 65%);
    transform: translateX(-65%) rotate(8deg);
    transition: transform 420ms ease;
    pointer-events: none;
  }
  .tf-card.foil:hover:not(:disabled)::after {
    transform: translateX(65%) rotate(8deg);
  }
  .tf-card:hover:not(:disabled) {
    transform: translateY(-4px) scale(1.015);
    border-color: #93c5fd;
    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.7);
  }
  .tf-card.selected {
    transform: translateY(-6px) scale(1.02);
    border-color: #fde047;
    box-shadow: 0 0 18px rgba(250, 204, 21, 0.45);
  }
  .tf-card:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  @media (prefers-reduced-motion: reduce) {
    .tf-enemy-card.hit,
    .tf-enemy-card.phase2,
    .tf-enemy-card.snareable,
    .tf-preview-arc,
    .tf-btn.ready-end,
    .tf-chain-banner.tier-gold,
    .tf-chain-banner.tier-prismatic,
    .tf-chain-num.tick,
    .tf-slot-box.vaal-charging,
    .tf-egg-pod,
    .tf-impact-callout {
      animation: none !important;
    }
  }

  .tf-tooltip {
    background: #090e18;
    border: 1px solid #3b4f7a;
    border-radius: 8px;
    padding: 7px 10px;
    font-size: 11px;
    color: #cbd5e1;
    min-height: 32px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .tf-intermission {
    background: #0d1320;
    border: 1px solid #2c3c5c;
    border-radius: 10px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .tf-tabs {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    border-bottom: 1px solid #22304a;
    padding-bottom: 8px;
  }
  .tf-forge-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  @media (max-width: 720px) {
    .tf-forge-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  .tf-slot-box {
    background: #121a2c;
    border: 1px solid #2f4063;
    border-radius: 8px;
    padding: 8px;
    min-height: 76px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
    cursor: pointer;
    font-size: 11px;
  }
  .tf-slot-box.selected {
    border-color: #fde047;
    box-shadow: 0 0 12px rgba(250, 204, 21, 0.35);
  }
  @keyframes tfVaalTension {
    0%, 100% { transform: translate(0, 0) scale(1.03); }
    20% { transform: translate(-3px, 2px) scale(1.05); }
    40% { transform: translate(3px, -2px) scale(1.06); }
    60% { transform: translate(-4px, -1px) scale(1.07); }
    80% { transform: translate(4px, 2px) scale(1.08); }
  }
  .tf-slot-box.vaal-charging {
    position: relative;
    z-index: 42;
    border-color: #ef4444 !important;
    box-shadow: 0 0 26px rgba(239, 68, 68, 0.85), inset 0 0 18px rgba(192, 132, 252, 0.5);
    animation: tfVaalTension 110ms linear infinite;
  }
  .tf-slot-box.vaal-bricked {
    background: repeating-linear-gradient(135deg, #1b1d22 0 6px, #111317 6px 12px);
    border-color: #52525b !important;
    filter: grayscale(0.85) contrast(1.1);
    color: #a1a1aa;
  }
  .tf-slot-box.vaal-blessed {
    border-color: #e879f9 !important;
    box-shadow: 0 0 20px rgba(232, 121, 249, 0.6), inset 0 0 14px rgba(244, 114, 182, 0.25);
  }
  .tf-ritual-backdrop {
    position: fixed;
    inset: 0;
    background: radial-gradient(circle at center, rgba(88, 28, 135, 0.25), rgba(4, 6, 12, 0.82));
    z-index: 40;
    pointer-events: none;
  }
  @keyframes tfEggWobble {
    0%, 100% { transform: rotate(0deg); }
    25% { transform: rotate(-4deg) scale(1.03); }
    75% { transform: rotate(4deg) scale(1.03); }
  }
  .tf-egg-pod {
    background: radial-gradient(circle at 30% 25%, #134e4a, #061817);
    border: 1px solid #2dd4bf;
    border-radius: 8px;
    padding: 8px 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    box-shadow: 0 0 16px rgba(45, 212, 191, 0.25);
  }
  .tf-egg-pod.cracking {
    animation: tfEggWobble 260ms ease-in-out;
  }
`;

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export class TraitForgeUI {
  constructor(containerEl, engine, { onNewSeed }) {
    this.container = containerEl;
    this.engine = engine;
    this.onNewSeed = onNewSeed;
    this.destroyed = false;
    this.hoverInfo = "Hover any creature, tile, card, or Vaal button for reaction & odds details.";
    this.pulsedCreatureUid = null;
    this.hitTileKey = null;
    this.activeBeams = [];
    this.impactCallout = null;
    this._chainTickKey = 0;
    this._hoveredPartyCard = false;
    this.vaalRitual = null;
    this.brickedSlot = null;
    this.blessedSlotIdx = null;
    this._eggTaps = new Map();
    this._crackingEggUid = null;
    this.packRitual = null;
    this.packSpotlight = null;
    this._prevHpMap = new Map();
    this._ambientVfx = [];
    this.arenaKick = false;
    this._pulseTimer = null;
    this._hitTimer = null;
    this._kickTimer = null;
    this._beamTimer = null;
    this._calloutTimer = null;
    this._copyTimer = null;
    this._vaalTimer = null;
    this._brickTimer = null;
    this._blessedTimer = null;
    this._eggWobbleTimer = null;
    this._packTimers = [];
    this._copied = false;
    this._rafId = null;
    this._lastTime = performance.now();

    this.styleEl = document.createElement("style");
    this.styleEl.textContent = STYLES;

    this.root = document.createElement("div");
    this.root.className = "tf-root";

    this.container.innerHTML = "";
    this.container.appendChild(this.styleEl);
    this.container.appendChild(this.root);

    this.fx = new FXEngine(this.root);

    this.fusionA = engine.roster[0]?.uid || "";
    this.fusionB = engine.roster[3]?.uid || engine.roster[1]?.uid || "";
    this.showDeckModal = false;

    this._onKeyDown = (ev) => {
      if (this.destroyed || this.engine.phase !== "COMBAT") return;
      const tag = ev.target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (ev.key === "Escape") {
        if (this.showDeckModal) {
          this.showDeckModal = false;
          this.render();
        } else if (this.engine.selectedCardUid) {
          this.engine.selectedCardUid = null;
          this.render();
        }
        return;
      }
      if (this.showDeckModal || this.engine.isResolving) return;
      if (/^[1-9]$/.test(ev.key)) {
        const idx = Number(ev.key) - 1;
        const card = this.engine.hand[idx];
        if (card) {
          audio.init();
          this.engine.selectCard(card.uid);
        }
      } else if (ev.key === "e" || ev.key === "E") {
        audio.init();
        this.engine.endTurn();
      }
    };
    window.addEventListener("keydown", this._onKeyDown);

    this.engine.hooks = {
      onUpdate: () => this.render(),
      onShake: (mag) => this.fx.addShake(mag || 5),
      onFlash: (color, alpha) => this.fx.flashScreen(color, alpha),
      onFX: (ev) => {
        const rect = this.root.getBoundingClientRect();
        if (ev.kind === "RING") {
          this.fx.spawnRing(rect.width * 0.52, rect.height * 0.42, ev.r || 65, ev.color || "#fde047");
        }
      },
      onAltarBeam: (drops) => {
        const rect = this.root.getBoundingClientRect();
        drops.forEach((d, idx) => {
          const bx = rect.width * (0.35 + idx * 0.14);
          const by = rect.height * 0.45;
          this.fx.spawnBeam(bx, by, d.color || "#fde047", d.tier || 4);
        });
      },
      onWaveClearFinale: (isBoss) => {
        const rect = this.root.getBoundingClientRect();
        const cx = rect.width > 0 ? rect.width * 0.52 : 380;
        const cy = rect.height > 0 ? rect.height * 0.38 : 220;
        this.fx.flashScreen(isBoss ? "#fde047" : "#ffffff", isBoss ? 0.55 : 0.42);
        this.fx.addShake(isBoss ? 14 : 8);
        this.fx.spawnRing(cx, cy, isBoss ? 130 : 88, isBoss ? "#fde047" : "#4ade80");
        const palette = isBoss
          ? ["#fde047", "#f472b6", "#38bdf8", "#fb923c"]
          : ["#4ade80", "#fde047", "#38bdf8", "#e2e8f0"];
        for (let k = 0; k < 34; k++) {
          const ang = (Math.PI * 2 * k) / 34;
          const spd = 2.6 + (k % 5) * 1.4;
          this.fx.particles.push({
            x: cx + Math.cos(ang) * 18,
            y: cy + Math.sin(ang) * 12,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 2.4,
            size: 2.5 + (k % 3),
            color: palette[k % palette.length],
            life: 1.05
          });
        }
        this.impactCallout = {
          title: isBoss ? "👑 BOSS VANQUISHED!" : "⚔️ WAVE CLEARED!",
          detail: isBoss ? "Vaal Forge & Camp Unlocked" : "Altar Drops Incoming...",
          color: isBoss ? "#fde047" : "#4ade80"
        };
        window.clearTimeout(this._calloutTimer);
        this._calloutTimer = window.setTimeout(() => {
          if (!this.destroyed) {
            this.impactCallout = null;
            this.render();
          }
        }, 900);
        this.render();
      },
      onChainStep: (step) => {
        this._chainTickKey++;
        if (step.creatureUid) {
          this.pulsedCreatureUid = step.creatureUid;
          window.clearTimeout(this._pulseTimer);
          this._pulseTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.pulsedCreatureUid = null;
              this.render();
            }
          }, 220);
        }
        if (step.col !== undefined && step.row !== undefined) {
          this.hitTileKey = `${step.col},${step.row}`;
          window.clearTimeout(this._hitTimer);
          this._hitTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.hitTileKey = null;
              this.render();
            }
          }, 240);
        }

        const rootRect = this.root.getBoundingClientRect();
        const tileEl = step.col !== undefined && step.row !== undefined
          ? this.root.querySelector(`[data-tile-col="${step.col}"][data-tile-row="${step.row}"]`)
          : null;
        const partyEl = step.creatureUid
          ? this.root.querySelector(`[data-party-uid="${step.creatureUid}"]`)
          : null;

        const centerOf = (el, fallbackX, fallbackY) => {
          if (!el || rootRect.width === 0) return { x: fallbackX, y: fallbackY };
          const r = el.getBoundingClientRect();
          return {
            x: r.left - rootRect.left + r.width * 0.5,
            y: r.top - rootRect.top + r.height * 0.5
          };
        };

        const tilePt = centerOf(
          tileEl,
          step.col !== undefined ? rootRect.width * (0.34 + (step.col + 0.5) * 0.11) : rootRect.width * 0.52,
          step.row !== undefined ? rootRect.height * (0.25 + (step.row + 0.5) * 0.15) : rootRect.height * 0.38
        );
        const partyPt = centerOf(partyEl, rootRect.width * 0.16, rootRect.height * 0.38);

        const fxPt = step.col !== undefined ? tilePt : partyPt;
        this.fx.spawnFloatText(fxPt.x, fxPt.y - 8, `${step.title}`, step.color || "#fde047", { scale: 1.12 });
        if (step.dmg > 0) {
          this.fx.spawnFloatText(
            fxPt.x,
            fxPt.y - 24,
            `-${step.dmg}`,
            step.dmg >= 20 ? "#fde047" : "#ffffff",
            { scale: step.dmg >= 20 ? 1.38 : 1.16, vy: -1.7 }
          );
        }
        if (step.detail) {
          const shortDetail = step.detail.length > 26 ? step.detail.slice(0, 26) + "…" : step.detail;
          this.fx.spawnFloatText(fxPt.x, fxPt.y + 12, shortDetail, "#e2e8f0");
        }

        const isHeavyImpact =
          (step.dmg || 0) >= 14 ||
          step.kind === "COLLIDE" ||
          step.kind === "MILESTONE" ||
          step.kind === "BOSS" ||
          step.title === "OVERLOAD!" ||
          step.title === "INFERNO CHAIN!";
        if (isHeavyImpact) {
          this.arenaKick = true;
          window.clearTimeout(this._kickTimer);
          this._kickTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.arenaKick = false;
              const wrap = this.root.querySelector(".tf-arena-wrap");
              if (wrap) wrap.classList.remove("impact-kick");
            }
          }, 115);
        }

        if (partyEl && tileEl) {
          this.fx.spawnDirectionalBurst(
            partyPt.x,
            partyPt.y,
            tilePt.x,
            tilePt.y,
            step.color || "#fde047",
            (step.dmg || 0) >= 16 ? 14 : 8
          );
        }

        // Burst sparks at exact impact site
        const burstCount = step.kind === "MILESTONE" || step.kind === "BOSS" ? 16 : 8;
        for (let b = 0; b < burstCount; b++) {
          const ang = (Math.PI * 2 * b) / burstCount;
          const spd = 2.4 + (b % 3) * 1.4;
          this.fx.particles.push({
            x: fxPt.x,
            y: fxPt.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.5,
            size: 2.5 + (b % 2),
            color: step.color || "#fde047",
            life: 0.9
          });
        }

        const beams = [];
        if (partyEl && Array.isArray(step.aoeTargets) && step.aoeTargets.length > 0) {
          for (const t of step.aoeTargets) {
            const tEl = this.root.querySelector(`[data-tile-col="${t.col}"][data-tile-row="${t.row}"]`);
            if (tEl) {
              const tp = centerOf(tEl, tilePt.x, tilePt.y);
              beams.push({
                x1: partyPt.x,
                y1: partyPt.y,
                x2: tp.x,
                y2: tp.y,
                color: step.color || "#38bdf8",
                element: step.element || null,
                kind: step.kind || null
              });
            }
          }
        } else if (tileEl && partyEl) {
          const isEnemyAtk = step.kind === "ENEMY_ATK";
          beams.push({
            x1: isEnemyAtk ? tilePt.x : partyPt.x,
            y1: isEnemyAtk ? tilePt.y : partyPt.y,
            x2: isEnemyAtk ? partyPt.x : tilePt.x,
            y2: isEnemyAtk ? partyPt.y : tilePt.y,
            color: step.color || "#fde047",
            element: step.element || null,
            kind: step.kind || null
          });
        }

        if (beams.length > 0) {
          this.activeBeams = beams;
          window.clearTimeout(this._beamTimer);
          this._beamTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.activeBeams = [];
              this.render();
            }
          }, 210);
        }

        const isDramatic =
          step.kind === "MILESTONE" ||
          step.kind === "BOSS" ||
          step.kind === "CAPTURE" ||
          step.kind === "COLLIDE" ||
          step.title === "OVERLOAD!" ||
          step.title === "INFERNO CHAIN!" ||
          step.title === "STEAM VEIL!";
        if (isDramatic) {
          this.impactCallout = {
            title: step.title,
            detail: step.detail || "",
            color: step.color || "#fde047"
          };
          window.clearTimeout(this._calloutTimer);
          this._calloutTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.impactCallout = null;
              this.render();
            }
          }, 820);
        }

        if (step.kind === "TILE_REACT" || step.kind === "MILESTONE" || step.kind === "BOSS" || step.kind === "COLLIDE") {
          this.fx.spawnRing(fxPt.x, fxPt.y, step.kind === "BOSS" ? 90 : 62, step.color || "#38bdf8");
        }
      }
    };

    this.render();
    this._startArenaLoop();
  }

  _startArenaLoop() {
    const loop = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, Math.max(0.005, (now - this._lastTime) / 1000));
      this._lastTime = now;
      if (this.engine.phase === "COMBAT") {
        this.engine.stepFloorVisuals(dt);
        this._drawFloorCanvas(now);
      }
      this._rafId = window.requestAnimationFrame(loop);
    };
    this._rafId = window.requestAnimationFrame(loop);
  }

  _drawFloorCanvas(now) {
    const canvas = this.root.querySelector("#tf-arena-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const floor = this.engine.floor;
    const cw = canvas.width / floor.cols;
    const ch = canvas.height / floor.rows;

    ctx.fillStyle = "#080c15";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw FloorGridSystem cells
    for (let gy = 0; gy < floor.rows; gy++) {
      for (let gx = 0; gx < floor.cols; gx++) {
        const i = floor.idx(gx, gy);
        const mat = floor.material[i];
        const shock = floor.shockTimer[i];
        const scorch = floor.scorch[i];
        const x = gx * cw;
        const y = gy * ch;

        if (scorch > 0.05) {
          ctx.fillStyle = `rgba(30, 20, 18, ${Math.min(0.7, scorch)})`;
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
        }

        if (mat === "water") {
          const pulse = 0.34 + 0.1 * Math.sin(now * 0.005 + gx * 0.8 + gy);
          ctx.fillStyle = shock > 0 ? `rgba(125, 211, 252, 0.88)` : `rgba(56, 189, 248, ${pulse})`;
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
          // Animated caustic shimmer
          if (((gx + gy + Math.floor(now * 0.005)) % 4) === 0) {
            ctx.fillStyle = "rgba(186, 230, 253, 0.32)";
            ctx.fillRect(x + cw * 0.15, y + ch * 0.25, cw * 0.6, ch * 0.2);
          }
          // Snapping micro-arcs across electrified water
          if (shock > 0 && ((gx * 3 + gy + Math.floor(now * 0.02)) % 3) === 0) {
            ctx.strokeStyle = "rgba(240, 249, 255, 0.92)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(x + cw * 0.1, y + ch * 0.45);
            ctx.lineTo(x + cw * 0.5, y + ch * (0.2 + 0.6 * ((Math.sin(now * 0.04 + gx + gy) + 1) * 0.5)));
            ctx.lineTo(x + cw * 0.9, y + ch * 0.55);
            ctx.stroke();
          }
        } else if (mat === "oil") {
          ctx.fillStyle = "rgba(76, 20, 118, 0.72)";
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
          // Glossy iridescent sheen ripples
          const wave = Math.sin(now * 0.0045 + gx * 0.7 + gy * 1.1);
          const sheen = 0.16 + 0.14 * wave;
          ctx.fillStyle = wave > 0 ? `rgba(192, 132, 252, ${sheen})` : `rgba(45, 212, 191, ${Math.abs(sheen) * 0.8})`;
          ctx.fillRect(x + cw * 0.1, y + ch * (0.2 + 0.18 * wave), cw * 0.72, ch * 0.32);
        } else if (mat === "burning_oil") {
          const flick = 0.66 + 0.34 * Math.sin(now * 0.018 + gx * 2 + gy);
          ctx.fillStyle = `rgba(249, 115, 22, ${flick})`;
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
          const emberRise = ((now * 0.04 + gx * 7 + gy * 11) % 10) / 10;
          ctx.fillStyle = "rgba(254, 240, 138, 0.8)";
          ctx.fillRect(x + cw * 0.25, y + ch * (0.72 - emberRise * 0.54), cw * 0.42, ch * 0.34);
        } else if (shock > 0) {
          ctx.fillStyle = "rgba(56, 189, 248, 0.58)";
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
          if ((gx + gy) % 2 === 0) {
            ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(x, y + ch * 0.5);
            ctx.lineTo(x + cw * 0.5, y + ch * (0.2 + 0.6 * ((Math.sin(now * 0.03 + gx) + 1) * 0.5)));
            ctx.lineTo(x + cw, y + ch * 0.5);
            ctx.stroke();
          }
        }
      }
    }

    // Cross-tile electrified water circuit micro-arcs (zero RNG calls)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let gy = 0; gy < floor.rows; gy++) {
      for (let gx = 0; gx < floor.cols; gx++) {
        const i = floor.idx(gx, gy);
        if (floor.shockTimer[i] <= 0) continue;
        if (((gx * 5 + gy * 3 + Math.floor(now * 0.025)) % 4) !== 0) continue;
        const cx = (gx + 0.5) * cw;
        const cy = (gy + 0.5) * ch;
        const neighbors = [];
        if (gx + 1 < floor.cols && floor.shockTimer[floor.idx(gx + 1, gy)] > 0) {
          neighbors.push([(gx + 1.5) * cw, cy]);
        }
        if (gy + 1 < floor.rows && floor.shockTimer[floor.idx(gx, gy + 1)] > 0) {
          neighbors.push([cx, (gy + 1.5) * ch]);
        }
        for (const [nx, ny] of neighbors) {
          const jx = (nx - cx === 0 ? Math.sin(now * 0.06 + gx + gy) * 5 : 0);
          const jy = (ny - cy === 0 ? Math.cos(now * 0.06 + gx * 2 + gy) * 5 : 0);
          const mx = (cx + nx) * 0.5 + jx;
          const my = (cy + ny) * 0.5 + jy;
          ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(mx, my);
          ctx.lineTo(nx, ny);
          ctx.stroke();

          ctx.strokeStyle = "rgba(240, 249, 255, 0.9)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(mx, my);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Ambient forge floor glow & subtle radial depth
    const bgGrad = ctx.createRadialGradient(
      canvas.width * 0.5, canvas.height * 0.5, 20,
      canvas.width * 0.5, canvas.height * 0.5, canvas.width * 0.65
    );
    bgGrad.addColorStop(0, "rgba(30, 41, 59, 0.22)");
    bgGrad.addColorStop(1, "rgba(2, 6, 12, 0.55)");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Crisp 3x2 arena sector grid lines
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.lineWidth = 1;
    for (let c = 1; c < ARENA_COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * TILE_W, 0);
      ctx.lineTo(c * TILE_W, canvas.height);
      ctx.stroke();
    }
    for (let r = 1; r < ARENA_ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * TILE_H);
      ctx.lineTo(canvas.width, r * TILE_H);
      ctx.stroke();
    }
    ctx.restore();

    // Purely visual ambient particles for active floor hazards, Flash Surge & steamed enemies (zero RNG calls)
    if (this._ambientVfx.length < 72) {
      if (this.engine.flashSurgeActive && Math.floor(now / 65) % 2 === 0) {
        const fp = ((now * 0.023) % 100) / 100;
        const fp2 = ((now * 0.037 + 41) % 100) / 100;
        this._ambientVfx.push({
          x: fp * canvas.width,
          y: fp2 * canvas.height,
          vx: (fp - 0.5) * 44,
          vy: -28 - fp2 * 24,
          size: 1.8 + fp * 1.6,
          color: fp > 0.5 ? "#38bdf8" : "#fde047",
          life: 0.65,
          maxLife: 0.65
        });
      }
      for (let row = 0; row < ARENA_ROWS; row++) {
        for (let col = 0; col < ARENA_COLS; col++) {
          const sum = this.engine.getTileSummary(col, row);
          const en = this.engine.getEnemyAt(col, row);
          const cx = (col + 0.5) * TILE_W;
          const cy = (row + 0.5) * TILE_H;
          const phase = ((now * 0.017 + col * 19 + row * 31) % 100) / 100;
          if (sum.state === "BURNING_OIL" && (Math.floor(now / 70) + col + row) % 3 === 0) {
            this._ambientVfx.push({
              x: cx + (phase - 0.5) * TILE_W * 0.75,
              y: cy + 24,
              vx: (phase - 0.5) * 14,
              vy: -36 - phase * 20,
              size: 1.8 + phase * 1.4,
              color: phase > 0.5 ? "#fde047" : "#fb923c",
              life: 0.7,
              maxLife: 0.7
            });
          } else if (en && (en.steamedTimer || 0) > 0 && (Math.floor(now / 110) + col) % 2 === 0) {
            this._ambientVfx.push({
              x: cx + (phase - 0.5) * TILE_W * 0.6,
              y: cy + 10,
              vx: (phase - 0.5) * 10,
              vy: -18,
              size: 6 + phase * 4,
              color: "rgba(226, 232, 240, 0.35)",
              life: 0.85,
              maxLife: 0.85
            });
          }
        }
      }
    }

    for (let i = this._ambientVfx.length - 1; i >= 0; i--) {
      const p = this._ambientVfx[i];
      p.x += p.vx * 0.016;
      p.y += p.vy * 0.016;
      p.life -= 0.016;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (p.life <= 0) this._ambientVfx.splice(i, 1);
    }

    // Draw ReactionRules Particles with additive glow
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.engine.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 0.4)));
      ctx.fillStyle = p.color || "#fde047";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size || 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw ReactionRules Shock Rings (outer bloom + inner bright ring)
    for (const r of this.engine.shockRings) {
      const alpha = Math.max(0, r.life / (r.maxLife || 0.32));
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = r.color || "#f0abfc";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw ReactionRules Lightning Arcs (outer plasma + white core)
    for (const arc of this.engine.lightningArcs) {
      const alpha = Math.max(0, arc.life / (arc.maxLife || 0.25));
      for (const seg of arc.segments) {
        const mx = (seg.x1 + seg.x2) / 2 + (Math.sin(now * 0.05 + seg.x1) * 12);
        const my = (seg.y1 + seg.y2) / 2 + (Math.cos(now * 0.05 + seg.y1) * 12);
        ctx.globalAlpha = alpha * 0.6;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "#f0f9ff";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  destroy() {
    this.destroyed = true;
    if (this._rafId !== null) {
      window.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    window.removeEventListener("keydown", this._onKeyDown);
    window.clearTimeout(this._pulseTimer);
    window.clearTimeout(this._hitTimer);
    window.clearTimeout(this._kickTimer);
    window.clearTimeout(this._beamTimer);
    window.clearTimeout(this._calloutTimer);
    window.clearTimeout(this._copyTimer);
    window.clearTimeout(this._vaalTimer);
    window.clearTimeout(this._brickTimer);
    window.clearTimeout(this._blessedTimer);
    window.clearTimeout(this._eggWobbleTimer);
    for (const id of this._packTimers) window.clearTimeout(id);
    this._packTimers = [];
    this.fx.destroy();
    this.container.innerHTML = "";
  }

  _buildLightningPath(x1, y1, x2, y2, seed = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = 5;
    let d = `M ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    for (let s = 1; s < segs; s++) {
      const t = s / segs;
      const jitter = Math.sin(seed * 2.1 + s * 4.3 + this._chainTickKey * 1.7) * Math.min(22, len * 0.12);
      const px = x1 + dx * t + nx * jitter;
      const py = y1 + dy * t + ny * jitter;
      d += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
    }
    d += ` L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    return d;
  }

  _setHover(text) {
    this.hoverInfo = text;
    const el = this.root.querySelector("#tf-tooltip-text");
    if (el) el.textContent = text;
  }

  render() {
    if (this.destroyed) return;
    const e = this.engine;
    const fg = e.forgeGame;
    const activeIdols = fg.equippedIdols.map((id) => VB_CONFIG.IDOLS.find((x) => x.id === id)?.name.replace("Idol of ", "")).filter(Boolean);
    const softEff = Math.max(2, fg.softPity - (fg.equippedIdols.includes("pity") ? 4 : 0));

    this.root.classList.toggle("chain-vignette", e.phase === "COMBAT" && e.chainCount >= 8);
    this.root.classList.toggle("flash-surge", e.phase === "COMBAT" && e.flashSurgeActive);

    this.root.innerHTML = `
      ${this.vaalRitual?.phase === "CHARGING" ? `<div class="tf-ritual-backdrop" aria-hidden="true"></div>` : ""}
      <div class="tf-hud">
        <div class="tf-hud-group">
          <strong style="color:#fde047;letter-spacing:0.05em;">TRAITFORGE</strong>
          <span class="tf-stat tf-mono">Floor ${e.floorNum} · ${e.battleNum === 4 ? "👑 BOSS" : `Battle ${e.battleNum}/4`}</span>
          <span class="tf-stat tf-mono" style="color:#fde047;">🪙 ${e.gold}g</span>
          <span class="tf-stat tf-mono" style="color:#c084fc;">🔮 ${fg.shards} Shards</span>
          <span class="tf-stat tf-mono" style="color:#38bdf8;" title="Soft pity starts at ${softEff}, hard pity at ${fg.hardPity}">
            Mythic Pity: ${fg.pity}/${fg.hardPity}${fg.guaranteeNextFeatured ? " (50/50 GTD)" : ""}
          </span>
          <span class="tf-stat tf-mono" style="color:#fb923c;">Best Chain: x${e.bestChain}</span>
          ${activeIdols.length > 0 ? `<span class="tf-stat" style="color:#a78bfa;">Idols: ${activeIdols.join(", ")}</span>` : ""}
          ${e.flashSurgeActive ? `<span class="tf-stat" style="color:#fde047;border-color:#eab308;">⚡ FLASH SURGE 2x</span>` : ""}
        </div>

        <div class="tf-hud-group">
          <span class="tf-stat tf-mono" style="color:#94a3b8;">Seed: ${e.seedStr}</span>
          <button class="tf-btn" id="tf-copy-seed">${this._copied ? "Copied!" : "Copy Seed"}</button>
          <button class="tf-btn" id="tf-new-seed">New Seed</button>
          <button class="tf-btn" id="tf-btn-deck">Deck (${e.masterDeck.length})</button>
          <button class="tf-btn" id="tf-btn-mute">${audio.muted ? "🔇 Muted" : "🔊 Audio"}</button>
        </div>
      </div>

      ${e.phase === "COMBAT" ? this._renderCombatHtml() : ""}
      ${e.phase === "VICTORY" ? this._renderVictoryHtml() : ""}
      ${e.phase === "INTERMISSION" ? this._renderIntermissionHtml() : ""}
      ${e.phase === "DEFEAT" ? this._renderDefeatHtml() : ""}
      ${this.showDeckModal ? this._renderDeckModalHtml() : ""}
      ${e.phase !== "COMBAT" && this.impactCallout ? `
        <div class="tf-impact-callout" style="position:fixed;top:24%;z-index:60;color:${this.impactCallout.color};">
          <div style="font-size:18px;font-weight:900;letter-spacing:0.05em;">${this.impactCallout.title}</div>
          ${this.impactCallout.detail ? `<div style="font-size:12px;color:#e2e8f0;margin-top:2px;">${this.impactCallout.detail}</div>` : ""}
        </div>
      ` : ""}

      <div class="tf-tooltip">
        <span id="tf-tooltip-text">${this.hoverInfo}</span>
        <span class="tf-mono" style="color:#64748b;white-space:nowrap;">${e.isResolving ? "RESOLVING CHAIN..." : "Keys 1–9 Cards · E End Turn"}</span>
      </div>
      ${this.activeBeams.length > 0 ? `
        <svg class="tf-beam-svg" aria-hidden="true">
          <defs>
            <filter id="tf-glow">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          ${this.activeBeams.map((b, bIdx) => {
            if (b.element === "LIGHTNING" || b.kind === "TILE_REACT") {
              const boltD = this._buildLightningPath(b.x1, b.y1, b.x2, b.y2, bIdx + 1);
              const boltColor = b.element === "LIGHTNING" ? "#38bdf8" : (b.color || "#e879f9");
              return `
                <path d="${boltD}" fill="none" stroke="${boltColor}" stroke-width="6.5" stroke-opacity="0.78" filter="url(#tf-glow)" stroke-linejoin="round" stroke-linecap="round" />
                <path d="${boltD}" fill="none" stroke="#f0f9ff" stroke-width="2.2" stroke-opacity="0.98" stroke-linejoin="round" stroke-linecap="round" />
                <circle cx="${b.x2}" cy="${b.y2}" r="7" fill="${boltColor}" />
              `;
            }
            if (b.kind === "CAPTURE") {
              const pathD = `M ${b.x1} ${b.y1} Q ${(b.x1 + b.x2) / 2} ${Math.min(b.y1, b.y2) - 46} ${b.x2} ${b.y2}`;
              return `
                <path d="${pathD}" fill="none" stroke="#2dd4bf" stroke-width="5" stroke-opacity="0.75" filter="url(#tf-glow)" stroke-linecap="round" />
                <path d="${pathD}" fill="none" stroke="#f0fdfa" stroke-width="2" stroke-dasharray="6 4" stroke-linecap="round" />
                <circle cx="${b.x2}" cy="${b.y2}" r="14" fill="none" stroke="#2dd4bf" stroke-width="2.2" />
                <circle cx="${b.x2}" cy="${b.y2}" r="6" fill="#5eead4" />
              `;
            }
            const pathD = `M ${b.x1} ${b.y1} Q ${(b.x1 + b.x2) / 2} ${Math.min(b.y1, b.y2) - 42} ${b.x2} ${b.y2}`;
            return `
              <path d="${pathD}" fill="none" stroke="${b.color}" stroke-width="5.5" stroke-opacity="0.72" filter="url(#tf-glow)" stroke-linecap="round" />
              <path d="${pathD}" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.95" stroke-linecap="round" />
              <circle cx="${b.x2}" cy="${b.y2}" r="6" fill="${b.color}" />
            `;
          }).join("")}
        </svg>
      ` : ""}
    `;

    this._bindEvents();
    // Animate delayed ghost HP trails cleanly after innerHTML swap
    const trails = this.root.querySelectorAll("[data-hp-trail]");
    if (trails.length > 0) {
      window.requestAnimationFrame(() => {
        if (this.destroyed) return;
        trails.forEach((el) => {
          el.style.width = el.dataset.targetWidth;
        });
      });
    }
    if (e.phase === "COMBAT") {
      this._drawFloorCanvas(performance.now());
    }
  }

  _renderCombatHtml() {
    const e = this.engine;
    const party = e.getActiveParty();
    const selectedCard = e.selectedCardUid ? e.hand.find((c) => c.uid === e.selectedCardUid) : null;
    const selectedInfo = selectedCard ? getCardDisplay(selectedCard) : null;
    const bossHasPylons = e.enemies.some((x) => x.isPylon && x.hp > 0);
    const resonances = e.getActiveResonances();
    const chainTierClass =
      e.chainCount >= 8 ? "tier-prismatic" :
      e.chainCount >= 4 ? "tier-gold" :
      e.chainCount >= 1 ? "tier-cyan" : "";
    const chainColor =
      e.chainCount >= 8 ? "#f9a8d4" :
      e.chainCount >= 4 ? "#fde047" : "#7dd3fc";
    const nextMilestone =
      e.chainCount < 3 ? "x3 Surge (5 AoE)" :
      e.chainCount < 6 ? "x6 Overdrive (+1 Card)" :
      e.chainCount < 9 ? "x9 Refill (+1 Mana)" :
      e.chainCount < 12 ? "x12 Mythic (15 AoE)" : "MAX CASCADE!";

    const tilesHtml = [];
    for (let row = 0; row < ARENA_ROWS; row++) {
      for (let col = 0; col < ARENA_COLS; col++) {
        const sum = e.getTileSummary(col, row);
        const enemy = e.getEnemyAt(col, row);
        const badgeColor =
          sum.state === "BURNING_OIL" ? "#fb923c" :
          sum.state === "ELECTRIFIED" ? "#38bdf8" :
          sum.state === "OIL" ? "#c084fc" :
          sum.state === "WATER" ? "#7dd3fc" : "#64748b";
        const canTarget = Boolean(
          selectedInfo &&
          (selectedInfo.targetMode === "TILE" || (selectedInfo.targetMode === "ENEMY" && enemy))
        );
        const snareable = enemy && !enemy.isBoss && !enemy.isPylon && (enemy.hp / enemy.maxHp) <= 0.30;
        const isHit = this.hitTileKey === `${col},${row}`;
        const shortBadge = selectedCard && canTarget ? e.getTileShortBadge(col, row, selectedCard) : null;
        const curPct = enemy ? Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100)) : 0;
        const prevPct = enemy ? (this._prevHpMap.get(enemy.uid) ?? curPct) : curPct;
        if (enemy) this._prevHpMap.set(enemy.uid, curPct);

        tilesHtml.push(`
          <div class="tf-tile ${canTarget ? "targetable" : ""}" data-tile-col="${col}" data-tile-row="${row}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
              <span class="tf-tile-badge" style="color:${badgeColor};">${sum.state}</span>
              ${shortBadge ? `<span class="tf-forecast-chip" style="color:${shortBadge.color};">${shortBadge.text}</span>` : ""}
              ${enemy ? `<span class="tf-tile-badge tf-mono ${enemy.intent?.dmg ? "intent-atk" : ""}" style="color:#fbbf24;">${enemy.intent?.label || ""} ${enemy.intent?.dmg ? `⚔️${enemy.intent.dmg}` : enemy.intent?.value ? `🛡️+${enemy.intent.value}` : ""}</span>` : ""}
            </div>
            ${enemy ? `
              <div class="tf-enemy-card ${enemy.isBoss ? "boss" : ""} ${enemy.phase2 ? "phase2" : ""} ${snareable ? "snareable" : ""} ${isHit ? "hit" : ""}">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;">
                  <span style="color:${enemy.color};">${enemy.icon} ${enemy.name}</span>
                  <span class="tf-mono">${enemy.hp}/${enemy.maxHp}</span>
                </div>
                <div class="tf-hp-track">
                  <div class="tf-hp-trail" data-hp-trail="1" data-target-width="${curPct}%" style="width:${Math.max(curPct, prevPct)}%;"></div>
                  <div class="tf-hp-fill" style="width:${curPct}%;background:${enemy.isBoss ? "#ef4444" : "#f87171"};"></div>
                </div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;font-size:9px;">
                  ${enemy.shield > 0 ? `<span style="color:#60a5fa;font-weight:800;">🛡️${enemy.shield}</span>` : ""}
                  ${enemy.phase2 ? `<span style="color:#fca5a5;font-weight:800;">💢PHASE 2</span>` : ""}
                  ${enemy.isBoss && bossHasPylons ? `<span style="color:#38bdf8;font-weight:800;">🔷 PYLON WARD (-50%)</span>` : ""}
                  ${enemy.wetTimer > 0 ? `<span style="color:#7dd3fc;">💧Wet</span>` : ""}
                  ${enemy.oiledTimer > 0 ? `<span style="color:#c084fc;">🛢️Oiled</span>` : ""}
                  ${enemy.burnTimer > 0 ? `<span style="color:#fb923c;">🔥Burn</span>` : ""}
                  ${enemy.steamedTimer > 0 ? `<span style="color:#e2e8f0;">💨Steamed (-30%)</span>` : ""}
                  ${enemy.stunTimer > 0 ? `<span style="color:#fde047;">⚡Stun</span>` : ""}
                  ${snareable ? `<button class="tf-btn" data-quick-snare="${enemy.uid}" ${e.mana < 1 || e.isResolving ? "disabled" : ""} style="padding:1px 6px;font-size:9px;background:#0f3a36;border-color:#2dd4bf;color:#5eead4;">🕸️ SNARE (1⚡)</button>` : ""}
                </div>
              </div>
            ` : `<div style="font-size:10px;color:rgba(148,163,184,0.4);text-align:center;margin:auto 0;">(${col + 1},${row + 1})</div>`}
          </div>
        `);
      }
    }

    const anyPlayable = e.hand.some((c) => e.mana >= getCardDisplay(c).cost);

    return `
      <div class="tf-main-grid">
        <div class="tf-panel">
          <div class="tf-panel-title">
            <span>Active Party (3 Slots)</span>
            <span style="color:#64748b;">Leader: #${e.selectedPartySlot + 1}</span>
          </div>
          ${party.map((m, idx) => {
            const t1 = TF_TRAITS[m.traitId];
            const t2 = m.fusedTraitId ? TF_TRAITS[m.fusedTraitId] : null;
            const isSel = idx === e.selectedPartySlot;
            const isPulsing = this.pulsedCreatureUid === m.uid;
            const mCurPct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
            const mPrevPct = this._prevHpMap.get(m.uid) ?? mCurPct;
            this._prevHpMap.set(m.uid, mCurPct);
            return `
              <div class="tf-party-slot ${isSel ? "selected" : ""} ${isPulsing ? "pulsing" : ""} ${m.hp <= 0 ? "dead" : ""}" data-party-slot="${idx}" data-party-uid="${m.uid}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                  <strong style="color:${m.color};font-size:12px;">${m.icon} ${m.name} <span style="color:#fde047;">${"★".repeat(m.starTier)}</span></strong>
                  <span class="tf-mono" style="font-size:11px;">${isPulsing ? `<span style="color:#fde047;font-weight:900;margin-right:4px;">⚡ TRIGGER</span>` : ""}ATK ${m.atk + (m.tempAtk || 0)} · 🛡️${m.shield}</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <div class="tf-hp-track" style="flex:1;">
                    <div class="tf-hp-trail" data-hp-trail="1" data-target-width="${mCurPct}%" style="width:${Math.max(mCurPct, mPrevPct)}%;"></div>
                    <div class="tf-hp-fill" style="width:${mCurPct}%;background:#22c55e;"></div>
                  </div>
                  <span class="tf-mono" style="font-size:10px;color:#cbd5e1;">${m.hp}/${m.maxHp}</span>
                </div>
                ${t1 ? `<div class="tf-trait-pill"><strong style="color:${t1.color};">${t1.name}</strong> <span style="color:#94a3b8;">[${t1.triggerLabel}]</span></div>` : ""}
                ${t2 ? `<div class="tf-trait-pill"><strong style="color:${t2.color};">+ ${t2.name}</strong> <span style="color:#94a3b8;">[${t2.triggerLabel}]</span></div>` : ""}
              </div>
            `;
          }).join("")}
          <div class="tf-resonance-bar">
            <div style="font-size:10px;font-weight:800;color:#94a3b8;letter-spacing:0.04em;">PARTY RESONANCES</div>
            ${resonances.length > 0
              ? resonances.map((r) => `
                <div class="tf-resonance-pill" style="border-color:${r.color};">
                  <strong style="color:${r.color};">✦ ${r.name}</strong>
                  <div style="color:#cbd5e1;">${r.desc}</div>
                </div>
              `).join("")
              : `<div style="font-size:10px;color:#64748b;">Pair matching elements (e.g., Fire+Storm, Oil+Fire, Water+Storm) for Party Resonances.</div>`
            }
          </div>
        </div>

        <div class="tf-panel">
          <div class="tf-panel-title">
            <span>Enemy Arena Grid (3×2)</span>
            <span style="color:${selectedInfo ? "#fde047" : "#64748b"};">
              ${selectedInfo ? `Target ${selectedInfo.targetMode}: ${selectedInfo.name}` : "Select a card below"}
            </span>
          </div>
          <div class="tf-arena-wrap ${e.flashSurgeActive ? "flash-surge" : ""} ${selectedInfo ? "cast-ready" : ""} ${this.arenaKick ? "impact-kick" : ""}">
            <canvas class="tf-arena-canvas" id="tf-arena-canvas" width="${ARENA_W}" height="${ARENA_H}"></canvas>
            <div class="tf-arena-grid" id="tf-arena-grid">
              ${tilesHtml.join("")}
            </div>
            <svg id="tf-preview-svg" class="tf-beam-svg" style="z-index:20;" aria-hidden="true"></svg>
            ${this.impactCallout ? `
              <div class="tf-impact-callout" style="color:${this.impactCallout.color};">
                <div style="font-size:16px;font-weight:900;letter-spacing:0.05em;">${this.impactCallout.title}</div>
                ${this.impactCallout.detail ? `<div style="font-size:11px;color:#e2e8f0;margin-top:2px;">${this.impactCallout.detail}</div>` : ""}
              </div>
            ` : ""}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:#94a3b8;">
            <span>Combos: Water+⚡=CONDUCT · Water+🔥=STEAM VEIL · Oil+🔥=INFERNO · Burn/Oil+⚡=OVERLOAD · Shove=Collision</span>
            ${!e.flashSurgeUsedFloor ? `<button class="tf-btn gold" id="tf-flash-burst" ${e.isResolving ? "disabled" : ""}>⚡ Flash Surge Burst (+1 Mana)</button>` : ""}
          </div>
        </div>

        <div class="tf-panel">
          <div class="tf-chain-banner ${chainTierClass}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:800;color:#e9d5ff;">SIRALIM CHAIN</span>
              <span class="tf-mono tf-chain-num ${e.chainCount > 0 ? "tick" : ""}" data-chain-tick="${this._chainTickKey}" style="color:${chainColor};">CHAIN x${e.chainCount}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#cbd5e1;">
              <span>Next Surge:</span>
              <strong style="color:#93c5fd;">${nextMilestone}</strong>
            </div>
            <div class="tf-mono" style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#cbd5e1;">
              <span>🔥 ${e.lastCascadeDmg || 0} DMG · ⚡ ${e.lastCascadeReactions || 0} React</span>
              <strong style="color:${chainColor};">×${(1 + e.chainCount * 0.15).toFixed(2)} Mult</strong>
            </div>
            <div class="tf-hp-track" style="height:5px;">
              <div class="tf-hp-fill" style="width:${Math.min(100, (e.chainCount / 12) * 100)}%;background:linear-gradient(90deg,${chainColor},#fde047);"></div>
            </div>
          </div>
          <div class="tf-panel-title">
            <span>Trigger Chronicle</span>
            <span class="tf-mono" style="color:#64748b;">Turn ${e.turnNum}</span>
          </div>
          <div class="tf-log" id="tf-log">
            ${e.logs.map((l) => `<div class="${l.cls}">${l.text}</div>`).join("")}
          </div>
        </div>
      </div>

      <div class="tf-hand-bar">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="tf-stat tf-mono" style="background:#1e3a8a;border-color:#60a5fa;color:#fff;font-size:12px;">
              💎 MANA ${e.mana}/${e.maxMana}
            </span>
            <button class="tf-btn tf-mono" data-open-deck="1" style="padding:3px 8px;font-size:11px;">Draw: ${e.drawPile.length}</button>
            <button class="tf-btn tf-mono" data-open-deck="1" style="padding:3px 8px;font-size:11px;">Discard: ${e.discardPile.length}</button>
            <span class="tf-stat tf-mono">Eggs: ${e.pendingEggs.length} 🥚</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            ${e.getSnareableEnemies().length > 0 ? `<button class="tf-btn" id="tf-quick-snare-bar" ${e.mana < 1 || e.isResolving ? "disabled" : ""} style="background:#0f3a36;border-color:#2dd4bf;color:#5eead4;">🕸️ Catch Snareable (1⚡)</button>` : ""}
            <button class="tf-btn danger ${!anyPlayable && !e.isResolving ? "ready-end" : ""}" id="tf-end-turn" ${e.isResolving ? "disabled" : ""}>End Turn →</button>
          </div>
        </div>

        <div class="tf-hand-cards">
          ${e.hand.length === 0 ? `<div style="font-size:12px;color:#64748b;padding:12px;">Hand empty — click End Turn to resolve enemies & draw 5 cards.</div>` : ""}
          ${e.hand.map((card, cIdx) => {
            const info = getCardDisplay(card);
            const cantAfford = e.mana < info.cost || e.isResolving;
            const isSel = e.selectedCardUid === card.uid;
            const isFoil = (card.tier || 1) >= 2 || card.corrupted || card.kind === "SUMMON";
            const mid = (e.hand.length - 1) / 2;
            const offset = cIdx - mid;
            const fanRot = (offset * 1.4).toFixed(2);
            const fanY = (Math.abs(offset) * 1.8).toFixed(1);
            return `
              <button class="tf-card ${isSel ? "selected" : ""} ${isFoil ? "foil" : ""}" data-card-uid="${card.uid}" ${cantAfford ? "disabled" : ""} style="border-color:${isSel ? "#fde047" : info.color};--fan-rot:${fanRot}deg;--fan-y:${fanY}px;">
                <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
                  <span style="font-size:11px;font-weight:800;color:${info.color};">${info.icon} ${info.name}</span>
                  <span class="tf-mono" style="background:#0b1220;border:1px solid #3b82f6;border-radius:999px;padding:1px 6px;font-size:11px;font-weight:800;color:#93c5fd;">${info.cost}</span>
                </div>
                <div style="font-size:10px;color:#cbd5e1;line-height:1.35;">${info.desc}</div>
                <div style="display:flex;justify-content:space-between;font-size:9px;color:#94a3b8;">
                  <span>[${cIdx + 1}] ${info.kind}</span>
                  <span>${info.targetMode === "NONE" ? "Instant" : `Target: ${info.targetMode}`}</span>
                </div>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  _renderVictoryHtml() {
    const e = this.engine;
    const drops = e.forgeGame.altarDrops;
    return `
      <div class="tf-intermission">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <div style="font-size:17px;font-weight:900;color:#4ade80;">BATTLE ${e.battleNum}/4 CLEARED!</div>
            <div style="font-size:12px;color:#94a3b8;">Loot dropped onto the Altar with PoE Loot Beams. Collect Gems or visit Forge/Shop.</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="tf-btn gold" id="tf-vic-hub">⚒️ Forge, Shop & Fusion</button>
            <button class="tf-btn primary" id="tf-vic-next">⚔️ Next Battle (${e.battleNum + 1}/4)</button>
          </div>
        </div>

        ${e.lastHatched.length > 0 ? `
          <div style="background:#0f2422;border:1px solid #2dd4bf;border-radius:8px;padding:10px;display:flex;flex-direction:column;gap:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
              <span style="font-size:13px;font-weight:800;color:#5eead4;">🥚 Mutated Eggs Captured (${e.lastHatched.length}) — Tap 3× to Hatch & Add to Party</span>
              ${e.lastHatched.some((m) => (this._eggTaps.get(m.uid) || 0) < 3) ? `<button class="tf-btn" id="tf-crack-all-eggs" style="background:#134e4a;border-color:#2dd4bf;color:#99f6e4;font-size:11px;">✨ Crack All Eggs</button>` : ""}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${e.lastHatched.map((m) => {
                const taps = this._eggTaps.get(m.uid) || 0;
                const revealed = taps >= 3;
                if (!revealed) {
                  const wobble = this._crackingEggUid === m.uid ? "cracking" : "";
                  return `
                    <div class="tf-egg-pod ${wobble}" data-egg-pod="${m.uid}">
                      <div>
                        <strong style="color:#5eead4;">🥚 Mutated Capture Egg · ${taps === 0 ? "Pulsing Shell" : taps === 1 ? "Hairline Fracture!" : "Glow Bursting — One More Tap!"}</strong>
                        <div style="font-size:11px;color:#99f6e4;">Summon Card queued for Deck · Tap to crack open (${taps}/3)</div>
                      </div>
                      <button class="tf-btn gold" data-crack-egg="${m.uid}">🔨 Crack Egg (${taps}/3)</button>
                    </div>
                  `;
                }
                const curSlot = e.partyUids.indexOf(m.uid);
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:#081716;border:1px solid ${m.color};box-shadow:0 0 14px ${m.color}44;border-radius:6px;padding:7px 9px;">
                    <div>
                      <strong style="color:${m.color};">${m.icon} ${m.name} (${m.starTier}★ · HP ${m.maxHp} · ATK ${m.atk})</strong>
                      <div style="font-size:11px;color:#cbd5e1;">Traits: ${TF_TRAITS[m.traitId]?.name} + ${TF_TRAITS[m.fusedTraitId]?.name}</div>
                    </div>
                    <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
                      <span style="font-size:11px;color:#94a3b8;">Add to Party:</span>
                      ${[0, 1, 2].map((s) => {
                        const occupant = e.roster.find((r) => r.uid === e.partyUids[s]);
                        return `<button class="tf-btn ${curSlot === s ? "active" : "primary"}" data-assign-slot="${s}" data-assign-mon="${m.uid}" style="font-size:11px;padding:4px 8px;">${curSlot === s ? `✓ Slot ${s + 1}` : `Slot ${s + 1} (${occupant?.name.split(" ")[0] || "Empty"})`}</button>`;
                      }).join("")}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}

        <div class="tf-panel-title"><span>Altar Loot Drops (${drops.length})</span><button class="tf-btn" id="tf-collect-all" ${drops.length === 0 ? "disabled" : ""}>Collect All to Forge</button></div>
        <div class="tf-forge-grid">
          ${drops.length === 0 ? `<div style="font-size:12px;color:#64748b;">All drops collected to Forge tray.</div>` : ""}
          ${drops.map((d) => `
            <div class="tf-slot-box" data-collect-uid="${d.uid}" style="border-color:${d.color};box-shadow:0 0 12px ${d.color}33;">
              <strong style="color:${d.color};">${d.icon} T${d.tier} ${d.name}</strong>
              <span style="color:#94a3b8;">Click to store in Forge Grid</span>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  _renderDefeatHtml() {
    const e = this.engine;
    return `
      <div class="tf-intermission" style="align-items:center;text-align:center;padding:28px;">
        <div style="font-size:20px;font-weight:900;color:#f87171;">EXPEDITION FALLEN</div>
        <div style="font-size:13px;color:#cbd5e1;">
          Reached Floor ${e.floorNum} Battle ${e.battleNum} · Kills: ${e.totalKills} · Best Chain: x${e.bestChain}
        </div>
        <button class="tf-btn primary" id="tf-restart-run">Restart Seed (${e.seedStr})</button>
      </div>
    `;
  }

  _renderIntermissionHtml() {
    const e = this.engine;
    const tab = e.intermissionTab;
    return `
      <div class="tf-intermission">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <div style="font-size:16px;font-weight:900;color:#fde047;">
              ${e.battleNum === 4 ? `FLOOR ${e.floorNum} CLEARED — CAMP & VAAL FORGE` : `INTERMISSION — FLOOR ${e.floorNum}`}
            </div>
            <div style="font-size:11px;color:#94a3b8;">Craft & Vaal-Corrupt Spell Gems, Buy & Merge Monsters, Pull Mythic Pity Packs, or Fuse Traits.</div>
          </div>
          <button class="tf-btn primary" id="tf-deploy-next">
            ⚔️ Deploy ${e.battleNum >= 4 ? `Floor ${e.floorNum + 1} Battle 1` : `Battle ${e.battleNum + 1}/4`}
          </button>
        </div>

        <div class="tf-tabs">
          <button class="tf-btn ${tab === "FORGE" ? "active" : ""}" data-tab="FORGE">🔥 Vaal Forge (${e.forgeGame.altarDrops.length} Drops)</button>
          <button class="tf-btn ${tab === "SHOP" ? "active" : ""}" data-tab="SHOP">🛒 Nether Shop (${e.gold}g)</button>
          <button class="tf-btn ${tab === "PITY" ? "active" : ""}" data-tab="PITY">🔮 Pity Packs & Idols (${e.forgeGame.shards} Shards)</button>
          <button class="tf-btn ${tab === "FUSION" ? "active" : ""}" data-tab="FUSION">🧬 Siralim Fusion & Party</button>
        </div>

        ${tab === "FORGE" ? this._renderForgeTab() : ""}
        ${tab === "SHOP" ? this._renderShopTab() : ""}
        ${tab === "PITY" ? this._renderPityTab() : ""}
        ${tab === "FUSION" ? this._renderFusionTab() : ""}
      </div>
    `;
  }

  _renderForgeTab() {
    const e = this.engine;
    const fg = e.forgeGame;
    const selItem = fg.selectedSlot !== null ? fg.mergeGrid[fg.selectedSlot] : null;
    const noBrick = fg.equippedIdols.includes("vaal");
    const deckGems = e.masterDeck.filter((c) => CARD_DEFS[c.defId]?.kind === "SPELL_GEM");

    return `
      ${e.forgeBanner ? `<div style="font-size:12px;color:#fde047;background:#1d180c;border:1px solid #854d0e;padding:6px 10px;border-radius:6px;">${e.forgeBanner}</div>` : ""}
      <div class="tf-panel-title">
        <span>Altar Drops (${fg.altarDrops.length})</span>
        <button class="tf-btn" id="tf-collect-all" ${fg.altarDrops.length === 0 ? "disabled" : ""}>Collect All to Grid</button>
      </div>
      <div class="tf-forge-grid">
        ${fg.altarDrops.map((d) => `
          <div class="tf-slot-box" data-collect-uid="${d.uid}" style="border-color:${d.color};">
            <strong style="color:${d.color};">${d.icon} T${d.tier} ${d.name}</strong>
            <span style="color:#94a3b8;">Click to Collect</span>
          </div>
        `).join("")}
      </div>

      <div class="tf-panel-title">
        <span>12-Slot 2-Merge Upgrade Grid (Click two matching Tier Gems to Merge up to T7)</span>
      </div>
      <div class="tf-forge-grid">
        ${fg.mergeGrid.map((item, idx) => {
          const isSel = fg.selectedSlot === idx;
          const isCharging = this.vaalRitual?.phase === "CHARGING" && this.vaalRitual.slotIdx === idx;
          const isBricked = !item && this.brickedSlot?.idx === idx;
          const isBlessed = Boolean(item && (item.corrupted || this.blessedSlotIdx === idx));
          if (isBricked) {
            return `
              <div class="tf-slot-box vaal-bricked" data-forge-slot="${idx}">
                <strong>🪨 SHATTERED ASH</strong>
                <span class="tf-mono" style="font-size:10px;">Vaal Bricked (+Shards)</span>
              </div>
            `;
          }
          if (!item) {
            return `<div class="tf-slot-box" data-forge-slot="${idx}" style="opacity:0.35;justify-content:center;align-items:center;">Empty</div>`;
          }
          return `
            <div class="tf-slot-box ${isSel ? "selected" : ""} ${isCharging ? "vaal-charging" : ""} ${isBlessed ? "vaal-blessed" : ""}" data-forge-slot="${idx}" style="border-color:${isSel ? "#fde047" : item.color};">
              <strong style="color:${item.color};">${item.icon} T${item.tier} ${item.name}</strong>
              <span class="tf-mono" style="color:${item.corrupted ? "#f472b6" : "#94a3b8"};">${isCharging ? "⚡ VAAL CHANNELING..." : item.corrupted ? "VAAL BLESSED 2.5x" : `Val ${item.value}g`}</span>
            </div>
          `;
        }).join("")}
      </div>

      ${selItem ? `
        <div class="tf-panel" style="background:#101728;border-color:#c084fc;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <strong style="color:${selItem.color};">Selected: ${selItem.icon} T${selItem.tier} ${selItem.name}</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="tf-btn vaal" id="tf-btn-vaal" ${selItem.corrupted || this.vaalRitual ? "disabled" : ""}>
                ${this.vaalRitual ? "⚡ Channeling Vaal Orb..." : `⚡ Vaal Corrupt (${noBrick ? "0% Brick [Idol] | 55% 2.5x | 45% +1 Tier" : "25% Brick | 30% 2.5x | 45% +1 Tier"})`}
              </button>
              <button class="tf-btn" id="tf-btn-salvage" ${this.vaalRitual ? "disabled" : ""}>🔮 Salvage (+${selItem.tier * 6} Shards)</button>
            </div>
          </div>
          <div style="font-size:11px;color:#cbd5e1;">Infuse this Forge Gem into a Spell Gem in your Deck:</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${deckGems.map((c) => {
              const info = getCardDisplay(c);
              return `<button class="tf-btn primary" data-infuse-card="${c.uid}" ${this.vaalRitual ? "disabled" : ""}>${info.icon} ${info.name} (T${c.tier || 1})</button>`;
            }).join("")}
          </div>
        </div>
      ` : ""}
    `;
  }

  _renderShopTab() {
    const e = this.engine;
    const g = e.shopGame;
    const rerollCost = Math.max(0, (g.freeRerolls > 0 ? 0 : 3) - (g.relics.some((r) => r.id === "merchant_seal") ? 1 : 0));

    return `
      ${e.shopBanner ? `<div style="font-size:12px;color:#fde047;background:#1d180c;border:1px solid #854d0e;padding:6px 10px;border-radius:6px;">${e.shopBanner}</div>` : ""}
      ${g.offeredRelics.length > 0 ? `
        <div class="tf-panel-title"><span>Choose 1 Nether Relic</span></div>
        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">
          ${g.offeredRelics.map((r, idx) => `
            <button class="tf-slot-box" data-relic-idx="${idx}" style="border-color:${r.color};text-align:left;color:#e2e8f0;">
              <strong style="color:${r.color};">${r.icon} ${r.name}</strong>
              <span style="color:#cbd5e1;">${r.desc}</span>
            </button>
          `).join("")}
        </div>
      ` : ""}

      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="display:flex;gap:6px;align-items:center;">
          <button class="tf-btn gold" id="tf-shop-reroll" ${g.rollState !== "IDLE" ? "disabled" : ""}>
            🎲 Reroll (${g.freeRerolls > 0 ? `FREE x${g.freeRerolls}` : `${rerollCost}g`})
          </button>
          <button class="tf-btn" id="tf-shop-cache" ${g.pendingCaches <= 0 || g.rollState !== "IDLE" ? "disabled" : ""}>
            📡 Beacon Cache (${g.pendingCaches})
          </button>
          ${e.cacheStatus ? `<span style="font-size:11px;color:#38bdf8;">${e.cacheStatus}</span>` : ""}
        </div>
        <span class="tf-mono" style="font-size:11px;color:#94a3b8;">Pool: ${g.pool.length} · Banishes left: ${g.banishes} · 3-of-a-kind merges 1★→2★→3★</span>
      </div>

      <div class="tf-forge-grid">
        ${g.shopSlots.map((id, idx) => {
          if (!id) return `<div class="tf-slot-box" style="opacity:0.35;justify-content:center;align-items:center;">EMPTY</div>`;
          const info = getShopDisplayInfo(id);
          const ownedT1 = g.player.weapons.filter((w) => w.id === id && w.tier === 1).length;
          return `
            <div class="tf-slot-box">
              <div>
                <div style="display:flex;justify-content:space-between;">
                  <strong style="color:${info.weapon.color};">${info.label}</strong>
                  <span style="color:#fde047;font-weight:800;">${info.cost}g</span>
                </div>
                <div style="font-size:10px;color:#94a3b8;margin-top:3px;">${info.sub}</div>
                ${ownedT1 > 0 ? `<div style="color:#4ade80;font-weight:800;margin-top:3px;">Owned 1★: ${ownedT1}/3</div>` : ""}
              </div>
              <div style="display:flex;gap:6px;">
                <button class="tf-btn primary" data-buy-idx="${idx}" ${e.gold < info.cost ? "disabled" : ""}>Buy</button>
                <button class="tf-btn danger" data-banish-idx="${idx}" ${g.banishes <= 0 ? "disabled" : ""}>Banish</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <div class="tf-panel-title"><span>Shop Modules & Relics (${g.player.weapons.length}/6 Slots)</span></div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
        ${g.player.weapons.map((w) => {
          const info = getShopDisplayInfo(w.id);
          const refund = Math.max(1, Math.floor((info.cost * Math.pow(2.5, w.tier - 1)) * 0.6));
          return `
            <div class="tf-slot-box" style="min-height:54px;">
              <div style="display:flex;justify-content:space-between;">
                <strong style="color:${info.weapon.color};">${info.label}</strong>
                <span style="color:#fde047;">${"★".repeat(w.tier)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:10px;color:#94a3b8;">${WEAPON_DEFS[w.id].name}</span>
                <button class="tf-btn" data-sell-uid="${w.uid}" ${g.player.weapons.length <= 1 ? "disabled" : ""}>Sell +${refund}g</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  _renderPityTab() {
    const e = this.engine;
    const fg = e.forgeGame;
    const softEff = Math.max(2, fg.softPity - (fg.equippedIdols.includes("pity") ? 4 : 0));

    return `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="tf-panel">
          <div class="tf-panel-title">
            <span>Mythic Monster Pack (Gacha Pity)</span>
            <span class="tf-mono" style="color:#fde047;">${fg.pity}/${fg.hardPity}</span>
          </div>
          <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">
            Soft Pity ramps from <strong>${softEff}</strong> · Hard Pity guarantees Tier 5+ at <strong>10</strong>.<br/>
            50/50 Status: <strong style="color:${fg.guaranteeNextFeatured ? "#4ade80" : "#fbbf24"};">${fg.guaranteeNextFeatured ? "GUARANTEED FEATURED (T6+ 2★)" : "50/50 Featured"}</strong>
          </div>
          <div class="tf-hp-track" style="height:10px;">
            <div class="tf-hp-fill" style="width:${Math.min(100, (fg.pity / fg.hardPity) * 100)}%;background:linear-gradient(90deg,#38bdf8,#f59e0b);"></div>
          </div>
          <button class="tf-btn gold" id="tf-open-pack" ${fg.shards < 15 || this.packRitual ? "disabled" : ""}>
            ${this.packRitual ? `🔮 Cracking Vault Seal (${this.packRitual.stage}/3)...` : "🔮 Summon Mythic Pack (15 Shards)"}
          </button>
          ${this.packRitual ? `
            <div class="tf-egg-pod cracking" style="border-color:#fde047;background:radial-gradient(circle,#3b1754,#140c24);">
              <strong style="color:#fde047;">✨ MYTHIC VAULT RESONATING · TAP ${this.packRitual.stage}/3</strong>
              <span class="tf-mono" style="font-size:11px;color:#f5d0fe;">Loot Beam Charging...</span>
            </div>
          ` : ""}
          ${this.packSpotlight ? `
            <div class="tf-trait-pill" style="border-color:${this.packSpotlight.color};box-shadow:0 0 18px ${this.packSpotlight.color}55;background:#10172a;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="color:${this.packSpotlight.color};font-size:12px;">✨ [T${this.packSpotlight.tier}] ${this.packSpotlight.monster.icon} ${this.packSpotlight.monster.name} (${this.packSpotlight.monster.starTier}★)</strong>
                <div style="display:flex;gap:4px;">
                  ${[0, 1, 2].map((s) => `<button class="tf-btn ${e.partyUids[s] === this.packSpotlight.monster.uid ? "active" : "primary"}" data-assign-slot="${s}" data-assign-mon="${this.packSpotlight.monster.uid}" style="padding:2px 6px;font-size:10px;">Slot ${s + 1}</button>`).join("")}
                </div>
              </div>
              <div style="font-size:10px;color:#cbd5e1;margin-top:2px;">
                ${TF_TRAITS[this.packSpotlight.monster.traitId]?.name || ""}${this.packSpotlight.monster.fusedTraitId ? ` + ${TF_TRAITS[this.packSpotlight.monster.fusedTraitId]?.name}` : ""}
              </div>
            </div>
          ` : ""}
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${e.lastPackResults.map((p) => `
              <div class="tf-trait-pill" style="border-color:${p.color};">
                <strong style="color:${p.color};">[T${p.tier}] ${p.monster.icon} ${p.monster.name} (${p.monster.starTier}★)</strong>
                ${p.monster.fusedTraitId ? ` + ${TF_TRAITS[p.monster.fusedTraitId]?.name}` : ""}
              </div>
            `).join("")}
          </div>
        </div>

        <div class="tf-panel">
          <div class="tf-panel-title">
            <span>PoE Idol Mutators (Equip up to 3)</span>
            <span class="tf-mono">${fg.equippedIdols.length}/3 Equipped</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr;gap:6px;">
            ${VB_CONFIG.IDOLS.map((idol) => {
              const owned = fg.ownedIdols.includes(idol.id);
              const eq = fg.equippedIdols.includes(idol.id);
              return `
                <div class="tf-slot-box" data-idol-id="${idol.id}" style="min-height:46px;border-color:${eq ? "#fde047" : owned ? "#60a5fa" : "#2d3b59"};">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong style="color:${eq ? "#fde047" : "#e2e8f0"};">${idol.name}</strong>
                    <span class="tf-mono" style="font-size:10px;color:${eq ? "#4ade80" : owned ? "#93c5fd" : "#c084fc"};">
                      ${eq ? "EQUIPPED" : owned ? "CLICK TO EQUIP" : `UNLOCK: ${idol.cost} Shards`}
                    </span>
                  </div>
                  <div style="font-size:10px;color:#94a3b8;">${idol.desc}</div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  _renderFusionTab() {
    const e = this.engine;
    const pA = e.roster.find((m) => m.uid === this.fusionA) || e.roster[0];
    const pB = e.roster.find((m) => m.uid === this.fusionB) || e.roster[1];

    return `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="tf-panel">
          <div class="tf-panel-title">
            <span>Siralim Fusion Station</span>
            <span style="color:${e.fusionReady ? "#4ade80" : "#f87171"};">${e.fusionReady ? "1 Charge Ready" : "Used This Floor"}</span>
          </div>
          <div style="font-size:11px;color:#cbd5e1;">
            Fuse 2 owned Monsters into 1 Hybrid keeping Slot 1's stats & star-tier and inheriting Slot 2's Trait as a secondary passive.
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            <label style="font-size:11px;color:#94a3b8;">Slot 1 (Base Stats & Star Tier):
              <select id="tf-fuse-a" class="tf-btn" style="width:100%;margin-top:3px;">
                ${e.roster.map((m) => `<option value="${m.uid}" ${m.uid === pA?.uid ? "selected" : ""}>${m.icon} ${m.name} (${m.starTier}★ · ${TF_TRAITS[m.traitId]?.name})</option>`).join("")}
              </select>
            </label>
            <label style="font-size:11px;color:#94a3b8;">Slot 2 (Inherited Trait Donor):
              <select id="tf-fuse-b" class="tf-btn" style="width:100%;margin-top:3px;">
                ${e.roster.map((m) => `<option value="${m.uid}" ${m.uid === pB?.uid ? "selected" : ""}>${m.icon} ${m.name} (${m.starTier}★ · ${TF_TRAITS[m.traitId]?.name})</option>`).join("")}
              </select>
            </label>
          </div>
          ${pA && pB && pA !== pB ? `
            <div class="tf-trait-pill" style="border-color:#fde047;">
              Preview: <strong>${pA.name.split(" ")[0]}-${pB.name.split(" ")[0]}</strong> (${pA.starTier}★)<br/>
              Traits: <span style="color:#c084fc;">${TF_TRAITS[pA.traitId]?.name}</span> + <span style="color:#38bdf8;">${TF_TRAITS[pB.traitId]?.name}</span>
            </div>
          ` : ""}
          <button class="tf-btn gold" id="tf-do-fuse" ${!e.fusionReady || e.roster.length <= 3 || !pA || !pB || pA === pB ? "disabled" : ""}>
            🧬 Fuse Monsters (Need ≥4 in Roster)
          </button>
        </div>

        <div class="tf-panel">
          <div class="tf-panel-title"><span>Roster & Party Assignment (${e.roster.length} Owned)</span></div>
          <div style="display:flex;flex-direction:column;gap:5px;max-height:220px;overflow-y:auto;">
            ${e.roster.map((m) => {
              const slotIdx = e.partyUids.indexOf(m.uid);
              return `
                <div class="tf-trait-pill" style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div>
                    <strong style="color:${m.color};">${m.icon} ${m.name} (${m.starTier}★)</strong><br/>
                    <span style="color:#94a3b8;">${TF_TRAITS[m.traitId]?.name}${m.fusedTraitId ? ` + ${TF_TRAITS[m.fusedTraitId]?.name}` : ""}</span>
                  </div>
                  <div style="display:flex;gap:4px;">
                    ${[0, 1, 2].map((s) => `
                      <button class="tf-btn ${slotIdx === s ? "active" : ""}" data-assign-slot="${s}" data-assign-mon="${m.uid}" style="padding:3px 6px;font-size:10px;">S${s + 1}</button>
                    `).join("")}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  _renderDeckModalHtml() {
    const e = this.engine;
    return `
      <div style="position:fixed;inset:0;background:rgba(6,9,15,0.85);z-index:50;display:flex;align-items:center;justify-content:center;padding:16px;">
        <div class="tf-panel" style="max-width:720px;width:100%;max-height:80vh;overflow-y:auto;border-color:#60a5fa;">
          <div class="tf-panel-title">
            <span>Master Deck (${e.masterDeck.length} Cards)</span>
            <button class="tf-btn" id="tf-close-deck">Close</button>
          </div>
          ${e.phase === "COMBAT" ? `
            <div class="tf-mono" style="display:flex;gap:8px;flex-wrap:wrap;font-size:11px;color:#cbd5e1;">
              <span class="tf-stat">Draw Pile: ${e.drawPile.length}</span>
              <span class="tf-stat">Hand: ${e.hand.length}</span>
              <span class="tf-stat">Discard Pile: ${e.discardPile.length}</span>
            </div>
          ` : ""}
          <div class="tf-forge-grid">
            ${e.masterDeck.map((c) => {
              const info = getCardDisplay(c);
              return `
                <div class="tf-slot-box" style="border-color:${info.color};cursor:default;">
                  <strong style="color:${info.color};">${info.icon} ${info.name} (${info.cost})</strong>
                  <span style="font-size:10px;color:#cbd5e1;">${info.desc}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  _bindEvents() {
    const e = this.engine;

    this.root.querySelector("#tf-copy-seed")?.addEventListener("click", async () => {
      const ok = await copyText(e.seedStr);
      if (ok) {
        this._copied = true;
        this.render();
        window.clearTimeout(this._copyTimer);
        this._copyTimer = window.setTimeout(() => {
          if (!this.destroyed) {
            this._copied = false;
            this.render();
          }
        }, 1400);
      }
    });

    this.root.querySelector("#tf-new-seed")?.addEventListener("click", () => {
      const nextSeed = String(Math.floor(10000 + Math.random() * 900000));
      this.onNewSeed?.(nextSeed);
    });

    this.root.querySelector("#tf-btn-mute")?.addEventListener("click", () => {
      audio.toggle();
      this.render();
    });

    this.root.querySelector("#tf-btn-deck")?.addEventListener("click", () => {
      this.showDeckModal = !this.showDeckModal;
      this.render();
    });
    this.root.querySelectorAll("[data-open-deck]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.showDeckModal = true;
        this.render();
      });
    });
    this.root.querySelector("#tf-close-deck")?.addEventListener("click", () => {
      this.showDeckModal = false;
      this.render();
    });

    this.root.querySelector("#tf-end-turn")?.addEventListener("click", () => {
      audio.init();
      e.endTurn();
    });

    this.root.querySelector("#tf-quick-snare-bar")?.addEventListener("click", () => {
      audio.init();
      e.throwQuickSnare();
    });

    this.root.querySelectorAll("[data-quick-snare]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        audio.init();
        e.throwQuickSnare(btn.dataset.quickSnare);
      });
    });

    this.root.querySelector("#tf-flash-burst")?.addEventListener("click", () => {
      audio.init();
      e.triggerFlashSurgeBurst();
    });

    this.root.querySelectorAll("[data-party-slot]").forEach((el) => {
      const idx = Number(el.dataset.partySlot);
      el.addEventListener("click", () => {
        e.selectedPartySlot = idx;
        this.render();
      });
      el.addEventListener("mouseenter", () => {
        const m = e.getActiveParty()[idx];
        if (!m) return;
        const t1 = TF_TRAITS[m.traitId];
        const t2 = m.fusedTraitId ? TF_TRAITS[m.fusedTraitId] : null;
        this._setHover(`${m.name}: [${t1.triggerLabel} → ${t1.effectLabel}]${t2 ? ` + [${t2.triggerLabel} → ${t2.effectLabel}]` : ""}`);
      });
    });

    this.root.querySelectorAll("[data-card-uid]").forEach((btn) => {
      const uid = btn.dataset.cardUid;
      btn.addEventListener("click", () => {
        audio.init();
        e.selectCard(uid);
      });
      btn.addEventListener("mouseenter", () => {
        const c = e.hand.find((x) => x.uid === uid);
        if (c) {
          const info = getCardDisplay(c);
          this._setHover(`${info.name} (Mana ${info.cost}): ${info.desc}`);
          if (info.targetMode === "NONE") {
            this.root.querySelectorAll(".tf-party-slot:not(.dead)").forEach((slot) => slot.classList.add("drop-ready"));
          }
        }
      });
      btn.addEventListener("mousemove", (ev) => {
        if (btn.disabled) return;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
        const rect = btn.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;
        const rx = (-ny * 7).toFixed(2);
        const ry = (nx * 9).toFixed(2);
        btn.style.transform = `perspective(520px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-6px) scale(1.03)`;
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "";
        this.root.querySelectorAll(".tf-party-slot.drop-ready").forEach((slot) => slot.classList.remove("drop-ready"));
      });
    });

    this.root.querySelectorAll("[data-tile-col]").forEach((el) => {
      const col = Number(el.dataset.tileCol);
      const row = Number(el.dataset.tileRow);
      el.addEventListener("click", () => {
        audio.init();
        e.playCardOnTile(col, row);
      });
      el.addEventListener("mouseenter", () => {
        const selectedCard = e.selectedCardUid ? e.hand.find((c) => c.uid === e.selectedCardUid) : null;
        this._setHover(e.getTileForecast(col, row, selectedCard));
        const linked = e.getChainPreviewTiles(col, row, selectedCard);
        this.root.querySelectorAll("[data-tile-col]").forEach((tile) => {
          const k = `${tile.dataset.tileCol},${tile.dataset.tileRow}`;
          tile.classList.toggle("chain-linked", linked.has(k));
        });

        const previewSvg = this.root.querySelector("#tf-preview-svg");
        const arenaWrap = this.root.querySelector(".tf-arena-wrap");
        if (previewSvg && arenaWrap) {
          if (linked.size === 0) {
            previewSvg.innerHTML = "";
            return;
          }
          const wrapRect = arenaWrap.getBoundingClientRect();
          const srcRect = el.getBoundingClientRect();
          if (!wrapRect.width || !srcRect.width) return;
          const sx = srcRect.left - wrapRect.left + srcRect.width * 0.5;
          const sy = srcRect.top - wrapRect.top + srcRect.height * 0.5;
          const arcColor = selectedCard ? (getCardDisplay(selectedCard).color || "#38bdf8") : "#38bdf8";
          const paths = [];
          linked.forEach((key) => {
            const [lc, lr] = key.split(",");
            if (Number(lc) === col && Number(lr) === row) return;
            const dstEl = this.root.querySelector(`[data-tile-col="${lc}"][data-tile-row="${lr}"]`);
            if (!dstEl) return;
            const dRect = dstEl.getBoundingClientRect();
            const dx = dRect.left - wrapRect.left + dRect.width * 0.5;
            const dy = dRect.top - wrapRect.top + dRect.height * 0.5;
            const cx = (sx + dx) * 0.5;
            const cy = Math.min(sy, dy) - 22;
            paths.push(
              `<path class="tf-preview-arc" d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)}" fill="none" stroke="${arcColor}" stroke-width="2.5" stroke-opacity="0.88" stroke-linecap="round" />` +
              `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5" fill="${arcColor}" fill-opacity="0.85" />`
            );
          });
          previewSvg.innerHTML = paths.join("");
        }
      });
    });
    this.root.querySelector("#tf-arena-grid")?.addEventListener("mouseleave", () => {
      this.root.querySelectorAll("[data-tile-col].chain-linked").forEach((tile) => {
        tile.classList.remove("chain-linked");
      });
      const previewSvg = this.root.querySelector("#tf-preview-svg");
      if (previewSvg) previewSvg.innerHTML = "";
    });

    // Victory / Intermission bindings
    this.root.querySelector("#tf-vic-next")?.addEventListener("click", () => e.advanceFromVictory(false));
    this.root.querySelector("#tf-vic-hub")?.addEventListener("click", () => e.advanceFromVictory(true));
    this.root.querySelector("#tf-deploy-next")?.addEventListener("click", () => e.deployNextBattleFromIntermission());
    this.root.querySelector("#tf-restart-run")?.addEventListener("click", () => this.onNewSeed?.(e.seedStr));

    this.root.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        e.intermissionTab = btn.dataset.tab;
        this.render();
      });
    });

    this.root.querySelectorAll("[data-collect-uid]").forEach((el) => {
      el.addEventListener("click", () => {
        audio.init();
        e.collectAltarDrop(Number(el.dataset.collectUid));
      });
    });
    this.root.querySelector("#tf-collect-all")?.addEventListener("click", () => {
      audio.init();
      e.collectAllAltarDrops();
    });

    this.root.querySelectorAll("[data-forge-slot]").forEach((el) => {
      el.addEventListener("click", () => {
        audio.init();
        e.selectForgeSlot(Number(el.dataset.forgeSlot));
      });
    });

    const vaalBtn = this.root.querySelector("#tf-btn-vaal");
    if (vaalBtn) {
      vaalBtn.addEventListener("click", () => {
        audio.init();
        this._triggerVaalRitual();
      });
      vaalBtn.addEventListener("mouseenter", () => {
        const noBrick = e.forgeGame.equippedIdols.includes("vaal");
        this._setHover(
          noBrick
            ? "Vaal Orb Odds (Idol Protected!): 0% Brick | 55% 2.5x Value | 45% +1 Tier."
            : "Vaal Orb Odds: 25% Brick (destroys gem -> +Shards) | 30% 2.5x Value | 45% +1 Tier."
        );
      });
    }

    this.root.querySelectorAll("[data-crack-egg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        this._crackEgg(btn.dataset.crackEgg);
      });
    });
    this.root.querySelector("#tf-crack-all-eggs")?.addEventListener("click", () => {
      audio.init();
      for (const m of e.lastHatched) {
        this._eggTaps.set(m.uid, 3);
      }
      audio.playTapChest(3, true);
      audio.playLootBeam(5);
      const rect = this.root.getBoundingClientRect();
      this.fx.spawnBeam(rect.width * 0.5, rect.height * 0.42, "#2dd4bf", 5);
      this.fx.spawnRing(rect.width * 0.5, rect.height * 0.42, 95, "#2dd4bf");
      this.render();
    });

    this.root.querySelector("#tf-btn-salvage")?.addEventListener("click", () => {
      audio.init();
      e.salvageSelectedForgeGem();
    });

    this.root.querySelectorAll("[data-infuse-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.infuseSelectedGemToDeck(btn.dataset.infuseCard);
      });
    });

    // Shop bindings
    this.root.querySelector("#tf-shop-reroll")?.addEventListener("click", () => {
      audio.init();
      e.rerollShop();
    });
    this.root.querySelector("#tf-shop-cache")?.addEventListener("click", () => {
      audio.init();
      e.openBeaconCache();
    });
    this.root.querySelectorAll("[data-buy-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.buyShopSlot(Number(btn.dataset.buyIdx));
      });
    });
    this.root.querySelectorAll("[data-banish-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.banishShopSlot(Number(btn.dataset.banishIdx));
      });
    });
    this.root.querySelectorAll("[data-sell-uid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.sellShopWeapon(Number(btn.dataset.sellUid));
      });
    });
    this.root.querySelectorAll("[data-relic-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.pickShopRelic(Number(btn.dataset.relicIdx));
      });
    });

    // Pity & Idols bindings
    this.root.querySelector("#tf-open-pack")?.addEventListener("click", () => {
      audio.init();
      this._triggerMythicPackRitual();
    });
    this.root.querySelectorAll("[data-idol-id]").forEach((el) => {
      el.addEventListener("click", () => {
        audio.init();
        e.toggleIdol(el.dataset.idolId);
      });
    });

    // Fusion bindings
    this.root.querySelector("#tf-fuse-a")?.addEventListener("change", (ev) => {
      this.fusionA = ev.target.value;
      this.render();
    });
    this.root.querySelector("#tf-fuse-b")?.addEventListener("change", (ev) => {
      this.fusionB = ev.target.value;
      this.render();
    });
    this.root.querySelector("#tf-do-fuse")?.addEventListener("click", () => {
      audio.init();
      e.fuseTwoMonsters(this.fusionA, this.fusionB);
    });
    this.root.querySelectorAll("[data-assign-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.swapPartySlot(Number(btn.dataset.assignSlot), btn.dataset.assignMon);
      });
    });
  }

  _crackEgg(uid) {
    const next = Math.min(3, (this._eggTaps.get(uid) || 0) + 1);
    this._eggTaps.set(uid, next);
    audio.playTapChest(next, next === 3);
    this._crackingEggUid = uid;
    window.clearTimeout(this._eggWobbleTimer);
    this._eggWobbleTimer = window.setTimeout(() => {
      if (!this.destroyed) {
        this._crackingEggUid = null;
        this.render();
      }
    }, 260);
    if (next === 3) {
      const mon = this.engine.lastHatched.find((m) => m.uid === uid);
      const podEl = this.root.querySelector(`[data-egg-pod="${uid}"]`);
      const rootRect = this.root.getBoundingClientRect();
      let bx = rootRect.width * 0.5;
      let by = rootRect.height * 0.4;
      if (podEl && rootRect.width > 0) {
        const r = podEl.getBoundingClientRect();
        bx = r.left - rootRect.left + r.width * 0.5;
        by = r.top - rootRect.top + r.height * 0.5;
      }
      audio.playLootBeam(5);
      this.fx.spawnBeam(bx, by, mon?.color || "#2dd4bf", 6);
      this.fx.spawnRing(bx, by, 85, mon?.color || "#2dd4bf");
      this.fx.flashScreen(mon?.color || "#2dd4bf", 0.3);
    }
    this.render();
  }

  _triggerVaalRitual() {
    const fg = this.engine.forgeGame;
    if (this.vaalRitual || fg.selectedSlot === null) return;
    const slotIdx = fg.selectedSlot;
    const item = fg.mergeGrid[slotIdx];
    if (!item || item.corrupted) return;

    this.vaalRitual = { slotIdx, phase: "CHARGING", item };
    audio.playVaalTension();
    this.fx.addShake(5);
    this.render();

    window.clearTimeout(this._vaalTimer);
    this._vaalTimer = window.setTimeout(() => {
      if (this.destroyed) return;
      const slotEl = this.root.querySelector(`[data-forge-slot="${slotIdx}"]`);
      const rootRect = this.root.getBoundingClientRect();
      let sx = rootRect.width * 0.5;
      let sy = rootRect.height * 0.45;
      if (slotEl && rootRect.width > 0) {
        const sr = slotEl.getBoundingClientRect();
        sx = sr.left - rootRect.left + sr.width * 0.5;
        sy = sr.top - rootRect.top + sr.height * 0.5;
      }

      this.vaalRitual = null;
      const outcome = this.engine.vaalCorruptSelected();
      if (!outcome) {
        this.render();
        return;
      }

      if (outcome.result === "BRICK") {
        audio.playGlassShatter();
        this.fx.addShake(11);
        this.brickedSlot = { idx: slotIdx, item };
        for (let k = 0; k < 22; k++) {
          const ang = (Math.PI * 2 * k) / 22;
          const spd = 1.6 + (k % 4) * 1.1;
          this.fx.particles.push({
            x: sx,
            y: sy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.2,
            size: 2.4 + (k % 2),
            color: k % 2 === 0 ? "#a1a1aa" : "#52525b",
            life: 0.95
          });
        }
        this.impactCallout = {
          title: "🪨 VAAL BRICKED!",
          detail: outcome.summary,
          color: "#a1a1aa"
        };
        window.clearTimeout(this._brickTimer);
        this._brickTimer = window.setTimeout(() => {
          if (!this.destroyed) {
            this.brickedSlot = null;
            this.render();
          }
        }, 950);
      } else if (outcome.result === "UPGRADE") {
        audio.playMergeFanfare(outcome.tier || 4);
        this.fx.spawnBeam(sx, sy, outcome.color || "#fde047", outcome.tier || 5);
        this.fx.spawnRing(sx, sy, 78, outcome.color || "#fde047");
        this.impactCallout = {
          title: `⚡ VAAL +1 TIER! (T${outcome.tier})`,
          detail: outcome.summary,
          color: "#fde047"
        };
      } else {
        // 2.5x IMPLICIT / IMPLICIT_T7
        this.fx.flashScreen("#f0abfc", 0.55);
        this.fx.addShake(10);
        audio.playLootBeam(6);
        this.fx.spawnBeam(sx, sy, "#e879f9", 7);
        this.fx.spawnRing(sx, sy, 105, "#e879f9");
        this.blessedSlotIdx = slotIdx;
        this.impactCallout = {
          title: "✨ VAAL BLESSED x2.5!",
          detail: outcome.summary,
          color: "#e879f9"
        };
        window.clearTimeout(this._blessedTimer);
        this._blessedTimer = window.setTimeout(() => {
          if (!this.destroyed) {
            this.blessedSlotIdx = null;
            this.render();
          }
        }, 1100);
      }

      window.clearTimeout(this._calloutTimer);
      this._calloutTimer = window.setTimeout(() => {
        if (!this.destroyed) {
          this.impactCallout = null;
          this.render();
        }
      }, 950);
      this.render();
    }, 600);
  }

  _triggerMythicPackRitual() {
    const fg = this.engine.forgeGame;
    if (this.packRitual || fg.shards < 15) return;

    this.packRitual = { stage: 1 };
    audio.playTapChest(1, false);
    this.fx.addShake(4);
    this.render();

    const t1 = window.setTimeout(() => {
      if (this.destroyed || !this.packRitual) return;
      this.packRitual = { stage: 2 };
      audio.playTapChest(2, false);
      this.fx.addShake(6);
      this.render();
    }, 160);

    const t2 = window.setTimeout(() => {
      if (this.destroyed || !this.packRitual) return;
      this.packRitual = { stage: 3 };
      audio.playTapChest(3, true);
      this.fx.addShake(9);
      this.render();
    }, 320);

    const t3 = window.setTimeout(() => {
      if (this.destroyed) return;
      this.packRitual = null;
      const entry = this.engine.openMythicPack();
      if (entry) {
        this.packSpotlight = entry;
        const rect = this.root.getBoundingClientRect();
        const bx = rect.width > 0 ? rect.width * 0.28 : 260;
        const by = rect.height > 0 ? rect.height * 0.45 : 260;
        this.fx.spawnBeam(bx, by, entry.color || "#fde047", Math.max(4, entry.tier));
        this.fx.spawnRing(bx, by, entry.isMythic ? 110 : 75, entry.color || "#fde047");
        if (entry.isMythic) {
          this.fx.flashScreen(entry.color || "#fde047", 0.45);
          this.impactCallout = {
            title: `👑 MYTHIC T${entry.tier} SUMMON!`,
            detail: `${entry.monster.name} (${entry.monster.starTier}★)`,
            color: entry.color || "#fde047"
          };
          window.clearTimeout(this._calloutTimer);
          this._calloutTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.impactCallout = null;
              this.render();
            }
          }, 950);
        }
      }
      this.render();
    }, 480);

    this._packTimers.push(t1, t2, t3);
  }
}
