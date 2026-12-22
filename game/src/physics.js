// Player kart physics: acceleration, steering, drift mini-turbo,
// offroad drag, shortcut lane, pickups, bumps and lap bookkeeping.

import {
  SEG_LEN, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL, OFFROAD_LIMIT,
  CENTRIFUGAL, clamp,
} from "./config.js";
import { findSegment } from "./tracks.js";
import { rollItem, applyBoost, hitKart } from "./items.js";

export function makeKart(racer, slot, isPlayer) {
  return {
    racer, slot, isPlayer,
    progress: 0, offset: 0, speed: 0,
    steerVisual: 0, yawVisual: 0, bounce: 0,
    item: null, itemCharges: 0, roulette: 0,
    shield: false, boostTime: 0, boostPower: 1, magnetTime: 0,
    spinTime: 0, spinAngle: 0, immuneTime: 0,
    driftDir: 0, driftCharge: 0, driftTier: 0,
    berries: 0, lap: 1, finished: false, finishTime: null,
    bestLap: null, lapStart: 0, lastLapTime: null,
    aiTargetOffset: 0, aiThink: 0, aiItemTimer: 0, wobble: Math.random() * 9,
    rank: slot + 1,
  };
}

export function topSpeedFor(kart) {
  const berryBonus = 1 + Math.min(kart.berries, 10) * 0.004;
  const boost = kart.boostTime > 0 ? (kart.boostPower || 1.3) : 1;
  return MAX_SPEED * berryBonus * boost;
}

// input: {left,right,up,down,drift} booleans. Returns nothing; mutates kart.
export function updatePlayer(kart, track, input, dt, world) {
  const seg = findSegment(track, kart.progress);
  const speedPct = kart.speed / MAX_SPEED;
  const dx = dt * 1.38 * Math.min(1, speedPct + 0.25);
  const startProgress = kart.progress;

  // --- steering & drift -------------------------------------------------
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  kart.steerVisual += (steer - kart.steerVisual) * Math.min(1, dt * 10);
  const wantDrift = input.drift && steer !== 0 && kart.speed > MAX_SPEED * 0.52 && kart.spinTime <= 0;
  if (wantDrift && kart.driftDir === 0) {
    kart.driftDir = steer;
    kart.driftCharge = 0;
    world.events.push({ type: "driftStart", kart });
  }
  if (kart.driftDir !== 0) {
    if (!input.drift || kart.speed < MAX_SPEED * 0.34 || kart.spinTime > 0) {
      // Release: pay out the mini-turbo the charge earned.
      if (kart.driftTier >= 2) { applyBoost(kart, 1.25, 1.36); world.events.push({ type: "miniTurbo", kart, tier: 2 }); }
      else if (kart.driftTier >= 1) { applyBoost(kart, 0.75, 1.27); world.events.push({ type: "miniTurbo", kart, tier: 1 }); }
      kart.driftDir = 0; kart.driftCharge = 0; kart.driftTier = 0;
    } else {
      kart.driftCharge += dt * (steer === kart.driftDir ? 1.25 : 0.55);
      kart.driftTier = kart.driftCharge > 1.55 ? 2 : kart.driftCharge > 0.7 ? 1 : 0;
      kart.offset += kart.driftDir * dx * 0.58;
      if (steer !== 0 && steer !== kart.driftDir) kart.offset += steer * dx * 0.5;
    }
  } else if (steer !== 0 && kart.spinTime <= 0) {
    kart.offset += steer * dx;
  }
  kart.yawVisual += (((kart.driftDir * 0.55) + steer * 0.22) - kart.yawVisual) * Math.min(1, dt * 8);

  // Centrifugal push on curves — the racing line matters.
  kart.offset -= dx * speedPct * seg.curve * CENTRIFUGAL;

  // Moon Magnet pulls the kart back to the clean line.
  if (kart.magnetTime > 0) kart.offset += clamp(0 - kart.offset, -dt * 0.9, dt * 0.9);

  // --- longitudinal ------------------------------------------------------
  const onShortcut = seg.shortcut && kart.offset > 1.02 && kart.offset < 1.78;
  const offroad = Math.abs(kart.offset) > 1 && !onShortcut;
  if (kart.spinTime > 0) {
    kart.speed += BRAKE * 0.55 * dt;
    kart.spinAngle += dt * Math.PI * 2.1; // exactly one full spin over the stun
  } else if (input.up) {
    kart.speed += ACCEL * (kart.boostTime > 0 ? 1.9 : 1) * dt;
  } else if (input.down) {
    kart.speed += BRAKE * dt;
  } else {
    kart.speed += DECEL * dt;
  }
  if (offroad && kart.speed > OFFROAD_LIMIT) kart.speed += OFFROAD_DECEL * dt;
  kart.speed = clamp(kart.speed, 0, topSpeedFor(kart) * (kart.boostTime > 0 ? 1 : 1.02));
  if (!input.up && kart.boostTime <= 0) kart.speed = Math.min(kart.speed, MAX_SPEED * 1.02);
  kart.offset = clamp(kart.offset, -2.35, 2.35);
  kart.bounce = offroad && kart.speed > MAX_SPEED * 0.2 ? Math.sin(world.time * 42) * 2.2 : 0;

  kart.progress += kart.speed * dt;
  if (onShortcut && kart.speed > MAX_SPEED * 0.3) {
    // The glowing ramp lane is a genuine cut: extra progress while you
    // hold the narrow line, dust and risk included.
    kart.progress += kart.speed * dt * 0.62;
    if (!kart._shortcutAnnounced) {
      kart._shortcutAnnounced = true;
      world.events.push({ type: "shortcut", kart });
    }
  } else if (!seg.shortcut) {
    kart._shortcutAnnounced = false;
  }

  // --- timers ------------------------------------------------------------
  kart.boostTime = Math.max(0, kart.boostTime - dt);
  if (kart.boostTime === 0) kart.boostPower = 1;
  kart.magnetTime = Math.max(0, kart.magnetTime - dt);
  kart.spinTime = Math.max(0, kart.spinTime - dt);
  kart.immuneTime = Math.max(0, kart.immuneTime - dt);
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    if (kart.roulette <= 0 && !kart.item) {
      kart.item = rollItem(kart.rank, world.karts.length, world.rand);
      if (kart.item === "triple") kart.itemCharges = 3;
      world.events.push({ type: "itemReady", kart, item: kart.item });
    }
  }

  // --- pickups on the segments we crossed --------------------------------
  const fromSeg = Math.floor(startProgress / SEG_LEN);
  const toSeg = Math.floor(kart.progress / SEG_LEN);
  for (let s = fromSeg; s <= toSeg; s++) {
    const crossed = track.segments[((s % track.total) + track.total) % track.total];
    for (const box of crossed.itemBoxes) {
      if (world.time < box.takenUntil) continue;
      if (Math.abs(kart.offset - box.offset) < 0.34 && !kart.item && kart.roulette <= 0) {
        box.takenUntil = world.time + 7;
        kart.roulette = 0.85;
        world.events.push({ type: "itemBox", kart });
      }
    }
    for (const berry of crossed.berries) {
      if (berry.taken) continue;
      if (Math.abs(kart.offset - berry.offset) < 0.3) {
        berry.taken = true;
        kart.berries = Math.min(99, kart.berries + 1);
        world.events.push({ type: "berry", kart });
      }
    }
  }

  // --- bumps with rivals --------------------------------------------------
  for (const other of world.karts) {
    if (other === kart || other.finished) continue;
    const gap = other.progress - kart.progress;
    if (Math.abs(gap) < SEG_LEN * 0.85 && Math.abs(other.offset - kart.offset) < 0.34) {
      if (kart.boostTime > 0 && kart.speed > other.speed * 1.12 && gap > 0) {
        hitKart(other, "ram", world.events); // boost-ram spins them once
      } else if (gap > 0 && kart.speed > other.speed) {
        kart.speed = other.speed * 0.94;
        kart.offset += (kart.offset < other.offset ? -1 : 1) * dt * 1.4;
        world.events.push({ type: "bump", kart });
      }
    }
  }
}

// Lap / finish bookkeeping shared by player and AI.
export function updateLap(kart, track, raceTime, totalLaps, events) {
  const lapFloat = kart.progress / track.trackLength;
  const lap = Math.floor(lapFloat) + 1;
  if (lap > kart.lap && kart.progress > 0) {
    const lapTime = raceTime - kart.lapStart;
    kart.lastLapTime = lapTime;
    if (kart.bestLap == null || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStart = raceTime;
    kart.lap = lap;
    if (kart.isPlayer) events.push({ type: "lap", kart, lap });
    // Moonberries regrow each lap.
    if (kart.isPlayer) for (const seg of track.segments) for (const b of seg.berries) b.taken = false;
  }
  if (!kart.finished && kart.progress >= track.trackLength * totalLaps) {
    kart.finished = true;
    kart.finishTime = raceTime;
    events.push({ type: "finish", kart });
  }
}
