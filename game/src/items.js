// Item roulette, projectiles, slicks and hit resolution.
// A hit spins a kart exactly once, then grants brief immunity —
// no chain-stun, ever. A Bubble Dome eats one hit instead.

import { ITEMS, SEG_LEN, clamp } from "./config.js";

// Position-weighted draw: 1st place mostly draws defence,
// last place draws the Moon Magnet comeback.
export function rollItem(position, count, rand) {
  const backness = count <= 1 ? 0 : (position - 1) / (count - 1); // 0 front, 1 back
  let total = 0;
  const table = [];
  for (const item of Object.values(ITEMS)) {
    const w = item.frontWeight + (item.backWeight - item.frontWeight) * backness;
    if (w > 0) { table.push([item.id, w]); total += w; }
  }
  let pick = rand() * total;
  for (const [id, w] of table) {
    pick -= w;
    if (pick <= 0) return id;
  }
  return "pepper";
}

export function applyBoost(kart, seconds, power = 1.32) {
  kart.boostTime = Math.max(kart.boostTime, seconds);
  kart.boostPower = Math.max(kart.boostPower || 1, power);
}

// Returns "spun" | "blocked" | "immune". Exactly one spin per hit.
export function hitKart(kart, cause, events) {
  if (kart.spinTime > 0 || kart.immuneTime > 0) return "immune";
  if (kart.shield) {
    kart.shield = false;
    kart.immuneTime = 1.6;
    events.push({ type: "shieldPop", kart, cause });
    return "blocked";
  }
  kart.spinTime = 1.15;
  kart.spinAngle = 0;
  kart.immuneTime = 2.6;
  kart.boostTime = 0;
  if (kart.isPlayer) kart.berries = Math.max(0, kart.berries - 3);
  events.push({ type: "spin", kart, cause });
  return "spun";
}

// Use the held item. `world` carries projectiles/slicks arrays and events.
export function useItem(kart, world) {
  if (!kart.item || kart.spinTime > 0) return false;
  const id = kart.item;
  if (id === "pepper") {
    applyBoost(kart, 1.7, 1.34);
    kart.item = null;
  } else if (id === "triple") {
    applyBoost(kart, 1.5, 1.34);
    kart.itemCharges = (kart.itemCharges || 3) - 1;
    if (kart.itemCharges <= 0) { kart.item = null; kart.itemCharges = 0; }
  } else if (id === "bubble") {
    kart.shield = true;
    kart.item = null;
  } else if (id === "soap") {
    world.projectiles.push({
      owner: kart, progress: kart.progress + SEG_LEN * 1.6,
      offset: kart.offset, speed: kart.speed + SEG_LEN * 26, life: 4.5,
    });
    kart.item = null;
  } else if (id === "honey") {
    world.slicks.push({
      owner: kart, progress: kart.progress - SEG_LEN * 1.4,
      offset: kart.offset, life: 26, grace: 1.2,
    });
    kart.item = null;
  } else if (id === "magnet") {
    kart.magnetTime = 4.2;
    applyBoost(kart, 4.2, 1.42);
    kart.item = null;
  }
  world.events.push({ type: "useItem", kart, item: id });
  return true;
}

// Advance Soap Stars and Honey Slicks; resolve hits against every kart.
export function updateProjectiles(world, karts, dt) {
  for (const p of world.projectiles) {
    p.progress += p.speed * dt;
    p.life -= dt;
    // Home gently toward the nearest kart ahead in a similar lane.
    let best = null, bestGap = SEG_LEN * 14;
    for (const k of karts) {
      if (k === p.owner || k.finished) continue;
      const gap = k.progress - p.progress;
      if (gap > 0 && gap < bestGap && Math.abs(k.offset - p.offset) < 0.85) {
        best = k; bestGap = gap;
      }
    }
    if (best) p.offset += clamp(best.offset - p.offset, -dt * 1.5, dt * 1.5);
    for (const k of karts) {
      if (k === p.owner || k.finished) continue;
      if (Math.abs(k.progress - p.progress) < SEG_LEN * 0.9 && Math.abs(k.offset - p.offset) < 0.34) {
        hitKart(k, "soap", world.events);
        p.life = 0;
        break;
      }
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0);

  for (const s of world.slicks) {
    s.life -= dt;
    s.grace -= dt;
    for (const k of karts) {
      if (k.finished) continue;
      if (k === s.owner && s.grace > 0) continue;
      if (Math.abs(k.progress - s.progress) < SEG_LEN * 0.8 && Math.abs(k.offset - s.offset) < 0.36) {
        if (hitKart(k, "honey", world.events) === "spun") s.life = 0;
      }
    }
  }
  world.slicks = world.slicks.filter((s) => s.life > 0);
}
