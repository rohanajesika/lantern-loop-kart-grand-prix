// Rival drivers: racing-line following, corner braking by nerve,
// gentle rubber-banding, item pickup/use and one-spin hit recovery.

import { SEG_LEN, MAX_SPEED, clamp } from "./config.js";
import { findSegment } from "./tracks.js";
import { rollItem, useItem } from "./items.js";
import { topSpeedFor } from "./physics.js";

export function updateRival(kart, track, dt, world) {
  const seg = findSegment(track, kart.progress);
  const ahead = findSegment(track, kart.progress + SEG_LEN * 9);
  kart.aiThink -= dt;

  // Pick a lane: inside of the coming curve, with personal wobble,
  // and swerve away from a Honey Slick sitting in the way.
  if (kart.aiThink <= 0) {
    kart.aiThink = 0.35 + world.rand() * 0.4;
    let target = clamp(-ahead.curve * 0.16, -0.62, 0.62);
    target += Math.sin(world.time * 0.35 + kart.wobble) * 0.18;
    for (const slick of world.slicks) {
      const gap = slick.progress - kart.progress;
      if (gap > 0 && gap < SEG_LEN * 7 && Math.abs(slick.offset - kart.offset) < 0.45) {
        target = slick.offset + (kart.offset < slick.offset ? -0.75 : 0.75);
      }
    }
    // Overtake: if a slower kart is right ahead, change lanes.
    for (const other of world.karts) {
      if (other === kart) continue;
      const gap = other.progress - kart.progress;
      if (gap > 0 && gap < SEG_LEN * 4 && Math.abs(other.offset - kart.offset) < 0.4) {
        target = clamp(other.offset + (kart.offset <= other.offset ? -0.72 : 0.72), -0.85, 0.85);
      }
    }
    kart.aiTargetOffset = clamp(target, -0.88, 0.88);
  }
  const steerRate = 1.15 + kart.racer.nerve * 0.5;
  kart.offset += clamp(kart.aiTargetOffset - kart.offset, -steerRate * dt, steerRate * dt);
  kart.steerVisual = clamp((kart.aiTargetOffset - kart.offset) * 2.2, -1, 1);
  kart.yawVisual = kart.steerVisual * 0.3 + clamp(-seg.curve * 0.05, -0.3, 0.3);

  // Pace: skill, corner speed from nerve, mild rubber-band toward the player
  // so the pack stays a race instead of a parade — capped both ways.
  const player = world.karts.find((k) => k.isPlayer);
  let pace = kart.racer.skill;
  if (player && !kart.finished) {
    const gap = player.progress - kart.progress;
    pace += clamp(gap / (SEG_LEN * 260), -0.028, 0.045);
  }
  const curveLoad = Math.max(Math.abs(seg.curve), Math.abs(ahead.curve) * 0.85);
  const cornerCap = MAX_SPEED * (1 - clamp(curveLoad - 1.6, 0, 3.4) * (0.085 - kart.racer.nerve * 0.028));
  let target = Math.min(topSpeedFor(kart) * pace, cornerCap);
  if (kart.spinTime > 0) {
    target = MAX_SPEED * 0.12;
    kart.spinAngle += dt * Math.PI * 2.1;
  }
  const accel = kart.speed < target ? MAX_SPEED / 5.2 : -MAX_SPEED / 1.6;
  kart.speed = clamp(kart.speed + accel * dt, 0, topSpeedFor(kart) * 1.05);
  kart.progress += kart.speed * dt;

  kart.boostTime = Math.max(0, kart.boostTime - dt);
  if (kart.boostTime === 0) kart.boostPower = 1;
  kart.magnetTime = Math.max(0, kart.magnetTime - dt);
  kart.spinTime = Math.max(0, kart.spinTime - dt);
  kart.immuneTime = Math.max(0, kart.immuneTime - dt);

  // Item boxes: rivals grab them too, then use them with intent.
  if (!kart.item && kart.roulette <= 0) {
    for (const box of seg.itemBoxes) {
      if (world.time < box.takenUntil) continue;
      if (Math.abs(kart.offset - box.offset) < 0.34 && world.rand() < 0.5) {
        box.takenUntil = world.time + 7;
        kart.roulette = 0.8;
        break;
      }
    }
  }
  if (kart.roulette > 0) {
    kart.roulette -= dt;
    if (kart.roulette <= 0 && !kart.item) {
      kart.item = rollItem(kart.rank, world.karts.length, world.rand);
      if (kart.item === "triple") kart.itemCharges = 3;
      kart.aiItemTimer = 1.6 + world.rand() * 3.6;
    }
  }
  if (kart.item && kart.spinTime <= 0) {
    kart.aiItemTimer -= dt;
    let wantUse = kart.aiItemTimer <= 0;
    if (kart.item === "soap") {
      // Only fire with a target actually in range ahead.
      wantUse = world.karts.some((k) => k !== kart && k.progress - kart.progress > SEG_LEN * 2
        && k.progress - kart.progress < SEG_LEN * 13 && Math.abs(k.offset - kart.offset) < 0.6);
    }
    if (kart.item === "bubble") wantUse = true;
    if (kart.item === "magnet") wantUse = kart.rank >= 5;
    if (wantUse) useItem(kart, world);
  }

  // Berries on their line give rivals the same small pace bonus.
  for (const berry of seg.berries) {
    if (!berry.taken && Math.abs(kart.offset - berry.offset) < 0.3 && world.rand() < 0.5) {
      berry.taken = true;
      kart.berries = Math.min(10, kart.berries + 1);
    }
  }
}
