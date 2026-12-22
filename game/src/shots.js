// Deterministic screenshot poses (?shot=cover|grid|drift|finish).
// Each pose is a real game state rendered by the normal pipeline —
// the same code a player sees, frozen at a composed moment.

import { SEG_LEN, MAX_SPEED } from "./config.js";

export function applyShotPose(game, shot) {
  const track = game.track;
  const player = game.player;
  const rivals = game.karts.filter((k) => !k.isPlayer);
  game.state = "racing";
  game.raceTime = 41.382;
  player.lap = 2;
  player.lastLapTime = 21.214;
  player.berries = 7;

  if (shot === "grid") {
    // The full eight-kart grid under the gantry, countdown showing.
    game.state = "countdown";
    game.countdown = 2.4;
    game.raceTime = 0;
    player.lap = 1;
    player.lastLapTime = null;
    player.berries = 0;
    player.offset = 0.02; // centre the camera so both grid columns show
    return;
  }

  if (shot === "cover") {
    // Lap 2, charging at the FINISH gantry in a pack, Moon Magnet in hand,
    // item boxes ahead, boost flames lit — the whole game in one frame.
    const base = track.trackLength + (track.total - 52) * SEG_LEN;
    player.progress = base;
    player.offset = -0.45;
    player.speed = MAX_SPEED * 1.18;
    player.boostTime = 2.2; player.boostPower = 1.34;
    player.item = "magnet";
    player.magnetTime = 3;
    const ahead = [
      [15, 0.18], [11.5, -0.3], [8, 0.52], [5, 0.02],
    ];
    rivals.forEach((kart, i) => {
      if (i < ahead.length) {
        kart.progress = base + ahead[i][0] * SEG_LEN;
        kart.offset = ahead[i][1];
        kart.speed = MAX_SPEED * 0.97;
      } else {
        kart.progress = base - (i - 2) * SEG_LEN * 5;
        kart.offset = i % 2 ? 0.4 : -0.4;
        kart.speed = MAX_SPEED * 0.95;
      }
      kart.lap = 2;
    });
    rivals[1].shield = true;
    rivals[2].boostTime = 1.5;
    game.banner = { text: "LAP 2/3 — MOON MAGNET COMEBACK!", until: game.time + 2, startedAt: game.time - 1, colour: "#ffcf3f" };
    return;
  }

  if (shot === "drift") {
    // Final lap drift: orange sparks charged, Soap Star ready, rivals ahead.
    const base = track.trackLength * 2 + Math.floor(track.total * 0.3) * SEG_LEN;
    player.progress = base;
    player.offset = 0.34;
    player.speed = MAX_SPEED * 0.98;
    player.lap = 3;
    player.driftDir = -1;
    player.driftCharge = 1.55;
    player.driftTier = 2;
    player.yawVisual = -0.55;
    player.steerVisual = -1;
    player.item = "soap";
    rivals.forEach((kart, i) => {
      kart.progress = base + (i < 3 ? (6 + i * 5) * SEG_LEN : -(i - 1) * SEG_LEN * 6);
      kart.offset = [-0.4, 0.25, -0.05][i] ?? (i % 2 ? 0.45 : -0.45);
      kart.speed = MAX_SPEED * 0.96;
      kart.lap = 3;
    });
    game.banner = { text: "FINAL LAP!", until: game.time + 2, startedAt: game.time - 1, colour: "#fda4af" };
    return;
  }

  if (shot === "finish") {
    // Crossing the line first under the gantry, confetti in the air.
    const base = track.trackLength * 3 - 14 * SEG_LEN;
    player.progress = base;
    player.offset = 0.05;
    player.speed = MAX_SPEED * 1.22;
    player.boostTime = 2; player.boostPower = 1.36;
    player.lap = 3;
    player.berries = 10;
    rivals.forEach((kart, i) => {
      kart.progress = base - (4 + i * 4) * SEG_LEN;
      kart.offset = i % 2 ? 0.45 : -0.45;
      kart.speed = MAX_SPEED * 0.95;
      kart.lap = 3;
    });
    game.banner = { text: "🏁 FINISH — 1ST!", until: game.time + 2, startedAt: game.time - 1, colour: "#4ade80" };
    game.spawnConfetti(240);
    // Advance confetti so the still frame is full of it.
    for (let i = 0; i < 40; i++) game.updateConfetti(1 / 30);
    return;
  }
}
