import { audio } from "../../shared/audio.js";
import { FXEngine } from "../../shared/fx.js";
import { ARENA_COLS, ARENA_H, ARENA_ROWS, ARENA_W, TILE_H, TILE_W } from "./engine.js";
import {
  ATLAS_IDOLS,
  CARD_DEFS,
  ENEMY_COUNTER_TRAITS,
  MUTATION_GENES,
  TF_TRAITS,
  VB_CONFIG,
  getCardDisplay,
  getMonsterTraitList,
  getShopDisplayInfo,
  renderChimeraSvg
} from "./data.js";

const STYLES = `
  .tfa-root {
    --tfa-bg: #080707;
    --tfa-stone: #120f0d;
    --tfa-stone-hi: #1b1613;
    --tfa-stone-deep: #0b0908;
    --tfa-bronze: #7c5c2b;
    --tfa-bronze-hi: #c9a255;
    --tfa-blood: #b91c1c;
    --tfa-mana: #1d4ed8;
    --tfa-ivory: #e9dfd1;
    --tfa-muted: #9c8f7d;
    position: relative;
    background:
      radial-gradient(ellipse at 50% 0%, rgba(124, 92, 43, 0.14) 0%, transparent 55%),
      radial-gradient(ellipse at 50% 100%, rgba(127, 29, 29, 0.16) 0%, transparent 50%),
      linear-gradient(180deg, #0b0908 0%, #070606 100%);
    color: var(--tfa-ivory);
    border: 1px solid #4e3b1f;
    box-shadow: inset 0 0 0 1px rgba(201, 162, 85, 0.14), inset 0 0 48px rgba(0, 0, 0, 0.88), 0 18px 42px rgba(0, 0, 0, 0.65);
    border-radius: 6px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
    font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
    user-select: none;
  }
  .tfa-root.chain-vignette {
    box-shadow: inset 0 0 90px rgba(185, 28, 28, 0.45), inset 0 0 0 1px rgba(248, 113, 113, 0.4);
  }
  .tfa-root.flash-surge {
    border-color: #38bdf8;
    box-shadow: inset 0 0 54px rgba(56, 189, 248, 0.22);
  }
  .tfa-serif {
    font-family: "Cinzel", Georgia, serif;
    letter-spacing: 0.04em;
  }
  .tfa-mono {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }
  .tfa-hud {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: linear-gradient(180deg, #1a1511 0%, #100d0b 100%);
    border: 1px solid #594321;
    box-shadow: inset 0 1px 0 rgba(201, 162, 85, 0.22), 0 4px 12px rgba(0, 0, 0, 0.5);
    border-radius: 4px;
    padding: 8px 12px;
  }
  .tfa-hud-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }
  .tfa-meta-sep {
    color: #5c4b35;
  }
  .tfa-btn {
    background: linear-gradient(180deg, #27201a 0%, #15110e 100%);
    color: var(--tfa-ivory);
    border: 1px solid #5c4627;
    box-shadow: inset 0 1px 0 rgba(255, 232, 179, 0.12), 0 2px 6px rgba(0, 0, 0, 0.45);
    border-radius: 3px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: transform 110ms, background 120ms, border-color 120ms, box-shadow 120ms;
  }
  .tfa-btn:hover:not(:disabled) {
    background: linear-gradient(180deg, #352b21 0%, #1d1712 100%);
    border-color: var(--tfa-bronze-hi);
    box-shadow: inset 0 1px 0 rgba(255, 232, 179, 0.24), 0 0 10px rgba(201, 162, 85, 0.24);
  }
  .tfa-btn:active:not(:disabled) {
    transform: scale(0.97);
  }
  .tfa-btn:focus-visible,
  .tfa-card:focus-visible,
  .tfa-socket-orb:focus-visible {
    outline: 2px solid #f59e0b;
    outline-offset: 2px;
  }
  .tfa-btn:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
  .tfa-btn.primary {
    background: linear-gradient(180deg, #7f1d1d 0%, #450a0a 100%);
    border-color: #b88b3a;
    color: #fef3c7;
  }
  .tfa-btn.primary:hover:not(:disabled) {
    background: linear-gradient(180deg, #991b1b 0%, #5c0f0f 100%);
    border-color: #fbbf24;
  }
  .tfa-btn.gold {
    background: linear-gradient(180deg, #5e4116 0%, #362308 100%);
    border-color: #c9a255;
    color: #fef3c7;
  }
  .tfa-btn.danger {
    background: linear-gradient(180deg, #6e1515 0%, #3a0909 100%);
    border-color: #dc2626;
    color: #fee2e2;
  }
  .tfa-btn.active {
    background: linear-gradient(180deg, #4b3818 0%, #2b1e0a 100%);
    border-color: #f59e0b;
    color: #fef3c7;
    box-shadow: 0 0 12px rgba(245, 158, 11, 0.28);
  }
  @keyframes tfaEndPulse {
    0%, 100% { box-shadow: 0 0 8px rgba(245, 158, 11, 0.35); }
    50% { box-shadow: 0 0 20px rgba(251, 191, 36, 0.85); }
  }
  .tfa-btn.ready-end {
    border-color: #fbbf24;
    animation: tfaEndPulse 1.3s ease-in-out infinite;
  }

  .tfa-main-grid {
    display: grid;
    grid-template-columns: 300px minmax(380px, 1fr) 268px;
    gap: 10px;
    align-items: stretch;
  }
  @media (max-width: 1080px) {
    .tfa-main-grid {
      grid-template-columns: 1fr;
    }
  }
  .tfa-panel {
    background: linear-gradient(180deg, #16120f 0%, #0e0b09 100%);
    border: 1px solid #45351e;
    box-shadow: inset 0 1px 0 rgba(201, 162, 85, 0.14), inset 0 0 24px rgba(0, 0, 0, 0.55);
    border-radius: 4px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .tfa-panel-title {
    font-family: "Cinzel", Georgia, serif;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: #d9b878;
    border-bottom: 1px solid rgba(201, 162, 85, 0.22);
    padding-bottom: 5px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .tfa-party-slot {
    background: linear-gradient(180deg, #1c1612 0%, #120e0c 100%);
    border: 1px solid #493822;
    border-radius: 4px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    cursor: pointer;
    transition: border-color 140ms, transform 140ms, box-shadow 140ms;
  }
  .tfa-party-slot:hover {
    border-color: #8c6a38;
  }
  .tfa-party-slot.selected {
    border-color: #c9a255;
    box-shadow: inset 0 0 14px rgba(201, 162, 85, 0.14), 0 0 0 1px rgba(201, 162, 85, 0.45);
  }
  .tfa-party-slot.pulsing {
    border-color: #fbbf24;
    box-shadow: 0 0 24px rgba(245, 158, 11, 0.75), inset 0 0 14px rgba(251, 191, 36, 0.25);
    transform: translateX(10px) scale(1.03);
  }
  .tfa-party-slot.drop-ready {
    border-color: #38bdf8;
    box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.5);
  }
  .tfa-party-slot.dead {
    opacity: 0.42;
    filter: grayscale(0.8);
  }

  /* PoE Linked Gem Sockets */
  .tfa-socket-row {
    display: flex;
    align-items: center;
    gap: 0;
    padding: 2px 0;
  }
  .tfa-socket-link {
    width: 11px;
    height: 4px;
    background: linear-gradient(180deg, #d9b878 0%, #6f5327 100%);
    border-top: 1px solid #3c2a12;
    border-bottom: 1px solid #3c2a12;
    margin: 0 -1px;
    z-index: 1;
  }
  .tfa-socket-link.unlinked {
    background: rgba(92, 75, 53, 0.3);
    border-color: transparent;
  }
  .tfa-socket-orb {
    position: relative;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2px solid #6b522a;
    background: radial-gradient(circle at 32% 30%, #26201b, #0c0a09);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    z-index: 2;
    padding: 0;
    transition: transform 120ms, box-shadow 120ms;
  }
  .tfa-socket-orb.filled {
    box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.35), 0 0 8px rgba(0, 0, 0, 0.7);
  }
  .tfa-socket-orb.vaal {
    border-color: #e11d48;
    box-shadow: 0 0 8px rgba(225, 29, 72, 0.65), inset 0 2px 4px rgba(255, 255, 255, 0.35);
  }
  .tfa-socket-orb:hover {
    transform: scale(1.16);
  }

  .tfa-hp-track {
    position: relative;
    height: 7px;
    background: #060505;
    border: 1px solid #3a2b19;
    border-radius: 2px;
    overflow: hidden;
  }
  .tfa-hp-trail {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    background: rgba(251, 191, 36, 0.88);
    transition: width 360ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .tfa-hp-fill {
    position: relative;
    z-index: 1;
    height: 100%;
    transition: width 140ms ease-out;
  }

  .tfa-trait-line {
    font-size: 10px;
    color: #d6cbb9;
    line-height: 1.35;
    padding-top: 3px;
    border-top: 1px solid rgba(201, 162, 85, 0.14);
  }

  /* Diablo Boss Health Frame */
  .tfa-boss-frame {
    background: linear-gradient(180deg, #211010 0%, #120909 100%);
    border: 1px solid #991b1b;
    box-shadow: inset 0 0 0 1px rgba(201, 162, 85, 0.25), 0 4px 14px rgba(0, 0, 0, 0.65);
    border-radius: 4px;
    padding: 6px 10px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .tfa-boss-track {
    position: relative;
    height: 12px;
    background: #070404;
    border: 1px solid #6b4e24;
    border-radius: 2px;
    overflow: hidden;
  }
  .tfa-boss-ticks {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    background: repeating-linear-gradient(90deg, transparent 0, transparent calc(25% - 1px), rgba(10, 7, 5, 0.7) calc(25% - 1px), rgba(10, 7, 5, 0.7) 25%);
  }

  .tfa-arena-wrap {
    position: relative;
    width: 100%;
    min-height: 290px;
    aspect-ratio: 3 / 2;
    background: #090807;
    border: 2px solid #5a4423;
    border-radius: 4px;
    overflow: hidden;
    box-shadow: inset 0 0 54px rgba(0, 0, 0, 0.85), 0 8px 20px rgba(0, 0, 0, 0.6);
    transition: border-color 180ms, box-shadow 180ms, transform 90ms ease-out, filter 90ms ease-out;
  }
  .tfa-arena-wrap.flash-surge {
    border-color: #38bdf8;
    box-shadow: inset 0 0 54px rgba(56, 189, 248, 0.26);
  }
  .tfa-arena-wrap.cast-ready {
    border-color: #d9a043;
    box-shadow: inset 0 0 44px rgba(217, 160, 67, 0.16);
  }
  .tfa-arena-wrap.impact-kick {
    transform: scale(1.014);
    filter: contrast(1.24) brightness(1.16) saturate(1.14);
  }
  .tfa-arena-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .tfa-arena-grid {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(2, 1fr);
  }
  .tfa-tile {
    border: 1px solid rgba(201, 162, 85, 0.14);
    padding: 6px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
    transition: background 120ms, box-shadow 120ms;
  }
  .tfa-tile.targetable {
    cursor: crosshair;
    box-shadow: inset 0 0 0 1px rgba(217, 160, 67, 0.45);
  }
  .tfa-tile.targetable:hover {
    background: rgba(217, 160, 67, 0.16);
    box-shadow: inset 0 0 0 2px rgba(251, 191, 36, 0.92);
  }
  .tfa-tile.chain-linked {
    background: rgba(56, 189, 248, 0.14);
    box-shadow: inset 0 0 0 2px rgba(56, 189, 248, 0.72);
  }
  .tfa-tile-meta {
    font-size: 9px;
    font-weight: 800;
    background: rgba(11, 9, 8, 0.88);
    border: 1px solid rgba(124, 92, 43, 0.35);
    padding: 2px 5px;
    border-radius: 2px;
  }
  .tfa-tile-meta.intent-atk {
    background: rgba(69, 10, 10, 0.92);
    border-color: #991b1b;
    color: #fecaca !important;
  }
  .tfa-beam-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 25;
  }
  @keyframes tfaPreviewFlow {
    to { stroke-dashoffset: -28; }
  }
  .tfa-preview-arc {
    stroke-dasharray: 8 6;
    animation: tfaPreviewFlow 0.55s linear infinite;
  }
  @keyframes tfaCalloutSlam {
    0% { opacity: 0; transform: translate(-50%, -50%) scale(1.38); }
    25% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    85% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    100% { opacity: 0; transform: translate(-50%, -58%) scale(1.04); }
  }
  .tfa-impact-callout {
    position: absolute;
    left: 50%;
    top: 18%;
    transform: translate(-50%, -50%);
    z-index: 6;
    pointer-events: none;
    text-align: center;
    padding: 7px 18px;
    border-radius: 3px;
    background: linear-gradient(180deg, rgba(20, 14, 11, 0.94), rgba(8, 6, 5, 0.94));
    border: 1px solid currentColor;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.85);
    animation: tfaCalloutSlam 820ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }
  @keyframes tfaHitShake {
    0% { transform: translateX(0) scale(1); filter: brightness(1); }
    25% { transform: translateX(-4px) scale(1.03); filter: brightness(1.65); }
    60% { transform: translateX(4px) scale(0.98); filter: brightness(1.3); }
    100% { transform: translateX(0) scale(1); filter: brightness(1); }
  }
  @keyframes tfaSnarePulse {
    0%, 100% { box-shadow: 0 0 10px rgba(45, 212, 191, 0.35); }
    50% { box-shadow: 0 0 20px rgba(45, 212, 191, 0.8); }
  }
  .tfa-enemy-card {
    background: linear-gradient(180deg, rgba(22, 17, 14, 0.94), rgba(11, 9, 8, 0.94));
    border: 1px solid #4e3b24;
    border-radius: 3px;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.65);
  }
  .tfa-enemy-card.rare {
    border-color: #d97706;
    box-shadow: inset 0 0 10px rgba(217, 119, 6, 0.14), 0 4px 10px rgba(0, 0, 0, 0.65);
  }
  .tfa-enemy-card.boss {
    border-color: #dc2626;
    box-shadow: inset 0 0 14px rgba(220, 38, 38, 0.18), 0 4px 12px rgba(0, 0, 0, 0.75);
  }
  .tfa-enemy-card.snareable {
    border-color: #2dd4bf;
    animation: tfaSnarePulse 1.2s ease-in-out infinite;
  }
  .tfa-enemy-card.hit {
    animation: tfaHitShake 220ms ease-out;
    border-color: #fbbf24;
  }

  @keyframes tfaChainBounce {
    0% { transform: scale(1); }
    35% { transform: scale(1.24) rotate(-2deg); }
    100% { transform: scale(1); }
  }
  .tfa-chain-banner {
    background: linear-gradient(135deg, #1b1613 0%, #100c0a 100%);
    border: 1px solid #7c5c2b;
    border-radius: 4px;
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .tfa-chain-banner.tier-gold {
    background: linear-gradient(135deg, #3a230b 0%, #1e1206 100%);
    border-color: #f59e0b;
    box-shadow: inset 0 0 16px rgba(245, 158, 11, 0.2);
  }
  .tfa-chain-banner.tier-prismatic {
    background: linear-gradient(135deg, #4c0717 0%, #2a0918 65%, #3d0909 100%);
    border-color: #e11d48;
    box-shadow: inset 0 0 22px rgba(225, 29, 72, 0.28);
  }
  .tfa-chain-num {
    display: inline-block;
    font-size: 20px;
    font-weight: 900;
  }
  .tfa-chain-num.tick {
    animation: tfaChainBounce 240ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .tfa-log {
    background: #080605;
    border: 1px solid #352818;
    border-radius: 3px;
    padding: 8px;
    flex: 1;
    min-height: 185px;
    max-height: 270px;
    overflow-y: auto;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .tfa-log .log-cook { color: #fbbf24; }
  .tfa-log .log-trait { color: #c084fc; }
  .tfa-log .log-job { color: #4ade80; }
  .tfa-log .log-cap { color: #f87171; }

  /* Diablo / PoE Dual Resource Orb Bottom Action Deck */
  .tfa-arpg-deck {
    display: grid;
    grid-template-columns: 108px minmax(0, 1fr) 108px;
    gap: 12px;
    align-items: center;
    background: linear-gradient(180deg, #17120e 0%, #0d0a08 100%);
    border: 1px solid #594321;
    box-shadow: inset 0 1px 0 rgba(201, 162, 85, 0.22), 0 8px 24px rgba(0, 0, 0, 0.65);
    border-radius: 4px;
    padding: 10px 12px;
  }
  @media (max-width: 820px) {
    .tfa-arpg-deck {
      grid-template-columns: 1fr;
    }
    .tfa-orb-wrap {
      flex-direction: row !important;
      justify-content: center;
    }
  }
  .tfa-orb-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
  }
  .tfa-orb-shell {
    position: relative;
    width: 88px;
    height: 88px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #241914 0%, #090605 78%);
    border: 3px solid #7c5c2b;
    box-shadow:
      inset 0 0 16px rgba(0, 0, 0, 0.92),
      0 0 0 2px #261b0c,
      0 6px 16px rgba(0, 0, 0, 0.75);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .tfa-orb-shell.shielded {
    box-shadow:
      inset 0 0 16px rgba(0, 0, 0, 0.9),
      0 0 0 2px #38bdf8,
      0 0 16px rgba(56, 189, 248, 0.35);
  }
  .tfa-orb-liquid {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    transition: height 280ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .tfa-orb-liquid.blood {
    background: linear-gradient(180deg, #ef4444 0%, #b91c1c 38%, #5e0909 100%);
    box-shadow: 0 0 16px rgba(239, 68, 68, 0.55);
  }
  .tfa-orb-liquid.mana {
    background: linear-gradient(180deg, #38bdf8 0%, #1d4ed8 42%, #0c1f5c 100%);
    box-shadow: 0 0 16px rgba(56, 189, 248, 0.55);
  }
  .tfa-orb-glare {
    position: absolute;
    inset: 4px;
    border-radius: 50%;
    background: radial-gradient(circle at 30% 24%, rgba(255, 255, 255, 0.3) 0%, rgba(255, 255, 255, 0.05) 36%, transparent 62%);
    pointer-events: none;
    z-index: 3;
  }
  .tfa-orb-readout {
    position: relative;
    z-index: 4;
    text-align: center;
    text-shadow: 0 2px 5px #000, 0 0 8px #000;
    line-height: 1.15;
  }

  .tfa-hand-bar {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .tfa-hand-cards {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 8px 6px 6px;
  }
  .tfa-card {
    position: relative;
    overflow: hidden;
    min-width: 148px;
    max-width: 164px;
    background: linear-gradient(170deg, #211a14 0%, #110d0b 100%);
    border: 1px solid #5c4627;
    box-shadow: inset 0 1px 0 rgba(255, 232, 179, 0.12), 0 4px 12px rgba(0, 0, 0, 0.65);
    border-radius: 4px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
    cursor: pointer;
    text-align: left;
    color: var(--tfa-ivory);
    transition: transform 120ms cubic-bezier(0.16, 1, 0.3, 1), border-color 120ms, box-shadow 120ms;
  }
  @media (min-width: 820px) {
    .tfa-card {
      transform: rotate(var(--fan-rot, 0deg)) translateY(var(--fan-y, 0px));
    }
  }
  .tfa-card:hover:not(:disabled) {
    transform: translateY(-5px) scale(1.02);
    border-color: var(--tfa-bronze-hi);
    box-shadow: 0 10px 22px rgba(0, 0, 0, 0.8);
  }
  .tfa-card.selected {
    transform: translateY(-7px) scale(1.03);
    border-color: #fbbf24;
    box-shadow: 0 0 20px rgba(251, 191, 36, 0.48), inset 0 0 12px rgba(251, 191, 36, 0.16);
  }
  .tfa-card:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .tfa-tooltip {
    background: #0b0807;
    border: 1px solid #594321;
    border-radius: 3px;
    padding: 7px 12px;
    font-size: 11px;
    color: #e5dac9;
    min-height: 32px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .tfa-intermission {
    background: linear-gradient(180deg, #16110e 0%, #0d0a08 100%);
    border: 1px solid #594321;
    border-radius: 4px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .tfa-tabs {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    border-bottom: 1px solid #3f301b;
    padding-bottom: 8px;
  }
  .tfa-grid-4 {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .tfa-grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  @media (max-width: 820px) {
    .tfa-grid-4, .tfa-grid-2 { grid-template-columns: 1fr; }
  }
  .tfa-slot-box {
    background: linear-gradient(180deg, #1c1612 0%, #120e0b 100%);
    border: 1px solid #493822;
    border-radius: 4px;
    padding: 8px;
    min-height: 76px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
    cursor: pointer;
    font-size: 11px;
    text-align: left;
    color: var(--tfa-ivory);
    transition: border-color 120ms, box-shadow 120ms;
  }
  .tfa-slot-box:hover {
    border-color: #9e783d;
  }
  .tfa-slot-box.selected {
    border-color: #fbbf24;
    box-shadow: 0 0 14px rgba(251, 191, 36, 0.35);
  }
  /* PoE Loot Filter Drop Labels */
  .tfa-loot-label {
    background: linear-gradient(180deg, #1f1914 0%, #120e0b 100%);
    border: 1px solid #6b522a;
    border-radius: 2px;
    padding: 8px 10px;
    min-height: 70px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
    cursor: pointer;
    text-align: left;
    font-size: 11px;
    color: var(--tfa-ivory);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.65);
  }
  .tfa-loot-label.tier-3 {
    border-color: #f59e0b;
    box-shadow: 0 0 12px rgba(245, 158, 11, 0.22);
  }
  .tfa-loot-label.tier-4 {
    background: linear-gradient(180deg, #3d220a 0%, #241205 100%);
    border-color: #fb923c;
    box-shadow: 0 0 16px rgba(251, 146, 60, 0.32);
  }
  .tfa-loot-label.tier-5 {
    background: linear-gradient(180deg, #7f1d1d 0%, #450a0a 100%);
    border: 2px solid #fde047;
    color: #fefce8;
    box-shadow: 0 0 24px rgba(239, 68, 68, 0.55);
  }

  .tfa-ritual-backdrop {
    position: fixed;
    inset: 0;
    background: radial-gradient(circle at center, rgba(153, 27, 27, 0.28), rgba(4, 3, 3, 0.86));
    z-index: 40;
    pointer-events: none;
  }
  @keyframes tfaVaalTension {
    0%, 100% { transform: translate(0, 0) scale(1.03); }
    25% { transform: translate(-3px, 2px) scale(1.05); }
    50% { transform: translate(3px, -2px) scale(1.06); }
    75% { transform: translate(-4px, -1px) scale(1.07); }
  }
  .tfa-slot-box.vaal-charging {
    position: relative;
    z-index: 42;
    border-color: #ef4444 !important;
    animation: tfaVaalTension 110ms linear infinite;
  }
  .tfa-slot-box.vaal-bricked {
    background: repeating-linear-gradient(135deg, #1b1817 0 6px, #110f0e 6px 12px);
    border-color: #52525b !important;
    filter: grayscale(0.85);
  }
  .tfa-slot-box.vaal-blessed {
    border-color: #e879f9 !important;
    box-shadow: 0 0 20px rgba(232, 121, 249, 0.6);
  }
  .tfa-egg-pod {
    background: radial-gradient(circle at 30% 25%, #134e4a, #061817);
    border: 1px solid #2dd4bf;
    border-radius: 4px;
    padding: 8px 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  @media (prefers-reduced-motion: reduce) {
    .tfa-enemy-card.hit,
    .tfa-enemy-card.snareable,
    .tfa-preview-arc,
    .tfa-btn.ready-end,
    .tfa-chain-num.tick,
    .tfa-slot-box.vaal-charging,
    .tfa-impact-callout {
      animation: none !important;
    }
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

export class TraitForgeAbyssUI {
  constructor(containerEl, engine, { onNewSeed }) {
    this.container = containerEl;
    this.engine = engine;
    this.onNewSeed = onNewSeed;
    this.destroyed = false;
    this.hoverInfo = "Inspect any Warband Soul, Linked Gem Socket, Dungeon Tile, or Atlas Idol.";
    this.pulsedCreatureUid = null;
    this.hitTileKey = null;
    this.activeBeams = [];
    this.impactCallout = null;
    this.arenaKick = false;
    this._chainTickKey = 0;
    this.vaalRitual = null;
    this.brickedSlot = null;
    this.blessedSlotIdx = null;
    this._eggTaps = new Map();
    this._crackingEggUid = null;
    this._prevHpMap = new Map();
    this._ambientVfx = [];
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
    this._copied = false;
    this._rafId = null;
    this._lastTime = performance.now();

    this.styleEl = document.createElement("style");
    this.styleEl.textContent = STYLES;

    this.root = document.createElement("div");
    this.root.className = "tfa-root";

    this.container.innerHTML = "";
    this.container.appendChild(this.styleEl);
    this.container.appendChild(this.root);

    this.fx = new FXEngine(this.root);

    this.fusionA = engine.roster[0]?.uid || "";
    this.fusionB = engine.roster[3]?.uid || engine.roster[1]?.uid || "";
    this.showDeckModal = false;
    this.showLabModal = false;
    this.labModalTab = "LAB";

    this._onKeyDown = (ev) => {
      if (this.destroyed || this.engine.phase !== "COMBAT") return;
      const tag = ev.target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (ev.key === "Escape") {
        if (this.showLabModal) {
          this.showLabModal = false;
          this.render();
        } else if (this.showDeckModal) {
          this.showDeckModal = false;
          this.render();
        } else if (this.engine.selectedCardUid) {
          this.engine.selectedCardUid = null;
          this.render();
        }
        return;
      }
      if (this.showDeckModal || this.showLabModal || this.engine.isResolving) return;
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
          this.fx.spawnRing(rect.width * 0.52, rect.height * 0.42, ev.r || 65, ev.color || "#fbbf24");
        }
      },
      onAltarBeam: (drops) => {
        const rect = this.root.getBoundingClientRect();
        drops.forEach((d, idx) => {
          const bx = rect.width * (0.35 + idx * 0.14);
          const by = rect.height * 0.45;
          this.fx.spawnBeam(bx, by, d.color || "#fbbf24", d.tier || 4);
        });
      },
      onWaveClearFinale: (isBoss) => {
        const rect = this.root.getBoundingClientRect();
        const cx = rect.width > 0 ? rect.width * 0.52 : 380;
        const cy = rect.height > 0 ? rect.height * 0.38 : 220;
        this.fx.flashScreen(isBoss ? "#f59e0b" : "#ffffff", isBoss ? 0.55 : 0.42);
        this.fx.addShake(isBoss ? 14 : 8);
        this.fx.spawnRing(cx, cy, isBoss ? 135 : 90, isBoss ? "#f59e0b" : "#4ade80");
        const palette = isBoss
          ? ["#fbbf24", "#dc2626", "#38bdf8", "#fb923c"]
          : ["#4ade80", "#fbbf24", "#38bdf8", "#e9dfd1"];
        for (let k = 0; k < 36; k++) {
          const ang = (Math.PI * 2 * k) / 36;
          const spd = 2.6 + (k % 5) * 1.45;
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
          title: isBoss ? "DEPTH BOSS VANQUISHED" : "CRUCIBLE WAVE CLEARED",
          detail: isBoss ? "Sanctum, Atlas & Vaal Forge Open" : "Loot Beams Manifesting...",
          color: isBoss ? "#fbbf24" : "#4ade80"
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
          }, 210);
        }
        if (step.col !== undefined && step.row !== undefined) {
          this.hitTileKey = `${step.col},${step.row}`;
          window.clearTimeout(this._hitTimer);
          this._hitTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.hitTileKey = null;
              this.render();
            }
          }, 230);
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
        if (step.kind === "KILL") {
          this.fx.spawnFloatText(fxPt.x, fxPt.y - 16, step.title, step.color || "#fbbf24", {
            scale: step.isBoss ? 1.45 : step.isElite ? 1.28 : 1.12,
            vy: -1.8
          });
          if (step.detail) {
            this.fx.spawnFloatText(fxPt.x, fxPt.y + 6, step.detail, "#fde047", { scale: 1.08 });
          }
          const burstCount = step.isBoss ? 26 : step.isElite ? 18 : 10;
          for (let k = 0; k < burstCount; k++) {
            const ang = (Math.PI * 2 * k) / burstCount;
            const spd = 2.2 + (k % 4) * 1.4;
            this.fx.particles.push({
              x: fxPt.x,
              y: fxPt.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1.6,
              size: 2.2 + (k % 2),
              color: k % 3 === 0 ? "#fbbf24" : "#dc2626",
              life: 0.9
            });
          }
          this.fx.spawnRing(fxPt.x, fxPt.y, step.isElite || step.isBoss ? 88 : 54, "#f59e0b");
        } else {
          this.fx.spawnFloatText(fxPt.x, fxPt.y - 8, `${step.title}`, step.color || "#fbbf24", { scale: 1.12 });
          if (step.dmg > 0) {
            this.fx.spawnFloatText(
              fxPt.x,
              fxPt.y - 26,
              `-${step.dmg}`,
              step.dmg >= 20 ? "#fbbf24" : "#fef2f2",
              { scale: step.dmg >= 20 ? 1.42 : 1.18, vy: -1.75 }
            );
          }
          if (step.detail) {
            const shortDetail = step.detail.length > 28 ? step.detail.slice(0, 28) + "…" : step.detail;
            this.fx.spawnFloatText(fxPt.x, fxPt.y + 12, shortDetail, "#e9dfd1");
          }
        }

        const isHeavyImpact =
          (step.dmg || 0) >= 14 ||
          step.kind === "COLLIDE" ||
          step.kind === "MILESTONE" ||
          step.kind === "BOSS" ||
          (step.kind === "KILL" && (step.isElite || step.isBoss)) ||
          step.title === "OVERLOAD!" ||
          step.title === "INFERNO CHAIN!";
        if (isHeavyImpact) {
          this.arenaKick = true;
          window.clearTimeout(this._kickTimer);
          this._kickTimer = window.setTimeout(() => {
            if (!this.destroyed) {
              this.arenaKick = false;
              const wrap = this.root.querySelector(".tfa-arena-wrap");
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
            step.color || "#fbbf24",
            (step.dmg || 0) >= 16 ? 14 : 8
          );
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
            color: step.color || "#fbbf24",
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
          }, 200);
        }

        const isDramatic =
          step.kind === "MILESTONE" ||
          step.kind === "BOSS" ||
          step.kind === "CAPTURE" ||
          step.kind === "COLLIDE" ||
          (step.kind === "KILL" && (step.isBoss || step.isElite)) ||
          step.title === "OVERLOAD!" ||
          step.title === "INFERNO CHAIN!" ||
          step.title === "STEAM VEIL!";
        if (isDramatic) {
          this.impactCallout = {
            title: step.title,
            detail: step.detail || "",
            color: step.color || "#fbbf24"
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
          this.fx.spawnRing(fxPt.x, fxPt.y, step.kind === "BOSS" ? 94 : 64, step.color || "#38bdf8");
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
    const canvas = this.root.querySelector("#tfa-arena-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const floor = this.engine.floor;
    const cw = canvas.width / floor.cols;
    const ch = canvas.height / floor.rows;

    // 1. Carved Obsidian/Basalt Dungeon Flagstones
    const bgGrad = ctx.createRadialGradient(
      canvas.width * 0.5,
      canvas.height * 0.5,
      20,
      canvas.width * 0.5,
      canvas.height * 0.5,
      canvas.width * 0.72
    );
    bgGrad.addColorStop(0, "#191410");
    bgGrad.addColorStop(0.6, "#100c0a");
    bgGrad.addColorStop(1, "#070505");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle stone sub-tiles and mortar lines across the 3x2 arena
    ctx.save();
    for (let row = 0; row < ARENA_ROWS; row++) {
      for (let col = 0; col < ARENA_COLS; col++) {
        const tx = col * TILE_W;
        const ty = row * TILE_H;
        // Beveled stone slab rim
        ctx.strokeStyle = "rgba(201, 162, 85, 0.14)";
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 3, ty + 3, TILE_W - 6, TILE_H - 6);
        ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
        ctx.strokeRect(tx + 1, ty + 1, TILE_W - 2, TILE_H - 2);
        // Subtle inner stone masonry cross
        ctx.strokeStyle = "rgba(124, 92, 43, 0.08)";
        ctx.beginPath();
        ctx.moveTo(tx + TILE_W * 0.5, ty + 6);
        ctx.lineTo(tx + TILE_W * 0.5, ty + TILE_H - 6);
        ctx.moveTo(tx + 6, ty + TILE_H * 0.5);
        ctx.lineTo(tx + TILE_W - 6, ty + TILE_H * 0.5);
        ctx.stroke();
      }
    }

    // Central etched Abyssal Summoning Sigil
    const sigilCx = canvas.width * 0.5;
    const sigilCy = canvas.height * 0.5;
    ctx.strokeStyle = this.engine.flashSurgeActive
      ? "rgba(56, 189, 248, 0.24)"
      : "rgba(201, 162, 85, 0.11)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sigilCx, sigilCy, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sigilCx, sigilCy, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Flickering warm brazier torchlight in arena corners
    const torchFlicker = 0.09 + 0.03 * Math.sin(now * 0.008) + 0.015 * Math.cos(now * 0.019);
    const corners = [
      [18, 18],
      [canvas.width - 18, 18],
      [18, canvas.height - 18],
      [canvas.width - 18, canvas.height - 18]
    ];
    for (const [bx, by] of corners) {
      const tg = ctx.createRadialGradient(bx, by, 2, bx, by, 110);
      tg.addColorStop(0, `rgba(245, 158, 11, ${torchFlicker * 1.4})`);
      tg.addColorStop(0.5, `rgba(180, 83, 9, ${torchFlicker * 0.55})`);
      tg.addColorStop(1, "transparent");
      ctx.fillStyle = tg;
      ctx.fillRect(bx - 110, by - 110, 220, 220);
    }

    // 2. Elemental Floor Simulation Layer
    for (let gy = 0; gy < floor.rows; gy++) {
      for (let gx = 0; gx < floor.cols; gx++) {
        const i = floor.idx(gx, gy);
        const mat = floor.material[i];
        const shock = floor.shockTimer[i];
        const scorch = floor.scorch[i];
        const x = gx * cw;
        const y = gy * ch;

        if (scorch > 0.05) {
          ctx.fillStyle = `rgba(16, 8, 6, ${Math.min(0.78, scorch)})`;
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
        }

        if (mat === "water") {
          const pulse = 0.34 + 0.1 * Math.sin(now * 0.005 + gx * 0.8 + gy);
          ctx.fillStyle = shock > 0 ? "rgba(125, 211, 252, 0.88)" : `rgba(29, 134, 186, ${pulse})`;
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
          if (((gx + gy + Math.floor(now * 0.005)) % 4) === 0) {
            ctx.fillStyle = "rgba(186, 230, 253, 0.34)";
            ctx.fillRect(x + cw * 0.15, y + ch * 0.25, cw * 0.6, ch * 0.2);
          }
          if (shock > 0 && ((gx * 3 + gy + Math.floor(now * 0.02)) % 3) === 0) {
            ctx.strokeStyle = "rgba(240, 249, 255, 0.94)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(x + cw * 0.1, y + ch * 0.45);
            ctx.lineTo(x + cw * 0.5, y + ch * (0.2 + 0.6 * ((Math.sin(now * 0.04 + gx + gy) + 1) * 0.5)));
            ctx.lineTo(x + cw * 0.9, y + ch * 0.55);
            ctx.stroke();
          }
        } else if (mat === "oil") {
          ctx.fillStyle = "rgba(58, 16, 86, 0.78)";
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
          const wave = Math.sin(now * 0.0045 + gx * 0.7 + gy * 1.1);
          const sheen = 0.16 + 0.14 * wave;
          ctx.fillStyle = wave > 0 ? `rgba(192, 132, 252, ${sheen})` : `rgba(45, 212, 191, ${Math.abs(sheen) * 0.8})`;
          ctx.fillRect(x + cw * 0.1, y + ch * (0.2 + 0.18 * wave), cw * 0.72, ch * 0.32);
        } else if (mat === "burning_oil") {
          const flick = 0.66 + 0.34 * Math.sin(now * 0.018 + gx * 2 + gy);
          ctx.fillStyle = `rgba(220, 68, 18, ${flick})`;
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
          const emberRise = ((now * 0.04 + gx * 7 + gy * 11) % 10) / 10;
          ctx.fillStyle = "rgba(254, 240, 138, 0.85)";
          ctx.fillRect(x + cw * 0.25, y + ch * (0.72 - emberRise * 0.54), cw * 0.42, ch * 0.34);
        } else if (shock > 0) {
          ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
          ctx.fillRect(x, y, cw + 0.5, ch + 0.5);
        }
      }
    }

    // Cross-tile electrified circuit micro-arcs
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
        if (gx + 1 < floor.cols && floor.shockTimer[floor.idx(gx + 1, gy)] > 0) neighbors.push([(gx + 1.5) * cw, cy]);
        if (gy + 1 < floor.rows && floor.shockTimer[floor.idx(gx, gy + 1)] > 0) neighbors.push([cx, (gy + 1.5) * ch]);
        for (const [nx, ny] of neighbors) {
          const mx = (cx + nx) * 0.5 + (nx - cx === 0 ? Math.sin(now * 0.06 + gx + gy) * 5 : 0);
          const my = (cy + ny) * 0.5 + (ny - cy === 0 ? Math.cos(now * 0.06 + gx * 2 + gy) * 5 : 0);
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

    ctx.save();
    ctx.strokeStyle = "rgba(201, 162, 85, 0.24)";
    ctx.lineWidth = 1.2;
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

    if (this._ambientVfx.length < 70) {
      if (this.engine.flashSurgeActive && Math.floor(now / 65) % 2 === 0) {
        const fp = ((now * 0.023) % 100) / 100;
        const fp2 = ((now * 0.037 + 41) % 100) / 100;
        this._ambientVfx.push({
          x: fp * canvas.width,
          y: fp2 * canvas.height,
          vx: (fp - 0.5) * 44,
          vy: -28 - fp2 * 24,
          size: 1.8 + fp * 1.6,
          color: fp > 0.5 ? "#38bdf8" : "#fbbf24",
          life: 0.65,
          maxLife: 0.65
        });
      }
      for (let row = 0; row < ARENA_ROWS; row++) {
        for (let col = 0; col < ARENA_COLS; col++) {
          const sum = this.engine.getTileSummary(col, row);
          if (sum.state === "BURNING_OIL" && (Math.floor(now / 70) + col + row) % 3 === 0) {
            const phase = ((now * 0.017 + col * 19 + row * 31) % 100) / 100;
            this._ambientVfx.push({
              x: (col + 0.5) * TILE_W + (phase - 0.5) * TILE_W * 0.75,
              y: (row + 0.5) * TILE_H + 24,
              vx: (phase - 0.5) * 14,
              vy: -36 - phase * 20,
              size: 1.8 + phase * 1.4,
              color: phase > 0.5 ? "#fde047" : "#fb923c",
              life: 0.7,
              maxLife: 0.7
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

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.engine.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife || 0.4)));
      ctx.fillStyle = p.color || "#fbbf24";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size || 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of this.engine.shockRings) {
      const alpha = Math.max(0, r.life / (r.maxLife || 0.32));
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = r.color || "#f0abfc";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const arc of this.engine.lightningArcs) {
      const alpha = Math.max(0, arc.life / (arc.maxLife || 0.25));
      for (const seg of arc.segments) {
        const mx = (seg.x1 + seg.x2) / 2 + Math.sin(now * 0.05 + seg.x1) * 12;
        const my = (seg.y1 + seg.y2) / 2 + Math.cos(now * 0.05 + seg.y1) * 12;
        ctx.globalAlpha = alpha * 0.65;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "#f0f9ff";
        ctx.lineWidth = 1.6;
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
      d += ` L ${(x1 + dx * t + nx * jitter).toFixed(1)} ${(y1 + dy * t + ny * jitter).toFixed(1)}`;
    }
    return d + ` L ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  _setHover(text) {
    this.hoverInfo = text;
    const el = this.root.querySelector("#tfa-tooltip-text");
    if (el) el.textContent = text;
  }

  render() {
    if (this.destroyed) return;
    const e = this.engine;
    const fg = e.forgeGame;

    this.root.classList.toggle("chain-vignette", e.phase === "COMBAT" && e.chainCount >= 8);
    this.root.classList.toggle("flash-surge", e.phase === "COMBAT" && e.flashSurgeActive);

    const zoneLabel = e.battleNum === 4 ? "Boss Sanctum" : `Crucible ${e.battleNum}/4`;

    this.root.innerHTML = `
      ${this.vaalRitual?.phase === "CHARGING" ? `<div class="tfa-ritual-backdrop" aria-hidden="true"></div>` : ""}
      <div class="tfa-hud">
        <div class="tfa-hud-group">
          <strong class="tfa-serif" style="color:#e5b96e;font-size:14px;">TRAITFORGE: ABYSS</strong>
          <span class="tfa-meta-sep">·</span>
          <span class="tfa-mono" style="color:#e9dfd1;">Depth ${e.floorNum} · ${zoneLabel}</span>
          <span class="tfa-meta-sep">·</span>
          <span class="tfa-mono" style="color:#fbbf24;">${e.gold} Gold</span>
          <span class="tfa-meta-sep">·</span>
          <span class="tfa-mono" style="color:#c084fc;">${fg.shards} Shards</span>
          <span class="tfa-meta-sep">·</span>
          <span class="tfa-mono" style="color:#7dd3fc;">Pity ${fg.pity}/${fg.hardPity}</span>
          <span class="tfa-meta-sep">·</span>
          <span class="tfa-mono" style="color:#9c8f7d;">Best D${e.records.bestDepth} · x${e.records.bestChain}</span>
          ${e.equippedAtlasIdols.length > 0 ? `<span class="tfa-meta-sep">·</span><span class="tfa-mono" style="color:#d9b878;">Atlas ${e.equippedAtlasIdols.length}/4</span>` : ""}
          ${e.flashSurgeActive ? `<span class="tfa-meta-sep">·</span><span style="color:#38bdf8;font-weight:800;">Surge 2x</span>` : ""}
        </div>

        <div class="tfa-hud-group">
          <span class="tfa-mono" style="color:#9c8f7d;">Seed ${e.seedStr}</span>
          <button class="tfa-btn" id="tfa-copy-seed">${this._copied ? "Copied" : "Copy Seed"}</button>
          <button class="tfa-btn" id="tfa-new-seed">New Seed</button>
          <button class="tfa-btn" id="tfa-btn-deck">Grimoire (${e.masterDeck.length})</button>
          ${e.phase === "COMBAT" ? `<button class="tfa-btn gold" id="tfa-btn-lab-modal" ${e.isResolving ? "disabled" : ""}>Atlas & Lab</button>` : ""}
          <button class="tfa-btn" id="tfa-btn-mute">${audio.muted ? "Muted" : "Audio"}</button>
        </div>
      </div>

      ${e.phase === "COMBAT" ? this._renderCombatHtml() : ""}
      ${e.phase === "VICTORY" ? this._renderVictoryHtml() : ""}
      ${e.phase === "INTERMISSION" ? this._renderIntermissionHtml() : ""}
      ${e.phase === "DEFEAT" ? this._renderDefeatHtml() : ""}
      ${this.showDeckModal ? this._renderDeckModalHtml() : ""}
      ${this.showLabModal ? this._renderLabModalHtml() : ""}

      <div class="tfa-tooltip">
        <span id="tfa-tooltip-text">${this.hoverInfo}</span>
        <span class="tfa-mono" style="color:#8c7a62;white-space:nowrap;">${e.isResolving ? "Resolving Cascade..." : "Keys 1–9 Cast · E End Turn"}</span>
      </div>

      ${this.activeBeams.length > 0 ? `
        <svg class="tfa-beam-svg" aria-hidden="true">
          <defs>
            <filter id="tfa-glow">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          ${this.activeBeams.map((b, bIdx) => {
            if (b.element === "LIGHTNING" || b.kind === "TILE_REACT") {
              const boltD = this._buildLightningPath(b.x1, b.y1, b.x2, b.y2, bIdx + 1);
              const boltColor = b.element === "LIGHTNING" ? "#38bdf8" : (b.color || "#e879f9");
              return `
                <path d="${boltD}" fill="none" stroke="${boltColor}" stroke-width="6.5" stroke-opacity="0.78" filter="url(#tfa-glow)" stroke-linejoin="round" stroke-linecap="round" />
                <path d="${boltD}" fill="none" stroke="#f0f9ff" stroke-width="2.2" stroke-opacity="0.98" stroke-linejoin="round" stroke-linecap="round" />
                <circle cx="${b.x2}" cy="${b.y2}" r="7" fill="${boltColor}" />
              `;
            }
            if (b.kind === "CAPTURE") {
              const pathD = `M ${b.x1} ${b.y1} Q ${(b.x1 + b.x2) / 2} ${Math.min(b.y1, b.y2) - 46} ${b.x2} ${b.y2}`;
              return `
                <path d="${pathD}" fill="none" stroke="#2dd4bf" stroke-width="5" stroke-opacity="0.75" filter="url(#tfa-glow)" stroke-linecap="round" />
                <path d="${pathD}" fill="none" stroke="#f0fdfa" stroke-width="2" stroke-dasharray="6 4" stroke-linecap="round" />
                <circle cx="${b.x2}" cy="${b.y2}" r="14" fill="none" stroke="#2dd4bf" stroke-width="2.2" />
              `;
            }
            const pathD = `M ${b.x1} ${b.y1} Q ${(b.x1 + b.x2) / 2} ${Math.min(b.y1, b.y2) - 42} ${b.x2} ${b.y2}`;
            return `
              <path d="${pathD}" fill="none" stroke="${b.color}" stroke-width="5.5" stroke-opacity="0.72" filter="url(#tfa-glow)" stroke-linecap="round" />
              <path d="${pathD}" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.95" stroke-linecap="round" />
              <circle cx="${b.x2}" cy="${b.y2}" r="6" fill="${b.color}" />
            `;
          }).join("")}
        </svg>
      ` : ""}
    `;

    this._bindEvents();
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
    const boss = e.enemies.find((x) => x.isBoss && x.hp > 0);
    const bossHasPylons = e.enemies.some((x) => x.isPylon && x.hp > 0);
    const resonances = e.getActiveResonances();

    const chainTierClass = e.chainCount >= 8 ? "tier-prismatic" : e.chainCount >= 4 ? "tier-gold" : "";
    const chainColor = e.chainCount >= 8 ? "#fca5a5" : e.chainCount >= 4 ? "#fbbf24" : "#d9b878";
    const chainRank =
      e.chainCount >= 18 ? "CATACLYSM" :
      e.chainCount >= 12 ? "APEX SLAUGHTER" :
      e.chainCount >= 8 ? "RAMPAGE" :
      e.chainCount >= 4 ? "MASSACRE" : "SKIRMISH";
    const nextMilestone =
      e.chainCount < 3 ? "x3 Surge (5 AoE)" :
      e.chainCount < 6 ? "x6 Overdrive (+1 Card)" :
      e.chainCount < 9 ? "x9 Refill (+1 Mana)" :
      e.chainCount < 12 ? "x12 Mythic (16 AoE)" :
      e.chainCount < 18 ? "x18 Singularity (28 AoE)" : "MAX CASCADE";

    // Aggregate Party Blood & Shield for Diablo Blood Orb
    const totalPartyHp = party.reduce((s, m) => s + Math.max(0, m.hp), 0);
    const totalPartyMaxHp = Math.max(1, party.reduce((s, m) => s + Math.max(1, m.maxHp), 0));
    const totalPartyShield = party.reduce((s, m) => s + (m.hp > 0 ? m.shield || 0 : 0), 0);
    const bloodPct = Math.max(0, Math.min(100, (totalPartyHp / totalPartyMaxHp) * 100));
    const manaPct = Math.max(0, Math.min(100, (e.mana / Math.max(1, e.maxMana)) * 100));

    const tilesHtml = [];
    for (let row = 0; row < ARENA_ROWS; row++) {
      for (let col = 0; col < ARENA_COLS; col++) {
        const sum = e.getTileSummary(col, row);
        const enemy = e.getEnemyAt(col, row);
        const badgeColor =
          sum.state === "BURNING_OIL" ? "#fb923c" :
          sum.state === "ELECTRIFIED" ? "#38bdf8" :
          sum.state === "OIL" ? "#c084fc" :
          sum.state === "WATER" ? "#7dd3fc" : "#8c7a62";
        const canTarget = Boolean(
          selectedInfo &&
          (selectedInfo.targetMode === "TILE" || (selectedInfo.targetMode === "ENEMY" && enemy))
        );
        const snareable = enemy && !enemy.isBoss && !enemy.isPylon && (enemy.hp / enemy.maxHp) <= 0.35;
        const isHit = this.hitTileKey === `${col},${row}`;
        const shortBadge = selectedCard && canTarget ? e.getTileShortBadge(col, row, selectedCard) : null;
        const curPct = enemy ? Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100)) : 0;
        const prevPct = enemy ? (this._prevHpMap.get(enemy.uid) ?? curPct) : curPct;
        if (enemy) this._prevHpMap.set(enemy.uid, curPct);
        const counter = enemy?.counterTraitId ? ENEMY_COUNTER_TRAITS[enemy.counterTraitId] : null;
        const rarityClass = enemy?.isBoss ? "boss" : enemy?.isElite || counter ? "rare" : "";
        const nameplateColor = enemy?.isBoss ? "#fca5a5" : enemy?.isElite || counter ? "#fbbf24" : "#e9dfd1";

        tilesHtml.push(`
          <div class="tfa-tile ${canTarget ? "targetable" : ""}" data-tile-col="${col}" data-tile-row="${row}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
              <span class="tfa-tile-meta" style="color:${badgeColor};">${sum.state}</span>
              ${shortBadge ? `<span class="tfa-tile-meta" style="color:${shortBadge.color};">${shortBadge.text}</span>` : ""}
              ${enemy ? `<span class="tfa-tile-meta tfa-mono ${enemy.intent?.dmg ? "intent-atk" : ""}" style="color:#fbbf24;">${enemy.intent?.label || ""} ${enemy.intent?.dmg ? `⚔ ${enemy.intent.dmg}` : enemy.intent?.value ? `🛡 +${enemy.intent.value}` : ""}</span>` : ""}
            </div>
            ${enemy ? `
              <div class="tfa-enemy-card ${rarityClass} ${snareable ? "snareable" : ""} ${isHit ? "hit" : ""}">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;gap:4px;">
                  <span class="${enemy.isBoss || enemy.isElite ? "tfa-serif" : ""}" style="color:${nameplateColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${enemy.icon} ${enemy.name}</span>
                  <span class="tfa-mono" style="font-size:10px;">${enemy.hp}/${enemy.maxHp}</span>
                </div>
                <div class="tfa-hp-track">
                  <div class="tfa-hp-trail" data-hp-trail="1" data-target-width="${curPct}%" style="width:${Math.max(curPct, prevPct)}%;"></div>
                  <div class="tfa-hp-fill" style="width:${curPct}%;background:${enemy.isBoss ? "#dc2626" : enemy.isElite ? "#d97706" : "#b91c1c"};"></div>
                </div>
                ${counter ? `<div style="font-size:9px;color:${counter.color};font-weight:700;" title="${counter.desc}">${counter.name}</div>` : ""}
                <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:9px;align-items:center;">
                  ${enemy.shield > 0 ? `<span style="color:#7dd3fc;font-weight:800;">Ward ${enemy.shield}</span>` : ""}
                  ${enemy.isBoss && bossHasPylons ? `<span style="color:#38bdf8;font-weight:800;">Pylon Ward -50%</span>` : ""}
                  ${enemy.wetTimer > 0 ? `<span style="color:#7dd3fc;">Wet</span>` : ""}
                  ${enemy.oiledTimer > 0 ? `<span style="color:#c084fc;">Oiled</span>` : ""}
                  ${enemy.burnTimer > 0 ? `<span style="color:#fb923c;">Burn</span>` : ""}
                  ${enemy.steamedTimer > 0 ? `<span style="color:#e9dfd1;">Steamed -30%</span>` : ""}
                  ${enemy.stunTimer > 0 ? `<span style="color:#fbbf24;">Stun</span>` : ""}
                  ${snareable ? `<button class="tfa-btn" data-quick-snare="${enemy.uid}" ${e.mana < 1 || e.isResolving ? "disabled" : ""} style="padding:2px 6px;font-size:9px;background:#0f3a36;border-color:#2dd4bf;color:#5eead4;">Beast Snare (1⚡)</button>` : ""}
                </div>
              </div>
            ` : `<div class="tfa-mono" style="font-size:10px;color:rgba(201,162,85,0.28);text-align:center;margin:auto 0;">[${col + 1},${row + 1}]</div>`}
          </div>
        `);
      }
    }

    const anyPlayable = e.hand.some((c) => e.mana >= getCardDisplay(c).cost);
    const bossPct = boss ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) : 0;

    return `
      <div class="tfa-main-grid">
        <div class="tfa-panel">
          <div class="tfa-panel-title">
            <span>Warband Souls</span>
            <span class="tfa-mono" style="font-size:10px;color:#9c8f7d;">Lead #${e.selectedPartySlot + 1}</span>
          </div>
          ${party.map((m, idx) => {
            const traits = getMonsterTraitList(m);
            const gene = m.mutationGeneId ? MUTATION_GENES[m.mutationGeneId] : null;
            const isSel = idx === e.selectedPartySlot;
            const isPulsing = this.pulsedCreatureUid === m.uid;
            const mCurPct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
            const mPrevPct = this._prevHpMap.get(m.uid) ?? mCurPct;
            this._prevHpMap.set(m.uid, mCurPct);
            const cap = m.socketCapacity || 3;
            const gems = m.socketedGems || [];

            return `
              <div class="tfa-party-slot ${isSel ? "selected" : ""} ${isPulsing ? "pulsing" : ""} ${m.hp <= 0 ? "dead" : ""}" data-party-slot="${idx}" data-party-uid="${m.uid}">
                <div style="display:flex;align-items:center;gap:8px;">
                  ${renderChimeraSvg(m, 38)}
                  <div style="flex:1;min-width:0;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                      <strong class="tfa-serif" style="color:${m.color};font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${m.name} <span style="color:#fbbf24;">${"★".repeat(m.starTier)}</span></strong>
                      <span class="tfa-mono" style="font-size:10px;color:#d6cbb9;">${isPulsing ? `<span style="color:#fbbf24;font-weight:900;">PROC · </span>` : ""}ATK ${m.atk + (m.tempAtk || 0)} · 🛡${m.shield}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;margin-top:3px;">
                      <div class="tfa-hp-track" style="flex:1;">
                        <div class="tfa-hp-trail" data-hp-trail="1" data-target-width="${mCurPct}%" style="width:${Math.max(mCurPct, mPrevPct)}%;"></div>
                        <div class="tfa-hp-fill" style="width:${mCurPct}%;background:linear-gradient(90deg,#991b1b,#dc2626);"></div>
                      </div>
                      <span class="tfa-mono" style="font-size:10px;color:#e9dfd1;">${m.hp}/${m.maxHp}</span>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:4px;">
                      <div class="tfa-socket-row" title="Linked Trait & Macro Gem Sockets (Click to open Lab)">
                        ${Array.from({ length: cap }).map((_, sIdx) => {
                          const gem = gems[sIdx];
                          const tr = gem ? TF_TRAITS[gem.traitId] : null;
                          const linkHtml = sIdx > 0 ? `<span class="tfa-socket-link ${gems[sIdx - 1] && gem ? "" : "unlinked"}"></span>` : "";
                          const orbStyle = tr
                            ? `background:radial-gradient(circle at 35% 30%, #ffffff 0%, ${tr.color} 45%, #16110e 100%);border-color:${gem.corrupted ? "#e11d48" : tr.color};`
                            : "";
                          const hoverDesc = tr
                            ? `${gem.name} (${tr.triggerLabel}): ${tr.effectLabel} · ${Math.round((gem.powerMult || 1) * 100)}% Power${gem.corrupted ? " [Vaal]" : ""}`
                            : `Empty Trait Socket ${sIdx + 1}/${cap} on ${m.name} — Click to socket in Atlas & Lab`;
                          return `${linkHtml}<button type="button" class="tfa-socket-orb ${tr ? "filled" : ""} ${gem?.corrupted ? "vaal" : ""}" data-socket-hover="${hoverDesc.replace(/"/g, "&quot;")}" style="${orbStyle}" aria-label="${hoverDesc}"></button>`;
                        }).join("")}
                      </div>
                      ${gene ? `<span style="font-size:9px;color:${gene.color};font-weight:700;">${gene.name}</span>` : `<span class="tfa-mono" style="font-size:9px;color:#8c7a62;">${gems.length}/${cap} Linked</span>`}
                    </div>
                  </div>
                </div>
                ${traits.map(({ trait, gem }) => `
                  <div class="tfa-trait-line">
                    <strong style="color:${trait.color};">${trait.name}</strong>
                    <span style="color:#9c8f7d;"> · ${trait.triggerLabel}${gem?.corrupted ? " · Vaal" : ""}</span>
                  </div>
                `).join("")}
              </div>
            `;
          }).join("")}
          <div style="font-size:10px;color:#9c8f7d;padding-top:4px;border-top:1px solid rgba(201,162,85,0.16);">
            ${resonances.length > 0
              ? resonances.map((r) => `<div><strong style="color:${r.color};">${r.name}</strong> · ${r.desc}</div>`).join("")
              : "Pair matching elements for Warband Aura Resonances."
            }
          </div>
        </div>

        <div class="tfa-panel">
          <div class="tfa-panel-title">
            <span>Crucible Arena (3×2)</span>
            <span style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;color:${selectedInfo ? "#fbbf24" : "#9c8f7d"};">
              ${selectedInfo ? `Target ${selectedInfo.targetMode}: ${selectedInfo.name}` : "Choose an Ability Gem below"}
            </span>
          </div>
          ${boss ? `
            <div class="tfa-boss-frame">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
                <strong class="tfa-serif" style="color:#fca5a5;">${boss.icon} ${boss.name} ${bossHasPylons ? "· Pylon Ward (-50% DMG)" : ""}</strong>
                <span class="tfa-mono" style="color:#fde68a;">${boss.hp} / ${boss.maxHp}</span>
              </div>
              <div class="tfa-boss-track">
                <div class="tfa-boss-ticks"></div>
                <div class="tfa-hp-fill" style="width:${bossPct}%;background:linear-gradient(90deg,#7f1d1d,#dc2626 65%,#ef4444);"></div>
              </div>
            </div>
          ` : ""}
          <div class="tfa-arena-wrap ${e.flashSurgeActive ? "flash-surge" : ""} ${selectedInfo ? "cast-ready" : ""} ${this.arenaKick ? "impact-kick" : ""}">
            <canvas class="tfa-arena-canvas" id="tfa-arena-canvas" width="${ARENA_W}" height="${ARENA_H}"></canvas>
            <div class="tfa-arena-grid" id="tfa-arena-grid">
              ${tilesHtml.join("")}
            </div>
            <svg id="tfa-preview-svg" class="tfa-beam-svg" style="z-index:20;" aria-hidden="true"></svg>
            ${this.impactCallout ? `
              <div class="tfa-impact-callout" style="color:${this.impactCallout.color};">
                <div class="tfa-serif" style="font-size:16px;font-weight:900;">${this.impactCallout.title}</div>
                ${this.impactCallout.detail ? `<div style="font-size:11px;color:#e9dfd1;margin-top:2px;">${this.impactCallout.detail}</div>` : ""}
              </div>
            ` : ""}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:#9c8f7d;">
            <span>Water+⚡=Conduct · Water+🔥=Steam · Oil+🔥=Inferno · Burn/Oil+⚡=Overload · Snare ≤35%</span>
            ${!e.flashSurgeUsedFloor ? `<button class="tfa-btn gold" id="tfa-flash-burst" ${e.isResolving ? "disabled" : ""}>Quicksilver Surge (+1 Mana)</button>` : ""}
          </div>
        </div>

        <div class="tfa-panel">
          <div class="tfa-chain-banner ${chainTierClass}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="tfa-serif" style="font-size:11px;font-weight:800;color:#d9b878;">${chainRank}</span>
              <span class="tfa-mono tfa-chain-num ${e.chainCount > 0 ? "tick" : ""}" style="color:${chainColor};">CHAIN x${e.chainCount}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#d6cbb9;">
              <span>Next Threshold</span>
              <strong style="color:#fbbf24;">${nextMilestone}</strong>
            </div>
            <div class="tfa-mono" style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#d6cbb9;">
              <span>${e.lastCascadeDmg || 0} DMG · ${e.lastCascadeReactions || 0} React</span>
              <strong style="color:${chainColor};">×${(1 + e.chainCount * 0.15).toFixed(2)} Mult</strong>
            </div>
            <div class="tfa-hp-track" style="height:5px;">
              <div class="tfa-hp-fill" style="width:${Math.min(100, (e.chainCount / 18) * 100)}%;background:linear-gradient(90deg,#b45309,${chainColor});"></div>
            </div>
          </div>
          <div class="tfa-panel-title">
            <span>Combat Chronicle</span>
            <span class="tfa-mono" style="font-size:10px;color:#9c8f7d;">Turn ${e.turnNum}</span>
          </div>
          <div class="tfa-log">
            ${e.logs.map((l) => `<div class="${l.cls}">${l.text}</div>`).join("")}
          </div>
        </div>
      </div>

      <div class="tfa-arpg-deck">
        <div class="tfa-orb-wrap" title="Warband Vitality & Arcane Ward">
          <div class="tfa-orb-shell ${totalPartyShield > 0 ? "shielded" : ""}">
            <div class="tfa-orb-liquid blood" style="height:${bloodPct.toFixed(1)}%;"></div>
            <div class="tfa-orb-glare"></div>
            <div class="tfa-orb-readout">
              <div class="tfa-mono" style="font-size:13px;font-weight:900;color:#fef2f2;">${totalPartyHp}</div>
              <div class="tfa-mono" style="font-size:9px;color:#fecaca;">/ ${totalPartyMaxHp}</div>
              ${totalPartyShield > 0 ? `<div class="tfa-mono" style="font-size:9px;color:#7dd3fc;">+${totalPartyShield} Ward</div>` : ""}
            </div>
          </div>
          <span class="tfa-serif" style="font-size:10px;color:#d9b878;">LIFE</span>
        </div>

        <div class="tfa-hand-bar">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button class="tfa-btn tfa-mono" data-open-deck="1" style="padding:4px 9px;font-size:11px;">Draw ${e.drawPile.length}</button>
              <button class="tfa-btn tfa-mono" data-open-deck="1" style="padding:4px 9px;font-size:11px;">Grave ${e.discardPile.length}</button>
              <span class="tfa-mono" style="font-size:11px;color:#2dd4bf;">Eggs ${e.pendingEggs.length}</span>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              ${e.getSnareableEnemies().length > 0 ? `<button class="tfa-btn" id="tfa-quick-snare-bar" ${e.mana < 1 || e.isResolving ? "disabled" : ""} style="background:#0f3a36;border-color:#2dd4bf;color:#5eead4;">Beast Snare Flask (1⚡)</button>` : ""}
              <button class="tfa-btn danger ${!anyPlayable && !e.isResolving ? "ready-end" : ""}" id="tfa-end-turn" ${e.isResolving ? "disabled" : ""}>End Turn</button>
            </div>
          </div>

          <div class="tfa-hand-cards">
            ${e.hand.length === 0 ? `<div style="font-size:12px;color:#9c8f7d;padding:12px;">Hand empty — select End Turn to draw 5 skill gems.</div>` : ""}
            ${e.hand.map((card, cIdx) => {
              const info = getCardDisplay(card);
              const cantAfford = e.mana < info.cost || e.isResolving;
              const isSel = e.selectedCardUid === card.uid;
              const mid = (e.hand.length - 1) / 2;
              const offset = cIdx - mid;
              const fanRot = (offset * 1.4).toFixed(2);
              const fanY = (Math.abs(offset) * 1.8).toFixed(1);
              return `
                <button class="tfa-card ${isSel ? "selected" : ""}" data-card-uid="${card.uid}" ${cantAfford ? "disabled" : ""} style="border-color:${isSel ? "#fbbf24" : info.color};--fan-rot:${fanRot}deg;--fan-y:${fanY}px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:4px;">
                    <span class="tfa-serif" style="font-size:11px;font-weight:700;color:${info.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${info.icon} ${info.name}</span>
                    <span class="tfa-mono" style="font-size:11px;font-weight:800;color:#7dd3fc;">${info.cost}⚡</span>
                  </div>
                  <div style="font-size:10px;color:#d6cbb9;line-height:1.35;">${info.desc}</div>
                  <div style="display:flex;justify-content:space-between;font-size:9px;color:#9c8f7d;">
                    <span>[${cIdx + 1}] ${info.kind === "SPELL_GEM" ? "Skill Gem" : info.kind}</span>
                    <span>${info.targetMode === "NONE" ? "Instant" : info.targetMode}</span>
                  </div>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <div class="tfa-orb-wrap" title="Arcane Mana Pool">
          <div class="tfa-orb-shell">
            <div class="tfa-orb-liquid mana" style="height:${manaPct.toFixed(1)}%;"></div>
            <div class="tfa-orb-glare"></div>
            <div class="tfa-orb-readout">
              <div class="tfa-mono" style="font-size:15px;font-weight:900;color:#eff6ff;">${e.mana}</div>
              <div class="tfa-mono" style="font-size:9px;color:#bfdbfe;">/ ${e.maxMana}</div>
            </div>
          </div>
          <span class="tfa-serif" style="font-size:10px;color:#7dd3fc;">MANA</span>
        </div>
      </div>
    `;
  }

  _renderVictoryHtml() {
    const e = this.engine;
    const drops = e.forgeGame.altarDrops;
    return `
      <div class="tfa-intermission">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <div class="tfa-serif" style="font-size:17px;font-weight:900;color:#4ade80;">DEPTH ${e.floorNum} · CRUCIBLE ${e.battleNum}/4 CLEARED</div>
            <div style="font-size:12px;color:#9c8f7d;">Claim Loot Beam Drops or enter the Sanctum for Atlas Idols, Trait Sockets & Vaal Forging.</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="tfa-btn gold" id="tfa-vic-hub">Sanctum, Atlas & Forge</button>
            <button class="tfa-btn primary" id="tfa-vic-next">Next Encounter (${e.battleNum + 1}/4)</button>
          </div>
        </div>
        ${this._renderHatchedEggsHtml()}
        ${drops.length > 0 ? `
          <div class="tfa-panel">
            <div class="tfa-panel-title">
              <span>Altar Loot Filter Drops (${drops.length})</span>
              <button class="tfa-btn primary" id="tfa-collect-all">Loot All</button>
            </div>
            <div class="tfa-grid-4">
              ${drops.map((d) => {
                const tierCls = d.tier >= 5 ? "tier-5" : d.tier === 4 ? "tier-4" : d.tier === 3 ? "tier-3" : "";
                return `
                  <button class="tfa-loot-label ${tierCls}" data-collect-uid="${d.uid}">
                    <strong class="tfa-serif" style="color:${d.tier >= 5 ? "#fde047" : d.color};">T${d.tier} ${CARD_DEFS[d.gemDefId]?.name || d.name}</strong>
                    <span style="color:#d6cbb9;">Click to stash in Vaal Forge</span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  _renderIntermissionHtml() {
    const e = this.engine;
    const tab = e.intermissionTab;
    return `
      <div class="tfa-intermission">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <div class="tfa-serif" style="font-size:17px;font-weight:900;color:#d9b878;">ABYSSAL SANCTUM · DEPTH ${e.floorNum}</div>
            <div style="font-size:12px;color:#9c8f7d;">Socket Trait Macros, equip Atlas Map Idols, breed Chimeras, or Vaal Corrupt Gems before delving deeper.</div>
          </div>
          <button class="tfa-btn primary" id="tfa-deploy-next">
            ${e.battleNum >= 4 ? `Delve Depth ${e.floorNum + 1}` : `Deploy Battle ${e.battleNum + 1}/4`}
          </button>
        </div>

        ${this._renderHatchedEggsHtml()}

        <div class="tfa-tabs">
          <button class="tfa-btn ${tab === "FORGE" ? "active" : ""}" data-tab="FORGE">Vaal Forge</button>
          <button class="tfa-btn ${tab === "LAB" ? "active" : ""}" data-tab="LAB">Sockets & Genetics Lab</button>
          <button class="tfa-btn ${tab === "ATLAS" ? "active" : ""}" data-tab="ATLAS">Atlas Idol Board (${e.equippedAtlasIdols.length}/4)</button>
          <button class="tfa-btn ${tab === "SHOP" ? "active" : ""}" data-tab="SHOP">Merchant & Banish</button>
          <button class="tfa-btn ${tab === "SANCTUARY" ? "active" : ""}" data-tab="SANCTUARY">Packs & Sanctuary (${e.sanctuary.length})</button>
        </div>

        ${tab === "FORGE" ? this._renderForgeTabHtml() : ""}
        ${tab === "LAB" ? this._renderLabTabHtml() : ""}
        ${tab === "ATLAS" ? this._renderAtlasTabHtml() : ""}
        ${tab === "SHOP" ? this._renderShopTabHtml() : ""}
        ${tab === "SANCTUARY" ? this._renderSanctuaryTabHtml() : ""}
      </div>
    `;
  }

  _renderHatchedEggsHtml() {
    const e = this.engine;
    if (!e.lastHatched || e.lastHatched.length === 0) return "";
    return `
      <div class="tfa-panel" style="border-color:#2dd4bf;">
        <div class="tfa-panel-title">
          <span style="color:#5eead4;">Chromatic & Mutated Eggs (${e.lastHatched.length})</span>
          <button class="tfa-btn" id="tfa-crack-all-eggs">Hatch All</button>
        </div>
        ${e.lastHatched.map((m) => {
          const taps = this._eggTaps.get(m.uid) ?? 0;
          const gene = m.mutationGeneId ? MUTATION_GENES[m.mutationGeneId] : null;
          if (taps < 3) {
            return `
              <div class="tfa-egg-pod">
                <div>
                  <strong style="color:#5eead4;">Mutated Egg (${taps}/3 Taps)</strong>
                  <div style="font-size:11px;color:#99f6e4;">${gene ? `Mutation Gene Detected: ${gene.name}` : "Tap to crack open"}</div>
                </div>
                <button class="tfa-btn primary" data-crack-egg="${m.uid}">Tap Egg (${3 - taps})</button>
              </div>
            `;
          }
          return `
            <div style="display:flex;align-items:center;gap:10px;font-size:12px;">
              ${renderChimeraSvg(m, 34)}
              <div>
                <strong class="tfa-serif" style="color:${m.color};">${m.name} (${m.socketCapacity} Sockets)</strong>
                <div style="font-size:11px;color:#d6cbb9;">${TF_TRAITS[m.traitId]?.name}${gene ? ` · Gene: ${gene.name}` : ""}</div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  _renderForgeTabHtml() {
    const e = this.engine;
    const fg = e.forgeGame;
    const sel = fg.selectedSlot !== null ? fg.mergeGrid[fg.selectedSlot] : null;
    const spellCards = e.masterDeck.filter((c) => CARD_DEFS[c.defId]?.kind === "SPELL_GEM");
    const noBrick = e.getAtlasMods().noBrick;
    const isCharging = this.vaalRitual?.phase === "CHARGING";

    return `
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${fg.altarDrops.length > 0 ? `
          <div class="tfa-panel">
            <div class="tfa-panel-title">
              <span>Pending Loot Filter Drops (${fg.altarDrops.length})</span>
              <button class="tfa-btn primary" id="tfa-collect-all">Collect All</button>
            </div>
            <div class="tfa-grid-4">
              ${fg.altarDrops.map((d) => {
                const tierCls = d.tier >= 5 ? "tier-5" : d.tier === 4 ? "tier-4" : d.tier === 3 ? "tier-3" : "";
                return `
                  <button class="tfa-loot-label ${tierCls}" data-collect-uid="${d.uid}">
                    <strong class="tfa-serif" style="color:${d.tier >= 5 ? "#fde047" : d.color};">T${d.tier} ${CARD_DEFS[d.gemDefId]?.name || d.name}</strong>
                    <span style="color:#d6cbb9;">Collect to Altar Grid</span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}

        <div class="tfa-panel">
          <div class="tfa-panel-title">
            <span>Vaal Corruption Altar (Merge Equal Tiers up to T7)</span>
            <span style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;color:#fbbf24;">${e.forgeBanner || "Select 2 equal gems to merge, or Vaal Corrupt"}</span>
          </div>
          <div class="tfa-grid-4">
            ${fg.mergeGrid.map((item, idx) => {
              const isSel = fg.selectedSlot === idx;
              const ritualClass = isCharging && isSel ? "vaal-charging" :
                this.brickedSlot === idx ? "vaal-bricked" :
                this.blessedSlotIdx === idx ? "vaal-blessed" : "";
              return `
                <button class="tfa-slot-box ${isSel ? "selected" : ""} ${ritualClass}" data-forge-slot="${idx}" style="border-color:${item ? item.color : "#3c2e1c"};">
                  ${item ? `
                    <strong class="tfa-serif" style="color:${item.color};">T${item.tier} ${CARD_DEFS[item.gemDefId]?.name || item.name}</strong>
                    <span class="tfa-mono" style="color:${item.corrupted ? "#f43f5e" : "#9c8f7d"};">${item.corrupted ? "VAAL BLESSED 2.5x" : "Ready"}</span>
                  ` : `<span style="color:#5c4b35;margin:auto;">Empty Altar Socket</span>`}
                </button>
              `;
            }).join("")}
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button class="tfa-btn danger" id="tfa-btn-vaal" ${!sel || sel.corrupted || isCharging ? "disabled" : ""}>
              ${isCharging ? "Corrupting..." : `Vaal Corrupt (${noBrick ? "0% Brick Protected" : "25% Brick | 30% 2.5x | 45% +1T"})`}
            </button>
            <button class="tfa-btn" id="tfa-btn-salvage" ${!sel ? "disabled" : ""}>Salvage (+Shards)</button>
          </div>

          ${sel ? `
            <div style="border-top:1px solid rgba(201,162,85,0.2);padding-top:8px;">
              <div style="font-size:11px;font-weight:700;color:#d9b878;margin-bottom:6px;">Infuse Selected Gem into Grimoire Skill Card:</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${spellCards.map((c) => {
                  const info = getCardDisplay(c);
                  return `<button class="tfa-btn" data-infuse-card="${c.uid}" style="border-color:${info.color};">${info.icon} ${info.name}</button>`;
                }).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  }

  _renderLabTabHtml() {
    const e = this.engine;
    const selGem = e.traitStash.find((g) => g.uid === e.selectedTraitGemUid) || e.traitStash[0] || null;
    const pMon = e.roster.find((m) => m.uid === this.fusionA) || e.roster[0];
    const dMon = e.roster.find((m) => m.uid === this.fusionB) || e.roster[1];
    const canFuse = e.fusionReady && e.roster.length >= 4 && pMon && dMon && pMon.uid !== dMon.uid;

    return `
      <div class="tfa-grid-2">
        <div class="tfa-panel">
          <div class="tfa-panel-title">
            <span>Trait & Macro Gem Stash (${e.traitStash.length})</span>
            <div style="display:flex;gap:6px;">
              <button class="tfa-btn gold" id="tfa-craft-macro" ${e.forgeGame.shards < 12 ? "disabled" : ""}>Forge Macro Gem (12 Shards)</button>
              <button class="tfa-btn danger" id="tfa-corrupt-tgem" ${!selGem || selGem.corrupted ? "disabled" : ""}>Vaal Corrupt Gem</button>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:210px;overflow-y:auto;">
            ${e.traitStash.length === 0 ? `<div style="font-size:11px;color:#9c8f7d;">No Trait Gems in stash — unsocket from a soul, clear battles, or Forge a Macro Gem.</div>` : ""}
            ${e.traitStash.map((g) => {
              const trait = TF_TRAITS[g.traitId];
              const isSel = selGem?.uid === g.uid;
              return `
                <button class="tfa-slot-box ${isSel ? "selected" : ""}" data-select-tgem="${g.uid}" style="min-height:auto;border-color:${isSel ? "#fbbf24" : trait.color};">
                  <div style="display:flex;justify-content:space-between;width:100%;">
                    <strong style="color:${trait.color};">${g.name} T${g.tier}${g.corrupted ? " (Vaal)" : ""}</strong>
                    <span class="tfa-mono" style="color:#9c8f7d;">${Math.round(g.powerMult * 100)}% Pwr${g.extraTriggers ? ` · +${g.extraTriggers} Trig` : ""}</span>
                  </div>
                  <div style="font-size:10px;color:#d6cbb9;">${trait.triggerLabel} · ${trait.effectLabel}</div>
                </button>
              `;
            }).join("")}
          </div>

          <div class="tfa-panel-title" style="margin-top:6px;padding-top:8px;">
            <span>Genetics Breeding Altar ${e.fusionReady ? "(Ready)" : "(Used This Depth)"}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:12px;">
            <label style="display:flex;flex-direction:column;gap:4px;">
              <span>Primary Lineage (Keeps Stats & Star Tier)</span>
              <select id="tfa-fuse-a" style="background:#17120e;color:#e9dfd1;border:1px solid #5c4627;padding:6px;border-radius:3px;">
                ${e.roster.map((m) => `<option value="${m.uid}" ${m.uid === this.fusionA ? "selected" : ""}>${m.name} (${m.starTier}★ · ${m.socketCapacity} Sockets)</option>`).join("")}
              </select>
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;">
              <span>Donor Lineage (Inherits Trait + Crest + 4th Socket)</span>
              <select id="tfa-fuse-b" style="background:#17120e;color:#e9dfd1;border:1px solid #5c4627;padding:6px;border-radius:3px;">
                ${e.roster.map((m) => `<option value="${m.uid}" ${m.uid === this.fusionB ? "selected" : ""}>${m.name} (${TF_TRAITS[m.traitId]?.name})</option>`).join("")}
              </select>
            </label>
            <button class="tfa-btn primary" id="tfa-btn-fuse" ${canFuse ? "" : "disabled"}>Breed Chimera Hybrid</button>
          </div>
        </div>

        <div class="tfa-panel">
          <div class="tfa-panel-title">
            <span>Warband Sockets & Roster (${e.roster.length} Souls)</span>
            <span style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;color:#9c8f7d;">${selGem ? `Selected: ${selGem.name}` : "Select a Gem on left"}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;max-height:430px;overflow-y:auto;">
            ${e.roster.map((m) => {
              const slotIdx = e.partyUids.indexOf(m.uid);
              const gene = m.mutationGeneId ? MUTATION_GENES[m.mutationGeneId] : null;
              const sockets = m.socketedGems || [];
              const cap = m.socketCapacity || 3;
              return `
                <div class="tfa-party-slot" style="cursor:default;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <div style="display:flex;align-items:center;gap:8px;">
                      ${renderChimeraSvg(m, 34)}
                      <div>
                        <strong class="tfa-serif" style="color:${m.color};font-size:12px;">${m.name} (${m.starTier}★)</strong>
                        <div style="font-size:10px;color:#9c8f7d;">Core: ${TF_TRAITS[m.traitId]?.name}${gene ? ` · ${gene.name}` : ""}</div>
                      </div>
                    </div>
                    <div style="display:flex;gap:4px;">
                      ${[0, 1, 2].map((s) => `
                        <button class="tfa-btn ${slotIdx === s ? "active" : ""}" data-assign-slot="${s}" data-assign-mon="${m.uid}" style="padding:3px 6px;font-size:10px;">S${s + 1}</button>
                      `).join("")}
                      <button class="tfa-btn gold" data-archive-mon="${m.uid}" style="padding:3px 7px;font-size:10px;" title="Archive into Persistent Sanctuary">Archive</button>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                    ${Array.from({ length: cap }).map((_, sIdx) => {
                      const gem = sockets[sIdx];
                      if (gem) {
                        const tr = TF_TRAITS[gem.traitId];
                        return `<button class="tfa-btn" data-unsocket-mon="${m.uid}" data-unsocket-gem="${gem.uid}" style="font-size:10px;padding:3px 7px;border-color:${tr.color};color:${tr.color};" title="Click to unsocket">${tr.name} ×</button>`;
                      }
                      return `<button class="tfa-btn" data-socket-mon="${m.uid}" ${!selGem ? "disabled" : ""} style="font-size:10px;padding:3px 7px;border-style:dashed;color:#d9b878;">+ Socket ${selGem ? selGem.name.replace("Macro: ", "") : "Empty"}</button>`;
                    }).join("")}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  _renderAtlasTabHtml() {
    const e = this.engine;
    const mods = e.getAtlasMods();
    return `
      <div class="tfa-panel">
        <div class="tfa-panel-title">
          <span>Atlas Map Device Idols (${e.equippedAtlasIdols.length}/4 Slotted)</span>
          <span class="tfa-mono" style="color:#fbbf24;">Shards: ${e.forgeGame.shards}</span>
        </div>
        <div style="font-size:11px;color:#9c8f7d;">
          Active Map Modifiers:
          ${e.equippedAtlasIdols.length === 0 ? "None (Standard Delve)" : ""}
          ${mods.startOiled ? "Enemies Start Oiled · " : ""}
          ${mods.startWater ? "Arena Waterlogged (+1 Mana) · " : ""}
          ${mods.overloadBonus > 0 ? `+${mods.overloadBonus} Overload Rank · ` : ""}
          ${mods.noBrick ? "0% Vaal Brick · " : ""}
          ${mods.extraElite ? "+1 Counter-Elite & Drop · " : ""}
          ${mods.chronoChain ? "Chrono x8 Bonus · " : ""}
          ${mods.shardMult > 0 ? `+${Math.round(mods.shardMult * 100)}% Shards` : ""}
        </div>
        <div class="tfa-grid-2">
          ${ATLAS_IDOLS.map((idol) => {
            const owned = e.ownedAtlasIdols.includes(idol.id);
            const eq = e.equippedAtlasIdols.includes(idol.id);
            return `
              <button class="tfa-slot-box ${eq ? "selected" : ""}" data-atlas-idol="${idol.id}" style="border-color:${eq ? idol.color : "#493822"};">
                <div style="display:flex;justify-content:space-between;width:100%;">
                  <strong class="tfa-serif" style="color:${idol.color};">${idol.name}</strong>
                  <span class="tfa-mono" style="color:${eq ? "#4ade80" : owned ? "#7dd3fc" : "#fbbf24"};">${eq ? "SLOTTED" : owned ? "EQUIP" : `UNLOCK (${idol.cost} Shards)`}</span>
                </div>
                <div style="color:#bbf7d0;font-size:10px;">Upside: ${idol.upside}</div>
                <div style="color:#fca5a5;font-size:10px;">Risk: ${idol.downside}</div>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  _renderShopTabHtml() {
    const e = this.engine;
    const sg = e.shopGame;
    return `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <span style="font-size:12px;color:#fbbf24;">${e.shopBanner || "Recruit Souls (3-of-a-kind merges 1★->2★->3★) or Banish bloodlines."}</span>
          <div style="display:flex;gap:8px;">
            <button class="tfa-btn" id="tfa-shop-reroll">Reroll (${sg.freeRerolls > 0 ? "Free" : "2g"})</button>
            <button class="tfa-btn gold" id="tfa-shop-cache" ${sg.pendingCaches <= 0 ? "disabled" : ""}>Reliquary Cache (${sg.pendingCaches})</button>
          </div>
        </div>
        <div class="tfa-grid-4">
          ${sg.shopSlots.map((wId, idx) => {
            if (!wId) return `<div class="tfa-slot-box" style="cursor:default;"><span style="color:#5c4b35;margin:auto;">Claimed / Banished</span></div>`;
            const info = getShopDisplayInfo(wId);
            return `
              <div class="tfa-slot-box" style="cursor:default;">
                <strong class="tfa-serif" style="color:${info.creature?.color || "#fff"};">${info.label} (${info.cost}g)</strong>
                <div style="font-size:10px;color:#d6cbb9;">${info.sub}</div>
                <div style="display:flex;gap:4px;">
                  <button class="tfa-btn primary" data-buy-idx="${idx}" style="flex:1;">Recruit</button>
                  <button class="tfa-btn danger" data-banish-idx="${idx}" ${sg.banishes <= 0 ? "disabled" : ""}>Banish (${sg.banishes})</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
        ${sg.offeredRelics.length > 0 ? `
          <div class="tfa-panel">
            <div class="tfa-panel-title"><span>Choose a Warband Relic</span></div>
            <div class="tfa-grid-2">
              ${sg.offeredRelics.map((r, rIdx) => `
                <button class="tfa-slot-box" data-pick-relic="${rIdx}">
                  <strong class="tfa-serif" style="color:#fbbf24;">${r.name}</strong>
                  <span style="color:#d6cbb9;">${r.desc}</span>
                </button>
              `).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  _renderSanctuaryTabHtml() {
    const e = this.engine;
    const fg = e.forgeGame;
    return `
      <div class="tfa-grid-2">
        <div class="tfa-panel">
          <div class="tfa-panel-title">
            <span>Mythic Soul Pity Packs</span>
            <span class="tfa-mono" style="color:#7dd3fc;">Pity ${fg.pity}/${fg.hardPity}${fg.guaranteeNextFeatured ? " · 50/50 Guaranteed" : ""}</span>
          </div>
          <button class="tfa-btn primary" id="tfa-btn-pack" ${fg.shards < 15 ? "disabled" : ""}>Open Mythic Pack (15 Shards)</button>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${e.lastPackResults.map((res) => `
              <div style="display:flex;align-items:center;gap:8px;padding:6px;background:#17120e;border:1px solid ${res.color};border-radius:3px;font-size:11px;">
                ${renderChimeraSvg(res.monster, 32)}
                <div>
                  <strong class="tfa-serif" style="color:${res.color};">T${res.tier} ${res.monster.name} (${res.monster.starTier}★)</strong>
                  <div style="color:#9c8f7d;">${TF_TRAITS[res.monster.traitId]?.name}${res.monster.mutationGeneId ? ` · ${MUTATION_GENES[res.monster.mutationGeneId].name}` : ""}</div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="tfa-panel">
          <div class="tfa-panel-title">
            <span>Persistent Menagerie Sanctuary (${e.sanctuary.length}/12)</span>
            <span style="font-family:'Plus Jakarta Sans',sans-serif;font-size:11px;color:#9c8f7d;">${e.sanctuaryImportUsed ? "Imported This Run" : "1 Import Per Run"}</span>
          </div>
          ${e.sanctuary.length === 0 ? `<div style="font-size:11px;color:#9c8f7d;">Archive any bred Chimera or Shiny Mutant from the Genetics Lab to carry it across seeded runs!</div>` : ""}
          <div style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;">
            ${e.sanctuary.map((s) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px;background:#17120e;border:1px solid #493822;border-radius:3px;font-size:11px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  ${renderChimeraSvg(s, 32)}
                  <div>
                    <strong class="tfa-serif" style="color:${s.color};">${s.name} (${s.starTier}★ · ${s.socketCapacity} Sockets)</strong>
                    <div style="color:#9c8f7d;">${TF_TRAITS[s.traitId]?.name}${(s.socketedGems || []).length ? ` + ${s.socketedGems.length} Gems` : ""}</div>
                  </div>
                </div>
                <div style="display:flex;gap:4px;">
                  <button class="tfa-btn primary" data-import-sanc="${s.uid}" ${e.sanctuaryImportUsed ? "disabled" : ""}>Import</button>
                  <button class="tfa-btn danger" data-remove-sanc="${s.uid}">Delete</button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  _renderDefeatHtml() {
    const e = this.engine;
    return `
      <div class="tfa-intermission" style="border-color:#991b1b;">
        <div class="tfa-serif" style="font-size:20px;font-weight:900;color:#fca5a5;">WARBAND FALLEN AT DEPTH ${e.floorNum}</div>
        <div style="font-size:12px;color:#d6cbb9;">Reached Depth ${e.floorNum} Battle ${e.battleNum}/4 · Best Chain x${e.bestChain} · Total Slain ${e.totalKills}</div>
        <div><button class="tfa-btn primary" id="tfa-restart-run">Resurrect Run (${e.seedStr})</button></div>
      </div>
    `;
  }

  _renderDeckModalHtml() {
    const e = this.engine;
    return `
      <div style="position:fixed;inset:0;background:rgba(6,5,5,0.88);z-index:50;display:flex;align-items:center;justify-content:center;padding:16px;">
        <div class="tfa-panel" style="max-width:760px;width:100%;max-height:82vh;overflow-y:auto;border-color:#b88b3a;">
          <div class="tfa-panel-title">
            <span>Skill Grimoire (${e.masterDeck.length} Gems)</span>
            <button class="tfa-btn" id="tfa-close-deck">Close</button>
          </div>
          ${e.phase === "COMBAT" ? `
            <div class="tfa-mono" style="font-size:11px;color:#d6cbb9;">
              Draw Tome: ${e.drawPile.length} · Hand: ${e.hand.length} · Graveyard: ${e.discardPile.length}
            </div>
          ` : ""}
          <div class="tfa-grid-4">
            ${e.masterDeck.map((c) => {
              const info = getCardDisplay(c);
              return `
                <div class="tfa-slot-box" style="border-color:${info.color};cursor:default;">
                  <strong class="tfa-serif" style="color:${info.color};">${info.icon} ${info.name} (${info.cost})</strong>
                  <span style="font-size:10px;color:#d6cbb9;">${info.desc}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  _renderLabModalHtml() {
    const e = this.engine;
    const tab = this.labModalTab || "LAB";
    return `
      <div style="position:fixed;inset:0;background:rgba(6,5,5,0.9);z-index:52;display:flex;align-items:center;justify-content:center;padding:16px;">
        <div class="tfa-panel" style="max-width:1040px;width:100%;max-height:86vh;overflow-y:auto;border-color:#c9a255;">
          <div class="tfa-panel-title" style="flex-wrap:wrap;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span style="color:#e5b96e;">Atlas Map Device, Genetics Lab & Sanctuary</span>
              <span class="tfa-mono" style="font-family:'JetBrains Mono',monospace;font-size:10px;color:#9c8f7d;">(Sockets apply live · Atlas floor mods deploy next battle)</span>
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <button class="tfa-btn ${tab === "LAB" ? "active" : ""}" data-modal-tab="LAB">Trait Sockets & Lab</button>
              <button class="tfa-btn ${tab === "ATLAS" ? "active" : ""}" data-modal-tab="ATLAS">Atlas Idols (${e.equippedAtlasIdols.length}/4)</button>
              <button class="tfa-btn ${tab === "SANCTUARY" ? "active" : ""}" data-modal-tab="SANCTUARY">Sanctuary (${e.sanctuary.length})</button>
              <button class="tfa-btn" id="tfa-close-lab">Close</button>
            </div>
          </div>
          ${tab === "LAB" ? this._renderLabTabHtml() : ""}
          ${tab === "ATLAS" ? this._renderAtlasTabHtml() : ""}
          ${tab === "SANCTUARY" ? this._renderSanctuaryTabHtml() : ""}
        </div>
      </div>
    `;
  }

  _triggerVaalRitual() {
    const e = this.engine;
    const fg = e.forgeGame;
    const selIdx = fg.selectedSlot;
    if (selIdx === null || !fg.mergeGrid[selIdx] || this.vaalRitual) return;
    const targetItem = fg.mergeGrid[selIdx];
    if (targetItem.corrupted) return;

    this.vaalRitual = { phase: "CHARGING", slotIdx: selIdx };
    audio.playVaalTension();
    this.render();

    window.clearTimeout(this._vaalTimer);
    this._vaalTimer = window.setTimeout(() => {
      if (this.destroyed) return;
      this.vaalRitual = null;
      const outcome = e.vaalCorruptSelected();
      if (!outcome) {
        this.render();
        return;
      }
      const rect = this.root.getBoundingClientRect();
      if (outcome.result === "BRICK") {
        this.brickedSlot = selIdx;
        audio.playGlassShatter();
        this.fx.flashScreen("#dc2626", 0.38);
        this.fx.spawnFloatText(rect.width * 0.5, rect.height * 0.38, "CORRUPTION BRICKED", "#f87171", { scale: 1.3 });
        window.clearTimeout(this._brickTimer);
        this._brickTimer = window.setTimeout(() => {
          if (!this.destroyed) {
            this.brickedSlot = null;
            this.render();
          }
        }, 700);
      } else {
        this.blessedSlotIdx = selIdx;
        audio.playLootBeam(outcome.tier || 5);
        this.fx.flashScreen(outcome.result === "VALUE" ? "#e879f9" : "#fbbf24", 0.42);
        this.fx.spawnBeam(rect.width * 0.5, rect.height * 0.42, outcome.result === "VALUE" ? "#e879f9" : "#fbbf24", outcome.tier || 5);
        if (outcome.result === "VALUE") {
          this.fx.spawnFloatText(rect.width * 0.5, rect.height * 0.36, "VAAL BLESSED x2.5!", "#f0abfc", { scale: 1.45 });
        }
        window.clearTimeout(this._blessedTimer);
        this._blessedTimer = window.setTimeout(() => {
          if (!this.destroyed) {
            this.blessedSlotIdx = null;
            this.render();
          }
        }, 850);
      }
      this.render();
    }, 580);
  }

  _crackEgg(uid) {
    const cur = this._eggTaps.get(uid) || 0;
    const next = cur + 1;
    this._eggTaps.set(uid, next);
    audio.playTapChest(next, next >= 3);
    if (next >= 3) {
      audio.playLootBeam(5);
      const rect = this.root.getBoundingClientRect();
      this.fx.spawnBeam(rect.width * 0.5, rect.height * 0.4, "#2dd4bf", 5);
      this.fx.spawnRing(rect.width * 0.5, rect.height * 0.4, 90, "#2dd4bf");
    }
    this.render();
  }

  _bindEvents() {
    const e = this.engine;

    this.root.querySelector("#tfa-copy-seed")?.addEventListener("click", async () => {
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
    this.root.querySelector("#tfa-new-seed")?.addEventListener("click", () => {
      this.onNewSeed?.(String(Math.floor(10000 + Math.random() * 900000)));
    });
    this.root.querySelector("#tfa-btn-mute")?.addEventListener("click", () => {
      audio.toggle();
      this.render();
    });
    this.root.querySelector("#tfa-btn-deck")?.addEventListener("click", () => {
      this.showDeckModal = !this.showDeckModal;
      this.render();
    });
    this.root.querySelectorAll("[data-open-deck]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.showDeckModal = true;
        this.render();
      });
    });
    this.root.querySelector("#tfa-close-deck")?.addEventListener("click", () => {
      this.showDeckModal = false;
      this.render();
    });
    this.root.querySelector("#tfa-btn-lab-modal")?.addEventListener("click", () => {
      this.showDeckModal = false;
      this.showLabModal = !this.showLabModal;
      this.render();
    });
    this.root.querySelector("#tfa-close-lab")?.addEventListener("click", () => {
      this.showLabModal = false;
      this.render();
    });
    this.root.querySelectorAll("[data-modal-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.labModalTab = btn.dataset.modalTab;
        this.render();
      });
    });

    this.root.querySelectorAll("[data-socket-hover]").forEach((orb) => {
      orb.addEventListener("mouseenter", () => {
        this._setHover(orb.dataset.socketHover);
      });
      orb.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (e.isResolving) return;
        this.showDeckModal = false;
        this.labModalTab = "LAB";
        this.showLabModal = true;
        this.render();
      });
    });

    this.root.querySelector("#tfa-end-turn")?.addEventListener("click", () => {
      audio.init();
      e.endTurn();
    });
    this.root.querySelector("#tfa-quick-snare-bar")?.addEventListener("click", () => {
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
    this.root.querySelector("#tfa-flash-burst")?.addEventListener("click", () => {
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
        const list = getMonsterTraitList(m).map(({ trait }) => `${trait.name} [${trait.triggerLabel}]`).join(" + ");
        this._setHover(`${m.name}: ${list}`);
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
            this.root.querySelectorAll(".tfa-party-slot:not(.dead)").forEach((slot) => slot.classList.add("drop-ready"));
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
        btn.style.transform = `perspective(520px) rotateX(${(-ny * 7).toFixed(2)}deg) rotateY(${(nx * 9).toFixed(2)}deg) translateY(-6px) scale(1.03)`;
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "";
        this.root.querySelectorAll(".tfa-party-slot.drop-ready").forEach((slot) => slot.classList.remove("drop-ready"));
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
          tile.classList.toggle("chain-linked", linked.has(`${tile.dataset.tileCol},${tile.dataset.tileRow}`));
        });
        const previewSvg = this.root.querySelector("#tfa-preview-svg");
        const arenaWrap = this.root.querySelector(".tfa-arena-wrap");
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
            paths.push(
              `<path class="tfa-preview-arc" d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${((sx + dx) * 0.5).toFixed(1)} ${(Math.min(sy, dy) - 22).toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)}" fill="none" stroke="${arcColor}" stroke-width="2.5" stroke-opacity="0.88" stroke-linecap="round" />` +
              `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5" fill="${arcColor}" fill-opacity="0.85" />`
            );
          });
          previewSvg.innerHTML = paths.join("");
        }
      });
    });
    this.root.querySelector("#tfa-arena-grid")?.addEventListener("mouseleave", () => {
      this.root.querySelectorAll("[data-tile-col].chain-linked").forEach((t) => t.classList.remove("chain-linked"));
      const previewSvg = this.root.querySelector("#tfa-preview-svg");
      if (previewSvg) previewSvg.innerHTML = "";
    });

    // Intermission & Lab bindings
    this.root.querySelector("#tfa-vic-next")?.addEventListener("click", () => e.advanceFromVictory(false));
    this.root.querySelector("#tfa-vic-hub")?.addEventListener("click", () => e.advanceFromVictory(true));
    this.root.querySelector("#tfa-deploy-next")?.addEventListener("click", () => e.deployNextBattleFromIntermission());
    this.root.querySelector("#tfa-restart-run")?.addEventListener("click", () => this.onNewSeed?.(e.seedStr));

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
    this.root.querySelector("#tfa-collect-all")?.addEventListener("click", () => {
      audio.init();
      e.collectAllAltarDrops();
    });
    this.root.querySelectorAll("[data-forge-slot]").forEach((el) => {
      el.addEventListener("click", () => {
        audio.init();
        e.selectForgeSlot(Number(el.dataset.forgeSlot));
      });
    });
    this.root.querySelector("#tfa-btn-vaal")?.addEventListener("click", () => {
      audio.init();
      this._triggerVaalRitual();
    });
    this.root.querySelector("#tfa-btn-salvage")?.addEventListener("click", () => {
      audio.init();
      e.salvageSelectedForgeGem();
    });
    this.root.querySelectorAll("[data-infuse-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.infuseSelectedGemToDeck(btn.dataset.infuseCard);
      });
    });
    this.root.querySelectorAll("[data-crack-egg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        this._crackEgg(btn.dataset.crackEgg);
      });
    });
    this.root.querySelector("#tfa-crack-all-eggs")?.addEventListener("click", () => {
      audio.init();
      for (const m of e.lastHatched) this._eggTaps.set(m.uid, 3);
      audio.playTapChest(3, true);
      audio.playLootBeam(5);
      this.render();
    });

    // Trait Gem Sockets & Genetics Lab
    this.root.querySelectorAll("[data-select-tgem]").forEach((btn) => {
      btn.addEventListener("click", () => {
        e.selectedTraitGemUid = btn.dataset.selectTgem;
        this.render();
      });
    });
    this.root.querySelector("#tfa-craft-macro")?.addEventListener("click", () => {
      audio.init();
      e.craftRandomMacroGem();
    });
    this.root.querySelector("#tfa-corrupt-tgem")?.addEventListener("click", () => {
      audio.init();
      const targetGem = e.traitStash.find((g) => g.uid === e.selectedTraitGemUid) || e.traitStash[0];
      if (targetGem) e.corruptTraitGem(targetGem.uid);
    });
    this.root.querySelectorAll("[data-socket-mon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        const targetGem = e.traitStash.find((g) => g.uid === e.selectedTraitGemUid) || e.traitStash[0];
        if (targetGem) e.socketTraitGem(btn.dataset.socketMon, targetGem.uid);
      });
    });
    this.root.querySelectorAll("[data-unsocket-mon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.unsocketTraitGem(btn.dataset.unsocketMon, btn.dataset.unsocketGem);
      });
    });
    this.root.querySelectorAll("[data-assign-mon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.swapPartySlot(Number(btn.dataset.assignSlot), btn.dataset.assignMon);
      });
    });
    this.root.querySelectorAll("[data-archive-mon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.archiveToSanctuary(btn.dataset.archiveMon);
      });
    });
    this.root.querySelector("#tfa-fuse-a")?.addEventListener("change", (ev) => {
      this.fusionA = ev.target.value;
    });
    this.root.querySelector("#tfa-fuse-b")?.addEventListener("change", (ev) => {
      this.fusionB = ev.target.value;
    });
    this.root.querySelector("#tfa-btn-fuse")?.addEventListener("click", () => {
      audio.init();
      const pMon = e.roster.find((m) => m.uid === this.fusionA) || e.roster[0];
      const dMon = e.roster.find((m) => m.uid === this.fusionB) || e.roster[1];
      if (!pMon || !dMon) return;
      const hybrid = e.fuseTwoMonsters(pMon.uid, dMon.uid);
      if (hybrid) {
        this.fusionA = hybrid.uid;
        this.fusionB = e.roster.find((m) => m.uid !== hybrid.uid)?.uid || "";
      }
    });

    // Atlas Idol Board
    this.root.querySelectorAll("[data-atlas-idol]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.toggleAtlasIdol(btn.dataset.atlasIdol);
      });
    });

    // Shop
    this.root.querySelector("#tfa-shop-reroll")?.addEventListener("click", () => {
      audio.init();
      e.rerollShop();
    });
    this.root.querySelector("#tfa-shop-cache")?.addEventListener("click", () => {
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
    this.root.querySelectorAll("[data-pick-relic]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.pickShopRelic(Number(btn.dataset.pickRelic));
      });
    });

    // Packs & Sanctuary
    this.root.querySelector("#tfa-btn-pack")?.addEventListener("click", () => {
      audio.init();
      e.openMythicPack();
    });
    this.root.querySelectorAll("[data-import-sanc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.importFromSanctuary(btn.dataset.importSanc);
      });
    });
    this.root.querySelectorAll("[data-remove-sanc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.init();
        e.removeFromSanctuary(btn.dataset.removeSanc);
      });
    });
  }
}
