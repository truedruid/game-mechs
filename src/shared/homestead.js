// src/homestead.js — Headless BFS, HomesteadSystem, HomesteadRaidDirector, ExpeditionManager

import {
  EVENTS,
  TILE,
  TRAITS,
  WILD_POOL,
  createCreature,
  createEgg,
  createRng,
  generateGearItem,
  getCreatureAllTraits
} from "./data.js";

export function findNextStepBFS(fromPos, targetPos, blockedSet) {
  const W = 15;
  const H = 10;
  const sx = Math.min(W - 1, Math.max(0, Math.round(fromPos.x)));
  const sy = Math.min(H - 1, Math.max(0, Math.round(fromPos.y)));
  const tx = Math.min(W - 1, Math.max(0, Math.round(targetPos.x)));
  const ty = Math.min(H - 1, Math.max(0, Math.round(targetPos.y)));
  if (sx === tx && sy === ty) return targetPos;

  const dist = Array.from({ length: H }, () => Array(W).fill(999));
  const q = [[tx, ty]];
  dist[ty][tx] = 0;

  while (q.length) {
    const [cx, cy] = q.shift();
    const nd = dist[cy][cx] + 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && nx < W && ny >= 0 && ny < H && !blockedSet.has(`${nx},${ny}`) && dist[ny][nx] > nd) {
        dist[ny][nx] = nd;
        q.push([nx, ny]);
      }
    }
  }

  if (dist[sy][sx] >= 999) return targetPos;

  let bestX = sx;
  let bestY = sy;
  let bestD = dist[sy][sx];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = sx + dx;
    const ny = sy + dy;
    if (nx >= 0 && nx < W && ny >= 0 && ny < H && dist[ny][nx] < bestD) {
      bestD = dist[ny][nx];
      bestX = nx;
      bestY = ny;
    }
  }
  return { x: bestX, y: bestY };
}

export class HomesteadSystem {
  constructor(bus, hooks = {}) {
    this.bus = bus;
    this.hooks = hooks;
    this.rng = hooks.rng || Math.random;
    this.plots = [];
    for (let y = 2; y <= 4; y++) {
      for (let x = 2; x <= 5; x++) {
        this.plots.push({
          x,
          y,
          cropType: (x + y) % 2 === 0 ? "ember_berry" : "verdant_herb",
          state: "GROWING",
          water: 45,
          growth: this.rng() * 55
        });
      }
    }
    this.structures = [
      { x: 8, y: 2, type: "INCUBATOR" },
      { x: 9, y: 2, type: "BRAZIER" },
      { x: 7, y: 5, type: "ICE_CHEST" },
      { x: 8, y: 5, type: "REFINERY" },
      { x: 11, y: 2, type: "GUARD_POST" },
      { x: 12, y: 3, type: "WALL", hp: 80, maxHp: 80 },
      { x: 12, y: 4, type: "GATE", hp: 80, maxHp: 80 }
    ];
    this.stockpilePos = { x: 11, y: 4 };
    this.storage = { ember_berry: 3, verdant_herb: 3, monster_compost: 4, essence: 2, echo_catalyst: 0 };
    this.jobs = [];
    this.droppedItems = [];
    this.eggs = [];
    this.eggBag = [createEgg(WILD_POOL[3], null, false, this.rng)];
    this.spellBag = ["ARC_VOLLEY"];
  }

  bindEvents() {
    this.bus.on("RIPEN_NEARBY_CROPS", (p) => {
      let n = 0;
      for (const plot of this.plots) {
        if (plot.state === "GROWING" && Math.hypot(plot.x - p.origin.x, plot.y - p.origin.y) <= p.radius) {
          plot.growth = Math.min(100, plot.growth + 45);
          if (plot.growth >= 100) {
            plot.state = "RIPE";
            n++;
          }
        }
      }
      if (n > 0) this.bus.log("log-job", `[FARM] Photosynthetic Pulse ripened ${n} crop(s)!`);
    });

    this.bus.on("COOL_NEARBY_DROPS", (p) => {
      for (const d of this.droppedItems) {
        if (Math.hypot(d.pos.x - p.origin.x, d.pos.y - p.origin.y) <= p.radius) {
          d.freshness = Math.min(100, (d.freshness ?? 100) + p.amount);
        }
      }
    });

    this.bus.on("BUFF_TEMP", p => p.target.tempBuffs.push({ stat: p.stat, mult: p.mult, timer: p.duration }));
    this.bus.on("HEAL_UNIT", p => {
      if (p.target?.stats) p.target.stats.hp = Math.min(p.target.stats.maxHp, p.target.stats.hp + p.amount);
    });
  }

  postJob(job) {
    if (job.type !== "CRAFTING" && this.jobs.some(j => j.type === job.type && j.pos.x === job.pos.x && j.pos.y === job.pos.y)) return;
    this.jobs.push({ reservedBy: null, progress: 0, priority: 1, ...job });
  }

  pickBestJob(pet) {
    const avail = this.jobs.filter(j => !j.reservedBy && (pet.workPriorities[j.type] ?? 2) > 0 && (pet.workSkills[j.type] ?? 0) > 0);
    if (!avail.length) return null;
    avail.sort((a, b) =>
      ((5 - pet.workPriorities[b.type]) * 100 + b.priority * 10 + pet.workSkills[b.type]) -
      ((5 - pet.workPriorities[a.type]) * 100 + a.priority * 10 + pet.workSkills[a.type])
    );
    return avail[0];
  }

  tick(creatures, dt, isNight = false) {
    let changed = false;
    const growthMult = isNight ? 0.85 : 1.35;
    const craftPhaseMult = isNight ? 1.35 : 1.0;
    const petBlocked = new Set(this.structures.filter(s => s.type === "WALL").map(s => `${s.x},${s.y}`));

    for (const s of this.structures) {
      if (s.type === "INCUBATOR" && this.eggBag.length > 0 && !this.eggs.some(e => e.pos.x === s.x && e.pos.y === s.y)) {
        const egg = this.eggBag.shift();
        egg.pos = { x: s.x, y: s.y };
        this.eggs.push(egg);
      }
      if (s.type === "WELL") {
        for (const plot of this.plots) {
          if (Math.hypot(plot.x - s.x, plot.y - s.y) <= 2.7) {
            plot.water = Math.min(100, plot.water + 4.5 * dt);
          }
        }
      }
    }

    for (let i = this.eggs.length - 1; i >= 0; i--) {
      const egg = this.eggs[i];
      let rate = 3.8;
      for (const s of this.structures) {
        if (Math.hypot(s.x - egg.pos.x, s.y - egg.pos.y) <= 2.5) {
          if (s.type === "BRAZIER" && egg.idealTemp === "WARM") rate *= 1.8;
          if (s.type === "ICE_CHEST" && egg.idealTemp === "COOL") rate *= 1.8;
        }
      }
      for (const pet of creatures) {
        if (pet.deployment === "HOMESTEAD" && Math.hypot(pet.pos.x - egg.pos.x, pet.pos.y - egg.pos.y) <= 2.0) {
          if (egg.idealTemp === "WARM" && getCreatureAllTraits(pet).some(t => TRAITS[t]?.tags.includes("FIRE"))) rate *= 1.5;
          if (egg.idealTemp === "COOL" && getCreatureAllTraits(pet).some(t => TRAITS[t]?.tags.includes("NATURE") || TRAITS[t]?.tags.includes("ICE"))) rate *= 1.5;
        }
      }
      egg.progress += rate * dt;
      if (egg.progress >= 100) {
        this.eggs.splice(i, 1);
        const baby = createCreature({
          id: `c_${Date.now()}_${Math.floor(this.rng() * 1e6).toString(36)}`,
          name: egg.name,
          species: egg.species,
          color: egg.color,
          stats: { atk: 10 + Math.floor(this.rng() * 4), spd: 8 + Math.floor(this.rng() * 4) },
          workSkills: egg.workSkills,
          innateTraitId: egg.innateTraitId,
          fusedTraitId: egg.fusedTraitId
        });
        baby.pos = { ...egg.pos };
        creatures.push(baby);
        this.hooks.onSpeciesDiscovered?.(baby.species);
        this.hooks.onFloatText?.(baby.pos.x * TILE + 24, baby.pos.y * TILE, "🐣 HATCH!", "#ffd33d");
        this.bus.log("log-cook", `[HATCH] ${baby.name} hatched!`);
        changed = true;
      }
    }

    for (const plot of this.plots) {
      if (plot.state === "GROWING") {
        if (plot.water > 0) {
          plot.growth += 8 * growthMult * dt;
          plot.water = Math.max(0, plot.water - 2.1 * dt);
        }
        if (plot.water < 25) this.postJob({ type: "WATERING", pos: { x: plot.x, y: plot.y }, plot, priority: 2 });
        if (plot.growth >= 100) plot.state = "RIPE";
      }
      if (plot.state === "RIPE") this.postJob({ type: "HARVEST", pos: { x: plot.x, y: plot.y }, plot, priority: 3 });
    }

    for (const drop of this.droppedItems) {
      if (!drop.queued) {
        drop.queued = true;
        this.postJob({ type: "HAULING", pos: { ...drop.pos }, drop, priority: 2 });
      }
      if (drop.cropType === "monster_compost") continue;
      drop.freshness = drop.freshness ?? 100;
      let spoil = 2.5 * (isNight ? 0.75 : 1.0);
      for (const s of this.structures) {
        if (s.type === "ICE_CHEST" && Math.hypot(s.x - drop.pos.x, s.y - drop.pos.y) <= 2.5) spoil *= 0.15;
      }
      for (const pet of creatures) {
        if (pet.deployment === "HOMESTEAD" && Math.hypot(pet.pos.x - drop.pos.x, pet.pos.y - drop.pos.y) <= 2.0) {
          if (getCreatureAllTraits(pet).some(t => TRAITS[t]?.tags.includes("FIRE"))) spoil *= 1.8;
          if (getCreatureAllTraits(pet).some(t => TRAITS[t]?.tags.includes("NATURE") || TRAITS[t]?.tags.includes("ICE"))) spoil *= 0.45;
        }
      }
      drop.freshness -= spoil * dt;
      if (drop.freshness <= 0) {
        drop.cropType = "monster_compost";
        drop.freshness = 100;
        this.bus.log("log-job", "[ECOLOGY] Spoiled crop → monster_compost");
      }
    }

    for (const pet of creatures) {
      if (pet.treatTimer > 0) pet.treatTimer = Math.max(0, pet.treatTimer - dt);
      if (pet.deployment !== "HOMESTEAD") continue;
      pet.tempBuffs = pet.tempBuffs.filter(b => (b.timer -= dt) > 0);
      const treatMult = pet.treatTimer > 0 ? 1.4 : 1.0;
      const spdMult = pet.tempBuffs.reduce((m, b) => (b.stat === "spd" ? m * b.mult : m), 1) * treatMult;

      if (pet.needs.stamina <= 10) {
        pet.resting = true;
        if (pet.currentJob) {
          pet.currentJob.reservedBy = null;
          pet.currentJob = null;
        }
      }
      if (pet.resting) {
        pet.needs.stamina = Math.min(100, pet.needs.stamina + 24 * dt);
        if (pet.needs.stamina >= 85) pet.resting = false;
        continue;
      }
      if (pet.fightingRaid) continue;

      if (!pet.currentJob) {
        const j = this.pickBestJob(pet);
        if (j) {
          j.reservedBy = pet.id;
          pet.currentJob = j;
        }
      }
      const job = pet.currentJob;
      if (!job) continue;

      const tPos = job.phase === "TO_STOCKPILE" ? this.stockpilePos : job.pos;
      const dist = Math.hypot(tPos.x - pet.pos.x, tPos.y - pet.pos.y);

      if (dist > 0.18) {
        const nav = dist > 1.1 ? findNextStepBFS(pet.pos, tPos, petBlocked) : tPos;
        const dx = nav.x - pet.pos.x;
        const dy = nav.y - pet.pos.y;
        const nd = Math.hypot(dx, dy) || 1;
        const step = (pet.stats.spd * 0.42 * spdMult) * dt;
        if (Math.abs(dx) > 0.02) pet.facing = dx >= 0 ? 1 : -1;
        pet.pos.x += (dx / nd) * step;
        pet.pos.y += (dy / nd) * step;
      } else if (job.type === "HAULING" && job.phase !== "TO_STOCKPILE") {
        job.phase = "TO_STOCKPILE";
        this.droppedItems = this.droppedItems.filter(d => d !== job.drop);
      } else {
        const heatBoost = (
          job.type === "CRAFTING" &&
          this.structures.some(s => s.type === "BRAZIER" && Math.hypot(s.x - job.pos.x, s.y - job.pos.y) <= 2.5)
        ) ? 2.0 : 1.0;

        job.progress += 46 * (pet.workSkills[job.type] || 1) * heatBoost * (job.type === "CRAFTING" ? craftPhaseMult : 1) * treatMult * dt;
        pet.needs.stamina -= 3.5 * dt;

        if (job.progress >= 100) {
          this.jobs = this.jobs.filter(j => j !== job);
          pet.currentJob = null;

          if (job.type === "WATERING") {
            job.plot.water = 100;
            this.hooks.onFloatText?.(job.pos.x * TILE + 24, job.pos.y * TILE, "💧", "#58a6ff");
          } else if (job.type === "HARVEST") {
            job.plot.state = "GROWING";
            job.plot.growth = 0;
            this.droppedItems.push({ cropType: job.plot.cropType, pos: { ...job.pos }, freshness: 100, queued: false });
            this.bus.emit(EVENTS.ON_HARVEST, { actor: pet, pos: job.pos });
          } else if (job.type === "HAULING") {
            this.storage[job.drop.cropType] = (this.storage[job.drop.cropType] || 0) + 1;
            this.hooks.onFloatText?.(this.stockpilePos.x * TILE + 24, this.stockpilePos.y * TILE, "+1", "#3fb950");
            this.bus.log("log-job", `[HAUL] ${pet.name} banked ${job.drop.cropType}`);
            this.bus.emit(EVENTS.ON_HAUL_COMPLETE, { actor: pet, pos: this.stockpilePos });
            changed = true;
          } else if (job.type === "CRAFTING") {
            job.order.onComplete(this, this.bus);
            this.hooks.onFloatText?.(job.pos.x * TILE + 24, job.pos.y * TILE, "⚒️ DONE", "#ffd33d");
            this.bus.emit(EVENTS.ON_CRAFT, { actor: pet, order: job.order });
            changed = true;
          }
        }
      }
    }

    return changed;
  }
}

export class HomesteadRaidDirector {
  constructor(bus, hooks = {}) {
    this.bus = bus;
    this.hooks = hooks;
    this.raiders = [];
    this.nextRaidIn = 60;
  }

  computeWealth(homestead, roster) {
    return (
      roster.length * 22 +
      homestead.plots.length * 10 +
      homestead.structures.length * 15 +
      Object.values(homestead.storage).reduce((s, n) => s + (n || 0), 0) * 2
    );
  }

  buildFlowField(homestead) {
    const W = 15;
    const H = 10;
    const dist = Array.from({ length: H }, () => Array(W).fill(999));
    const barriers = new Set(homestead.structures.filter(s => s.type === "WALL" || s.type === "GATE").map(s => `${s.x},${s.y}`));
    const q = [[homestead.stockpilePos.x, homestead.stockpilePos.y]];
    dist[homestead.stockpilePos.y][homestead.stockpilePos.x] = 0;

    while (q.length) {
      const [cx, cy] = q.shift();
      const nd = dist[cy][cx] + 1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && nx < W && ny >= 0 && ny < H && !barriers.has(`${nx},${ny}`) && dist[ny][nx] > nd) {
          dist[ny][nx] = nd;
          q.push([nx, ny]);
        }
      }
    }
    return dist;
  }

  tick(dt, homestead, roster, isNight = false) {
    const wealth = this.computeWealth(homestead, roster);
    if (this.raiders.length === 0) {
      for (const c of roster) c.fightingRaid = false;
      this.nextRaidIn -= dt;
      if (this.nextRaidIn <= 0) {
        const count = Math.min(4, 1 + Math.floor(wealth / 150));
        const hp = 28 + Math.floor(wealth * 0.1);
        for (let i = 0; i < count; i++) {
          this.raiders.push({ pos: { x: 14.3, y: 2 + i * 1.4 }, hp, maxHp: hp, speed: isNight ? 1.18 : 1.0, flashTimer: 0, bashCd: 0 });
        }
        this.bus.log("log-cap", `[RAID] ${count} Raider(s) marching on Stockpile! (Wealth ${wealth})`);
        this.nextRaidIn = Math.max(40, 80 - Math.floor(wealth / 28));
      }
      return false;
    }

    let changed = false;
    const flow = this.buildFlowField(homestead);
    const petBlocked = new Set(homestead.structures.filter(s => s.type === "WALL").map(s => `${s.x},${s.y}`));

    for (let i = this.raiders.length - 1; i >= 0; i--) {
      const r = this.raiders[i];
      if (r.flashTimer > 0) r.flashTimer -= dt;
      if (r.bashCd > 0) r.bashCd -= dt;

      if (r.hp <= 0) {
        this.raiders.splice(i, 1);
        homestead.droppedItems.push({
          cropType: "monster_compost",
          pos: { x: Math.min(13, Math.max(1, Math.round(r.pos.x))), y: Math.min(8, Math.max(1, Math.round(r.pos.y))) },
          freshness: 100,
          queued: false
        });
        changed = true;
        continue;
      }

      const gx = Math.min(14, Math.max(0, Math.floor(r.pos.x + 0.5)));
      const gy = Math.min(9, Math.max(0, Math.floor(r.pos.y + 0.5)));
      const barrier = homestead.structures.find(s => (s.type === "WALL" || s.type === "GATE") && Math.hypot(s.x - r.pos.x, s.y - r.pos.y) < 0.85);

      if (flow[gy]?.[gx] >= 999 && barrier) {
        if (r.bashCd <= 0) {
          r.bashCd = 0.8;
          barrier.hp = (barrier.hp || 80) - 16;
          this.hooks.onFloatText?.(barrier.x * TILE + 24, barrier.y * TILE, "💥", "#f85149");
          if (barrier.hp <= 0) {
            homestead.structures = homestead.structures.filter(s => s !== barrier);
            this.bus.log("log-cap", `[RAID] Raiders breached a ${barrier.type}!`);
            changed = true;
          }
        }
        continue;
      }

      let tx = homestead.stockpilePos.x;
      let ty = homestead.stockpilePos.y;
      if (flow[gy]?.[gx] < 999 && flow[gy][gx] > 0) {
        let bestD = flow[gy][gx];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx >= 0 && nx < 15 && ny >= 0 && ny < 10 && flow[ny][nx] < bestD) {
            bestD = flow[ny][nx];
            tx = nx;
            ty = ny;
          }
        }
      }

      const dx = tx - r.pos.x;
      const dy = ty - r.pos.y;
      const d = Math.hypot(dx, dy) || 1;
      if (Math.hypot(homestead.stockpilePos.x - r.pos.x, homestead.stockpilePos.y - r.pos.y) > 0.38) {
        r.pos.x += (dx / d) * r.speed * dt;
        r.pos.y += (dy / d) * r.speed * dt;
      } else {
        for (const k of ["ember_berry", "verdant_herb", "essence"]) {
          if ((homestead.storage[k] || 0) > 0) {
            homestead.storage[k]--;
            this.bus.log("log-cap", `[RAID] Raider stole 1 ${k}!`);
            break;
          }
        }
        this.raiders.splice(i, 1);
        changed = true;
      }
    }

    for (const pet of roster) {
      if (pet.deployment !== "HOMESTEAD" || pet.resting || this.raiders.length === 0) {
        pet.fightingRaid = false;
        continue;
      }
      pet.fightingRaid = true;
      if (pet.currentJob) {
        pet.currentJob.reservedBy = null;
        pet.currentJob = null;
      }

      let best = null;
      let bd = 999;
      for (const r of this.raiders) {
        const d = Math.hypot(r.pos.x - pet.pos.x, r.pos.y - pet.pos.y);
        if (d < bd) {
          bd = d;
          best = r;
        }
      }
      if (!best) continue;
      pet.facing = best.pos.x >= pet.pos.x ? 1 : -1;

      if (bd > 0.85) {
        const nav = bd > 1.2 ? findNextStepBFS(pet.pos, best.pos, petBlocked) : best.pos;
        const dx = nav.x - pet.pos.x;
        const dy = nav.y - pet.pos.y;
        const nd = Math.hypot(dx, dy) || 1;
        const step = pet.stats.spd * 0.45 * (pet.treatTimer > 0 ? 1.4 : 1) * dt;
        pet.pos.x += (dx / nd) * step;
        pet.pos.y += (dy / nd) * step;
      } else {
        pet.raidCd = (pet.raidCd || 0) - dt;
        if (pet.raidCd <= 0) {
          const boost = homestead.structures.some(s => s.type === "GUARD_POST" && Math.hypot(s.x - pet.pos.x, s.y - pet.pos.y) <= 2.8) ? 1.5 : 1.0;
          best.hp -= Math.round((pet.stats.atk + (pet.treatTimer > 0 ? 2 : 0)) * boost);
          best.flashTimer = 0.08;
          pet.raidCd = 0.65;
          this.bus.emit(EVENTS.ON_HIT, { actor: pet, target: best });
          if (best.hp <= 0) this.bus.emit(EVENTS.ON_KILL, { actor: pet, target: best });
        }
      }
    }

    return changed;
  }
}

export class ExpeditionManager {
  constructor(bus) {
    this.bus = bus;
    this.active = [];
  }

  dispatch(creature, node) {
    if (!creature || creature.deployment !== "HOMESTEAD") return false;
    creature.deployment = "EXPEDITION";
    creature.currentJob = null;
    this.active.push({ creature, node, remaining: node.durationSec, total: node.durationSec });
    this.bus.log("log-job", `[EXPED] ${creature.name} → ${node.name} (${node.durationSec}s)`);
    return true;
  }

  tick(dt, storage, gearInventory, eggBag) {
    let changed = false;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const exp = this.active[i];
      exp.remaining -= dt;
      if (exp.remaining <= 0) {
        this.active.splice(i, 1);
        const { creature, node } = exp;
        creature.deployment = "HOMESTEAD";
        creature.needs.stamina = Math.max(15, creature.needs.stamina - 30);

        const power = creature.stats.atk + creature.stats.spd + getCreatureAllTraits(creature).length * 6;
        const rng = createRng(`${node.seed}_${Date.now()}`);
        if (rng() < Math.min(0.95, Math.max(0.35, power / node.powerReq))) {
          const qty = 2 + Math.floor(rng() * 3);
          storage[node.biasDrop] = (storage[node.biasDrop] || 0) + qty;
          storage.essence = (storage.essence || 0) + node.tier;
          let msg = `+${qty} ${node.biasDrop}, +${node.tier}✨`;
          if (rng() < 0.35 + node.tier * 0.12) {
            const relic = generateGearItem("RELIC", node.tier >= 2);
            gearInventory.push(relic);
            msg += `, ${relic.rarity} Relic`;
          }
          if (rng() < 0.32) {
            eggBag.push(createEgg(WILD_POOL[Math.floor(rng() * WILD_POOL.length)]));
            msg += `, 1 Egg`;
          }
          this.bus.log("log-cook", `[EXPED WIN] ${creature.name}: ${msg}`);
        } else {
          storage.monster_compost = (storage.monster_compost || 0) + 1;
          this.bus.log("log-cap", `[EXPED FAIL] ${creature.name} retreated (+1 compost)`);
        }
        changed = true;
      }
    }
    return changed;
  }
}