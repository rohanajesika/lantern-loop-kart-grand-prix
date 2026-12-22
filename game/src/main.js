// Lantern Loop Grand Prix — game orchestration: menu demo, countdown,
// race loop, rankings, events/banners, confetti, pause and results.
// A complete original kart racer: 8 karts on a grid, 3 tracks, item
// boxes, drift mini-turbo, shortcut lanes and a finish to cross first.

import {
  VIEW_W, VIEW_H, SEG_LEN, MAX_SPEED, TOTAL_LAPS, RACERS, PLAYER_LIVERIES,
  seededRandom, clamp, ordinal,
} from "./config.js";
import { TRACKS, buildTrack, gridSlot } from "./tracks.js";
import { makeKart, updatePlayer, updateLap } from "./physics.js";
import { updateRival } from "./ai.js";
import { useItem, updateProjectiles } from "./items.js";
import { renderWorld, renderPlayerKart } from "./render-road.js";
import {
  renderHud, renderMenu, renderCountdown, renderPause, renderResults,
  buildMinimapPoints, MENU_BUTTONS,
} from "./render-hud.js";
import { Input } from "./input.js";
import { GameAudio } from "./audio.js";
import { applyShotPose } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const seed = Number(params.get("seed") || 7);

const audio = new GameAudio();

const game = {
  state: "menu", // menu | countdown | racing | paused | results
  time: 0,
  raceTime: 0,
  countdown: 0,
  selectedTrack: shot === "drift" ? 1 : shot === "finish" ? 2 : 0,
  selectedLivery: 0,
  totalLaps: TOTAL_LAPS,
  track: null,
  karts: [],
  player: null,
  standings: [],
  projectiles: [],
  slicks: [],
  events: [],
  confetti: [],
  banner: null,
  skyOffset: 0,
  cameraShake: 0,
  muted: false,
  finishCelebration: 0,
  rand: seededRandom(seed),
  minimapPoints: [],
  spawnConfetti(n) {
    const colours = ["#ff5d8f", "#ffcf3f", "#2dd4bf", "#7dd3fc", "#ff9f43", "#c084fc"];
    for (let i = 0; i < n; i++) {
      this.confetti.push({
        x: this.rand() * VIEW_W,
        y: -30 - this.rand() * 260,
        vx: (this.rand() - 0.5) * 90,
        vy: 130 + this.rand() * 190,
        rot: this.rand() * Math.PI,
        vr: (this.rand() - 0.5) * 9,
        w: 7 + this.rand() * 8,
        colour: colours[Math.floor(this.rand() * colours.length)],
      });
    }
  },
  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt + Math.sin(this.time * 3 + c.rot) * 26 * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
    this.confetti = this.confetti.filter((c) => c.y < VIEW_H + 40);
  },
};

function setupRace(trackIndex) {
  const def = TRACKS[trackIndex];
  game.track = buildTrack(def, seed);
  game.totalLaps = def.laps;
  game.minimapPoints = buildMinimapPoints(game.track);
  game.karts = RACERS.map((racer, slot) => {
    const isPlayer = slot === RACERS.length - 1;
    // RACERS[0] is the player's template; rivals take RACERS[1..7].
    const kart = makeKart(
      isPlayer
        ? { ...RACERS[0], ...PLAYER_LIVERIES[game.selectedLivery], name: "YOU" }
        : RACERS[slot + 1],
      slot, isPlayer,
    );
    const grid = gridSlot(game.track, slot);
    kart.progress = grid.progress;
    kart.offset = grid.offset;
    kart.aiTargetOffset = grid.offset;
    return kart;
  });
  game.player = game.karts.find((k) => k.isPlayer);
  if (game.state === "menu") game.player.offset = 0.02; // centre the backdrop grid
  game.projectiles = [];
  game.slicks = [];
  game.events = [];
  game.confetti = [];
  game.banner = null;
  game.raceTime = 0;
  game.finishCelebration = 0;
  updateStandings();
}

function updateStandings() {
  game.standings = [...game.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  game.standings.forEach((kart, i) => { kart.rank = i + 1; });
}

function showBanner(text, colour = "#ffcf3f", seconds = 2.1) {
  game.banner = { text, colour, until: game.time + seconds, startedAt: game.time };
}

function handleEvents() {
  for (const ev of game.events) {
    const mine = ev.kart?.isPlayer;
    if (ev.type === "itemBox" && mine) audio.sfx("itemBox");
    else if (ev.type === "itemReady" && mine) { audio.sfx("itemReady"); showBanner("ITEM READY — E!", "#7dd3fc", 1.2); }
    else if (ev.type === "useItem" && mine) audio.sfx(ev.item === "bubble" ? "shieldPop" : "boost");
    else if (ev.type === "miniTurbo" && mine) { audio.sfx("miniTurbo"); showBanner(ev.tier >= 2 ? "ORANGE MINI-TURBO!" : "MINI-TURBO!", ev.tier >= 2 ? "#ffb020" : "#4cc9ff", 1.1); }
    else if (ev.type === "spin") {
      if (mine) { audio.sfx("spin"); game.cameraShake = 5; showBanner("SPUN OUT!", "#fda4af", 1.4); }
      else if (ev.cause === "ram" || ev.cause === "soap") showBanner(`${ev.kart.racer.name} SPUN!`, "#fde047", 1.3);
    }
    else if (ev.type === "shieldPop" && mine) { audio.sfx("shieldPop"); showBanner("BUBBLE SAVED YOU!", "#7dd3fc", 1.4); }
    else if (ev.type === "berry" && mine) audio.sfx("berry");
    else if (ev.type === "bump" && mine) { audio.sfx("bump"); game.cameraShake = Math.max(game.cameraShake, 2.5); }
    else if (ev.type === "shortcut" && mine) { audio.sfx("shortcut"); showBanner("SHORTCUT! ✂", "#2dd4bf", 1.5); }
    else if (ev.type === "lap" && mine) {
      audio.sfx("lap");
      if (ev.lap === game.totalLaps) showBanner("FINAL LAP!", "#fda4af", 2.2);
      else if (ev.lap <= game.totalLaps) showBanner(`LAP ${ev.lap}/${game.totalLaps}`, "#ffcf3f", 1.8);
    }
    else if (ev.type === "finish" && mine) {
      audio.sfx("finish");
      game.spawnConfetti(260);
      game.finishCelebration = 3.2;
      showBanner(`🏁 FINISH — ${ordinal(game.player.rank).toUpperCase()}!`, "#4ade80", 3);
    }
  }
  game.events.length = 0;
}

function startCountdown() {
  game.state = "countdown";
  setupRace(game.selectedTrack);
  game.countdown = 3.4;
  game.lastCountBeep = 4;
}

const input = new Input(canvas, {
  onAnyInput() { audio.ensure(); },
  onItem() {
    audio.ensure();
    if (game.state === "racing" && !game.player.finished) useItem(game.player, game);
  },
  onPause() {
    if (game.state === "racing" || game.state === "countdown") {
      game.pausedFrom = game.state;
      game.state = "paused";
    } else if (game.state === "paused") {
      game.state = game.pausedFrom || "racing";
    }
  },
  onMute() {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
  },
  onConfirm() {
    audio.ensure();
    if (game.state === "menu") startCountdown();
    else if (game.state === "results") startCountdown();
    else if (game.state === "paused") startCountdown();
  },
  onClick(fx, fy) {
    audio.ensure();
    if (game.state === "menu") {
      // Track cards
      TRACKS.forEach((def, i) => {
        const cx = 0.22 + i * 0.28;
        if (Math.abs(fx - cx) < 0.125 && fy > 0.2 && fy < 0.5) {
          game.selectedTrack = i;
          audio.sfx("click");
          setupRace(i);
        }
      });
      // Livery cards
      PLAYER_LIVERIES.forEach((livery, i) => {
        const cx = 0.31 + i * 0.127;
        if (Math.abs(fx - cx) < 0.058 && fy > 0.56 && fy < 0.76) {
          game.selectedLivery = i;
          audio.sfx("click");
          setupRace(game.selectedTrack);
        }
      });
      const b = MENU_BUTTONS[0];
      if (Math.abs(fx - b.x) < b.w / 2 && Math.abs(fy - b.y) < b.h / 2) startCountdown();
    } else if (game.state === "results") {
      startCountdown();
    } else if (game.state === "racing") {
      // Clicking the item slot (bottom-left) fires the item.
      if (fx < 0.19 && fy > 0.72) useItem(game.player, game);
    }
  },
});

window.addEventListener("keydown", (e) => {
  if ((e.key === "t" || e.key === "T") && (game.state === "results" || game.state === "paused")) {
    setupRace(game.selectedTrack);
    game.state = "menu";
  }
});

function stepRace(dt, demoMode) {
  const player = game.player;
  if (demoMode) {
    // Menu backdrop: the whole field drives itself.
    for (const kart of game.karts) updateRival(kart, game.track, dt, game);
  } else {
    updatePlayer(player, game.track, input.state(), dt, game);
    for (const kart of game.karts) {
      if (!kart.isPlayer) updateRival(kart, game.track, dt, game);
    }
  }
  updateProjectiles(game, game.karts, dt);
  for (const kart of game.karts) updateLap(kart, game.track, game.raceTime, game.totalLaps, game.events);
  updateStandings();
  const segCurve = game.track.segments[
    ((Math.floor(player.progress / SEG_LEN) % game.track.total) + game.track.total) % game.track.total
  ].curve;
  game.skyOffset += segCurve * (player.speed / MAX_SPEED) * dt * 0.55;
  game.cameraShake = Math.max(0, game.cameraShake - dt * 14);
}

function render() {
  renderWorld(ctx, game);
  renderPlayerKart(ctx, game);
  // Confetti over the world, under the HUD
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2);
    ctx.restore();
  }
  if (game.state === "menu") {
    renderMenu(ctx, game);
  } else {
    renderHud(ctx, game);
    if (game.state === "countdown") renderCountdown(ctx, game);
    if (game.state === "paused") renderPause(ctx, game);
    if (game.state === "results") renderResults(ctx, game);
  }
  // Boost vignette
  if (game.player.boostTime > 0 && game.state === "racing") {
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
    grad.addColorStop(0, "rgba(255,160,40,0)");
    grad.addColorStop(1, "rgba(255,120,30,0.28)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (shot) {
    // Frozen pose for screenshots: render the composed state as-is.
    render();
    window.__shotReady = true;
    return;
  }
  game.time += dt;

  if (game.state === "menu") {
    // The starting grid sits behind the menu cards as a living backdrop;
    // lanterns sway and clouds drift, the karts wait for the player.
    game.skyOffset += dt * 0.004;
  } else if (game.state === "countdown") {
    game.countdown -= dt;
    const beep = Math.ceil(game.countdown);
    if (beep !== game.lastCountBeep && beep >= 1 && beep <= 3) {
      game.lastCountBeep = beep;
      audio.sfx("count");
    }
    // Karts rev on the grid; a held accelerator pre-charges nothing,
    // launching on GO is the skill.
    for (const kart of game.karts) kart.bounce = Math.sin(game.time * 30 + kart.slot) * 0.8;
    if (game.countdown <= 0) {
      game.state = "racing";
      audio.sfx("go");
      showBanner("GO!", "#4ade80", 1.1);
    }
  } else if (game.state === "racing") {
    game.raceTime += dt;
    stepRace(dt, false);
    game.updateConfetti(dt);
    if (game.finishCelebration > 0) {
      game.finishCelebration -= dt;
      if (game.finishCelebration <= 0) game.state = "results";
    }
    audio.music(dt, true);
  }
  handleEvents();
  audio.engine(
    clamp(game.player.speed / MAX_SPEED, 0, 1.3),
    game.player.boostTime > 0,
    game.state === "racing" || game.state === "countdown",
  );
  render();
  if (shot) window.__shotReady = true;
}

setupRace(game.selectedTrack);
if (shot) document.body.classList.add("shot");
if (shot) {
  game.time = 12.5;
  applyShotPose(game, shot);
  updateStandings();
  game.events.length = 0;
} else {
  game.state = "menu";
}
requestAnimationFrame(frame);
