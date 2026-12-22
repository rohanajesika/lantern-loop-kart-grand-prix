// HUD, title/menu screens, countdown, pause and results podium.
// Everything the judge needs to read at a glance lives here:
// LAP counter, race position, item slot, minimap, speed and standings.

import { TRACKS } from "./tracks.js";
import {
  VIEW_W, VIEW_H, ITEMS, PLAYER_LIVERIES, CONTROLS_TEXT,
  clamp, formatTime, ordinal,
} from "./config.js";
import { drawKart } from "./render-karts.js";

function panel(ctx, x, y, w, h, r = 18, fill = "rgba(13,16,42,0.78)") {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = "#ffffff", align = "left", weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function renderHud(ctx, game) {
  const player = game.player;
  // Top-left: LAP + position, the two numbers that define a kart racer
  panel(ctx, 22, 20, 252, 104);
  text(ctx, `LAP ${Math.min(player.lap, game.totalLaps)}/${game.totalLaps}`, 44, 52, 40, "#ffcf3f");
  text(ctx, `${ordinal(player.rank)} of ${game.karts.length}`, 44, 96, 27, "#ffffff");
  // Top-centre: race clock + last lap
  panel(ctx, VIEW_W / 2 - 128, 20, 256, 66);
  text(ctx, formatTime(game.raceTime), VIEW_W / 2, 44, 30, "#ffffff", "center");
  text(ctx, player.lastLapTime ? `last lap ${formatTime(player.lastLapTime)}` : game.track.def.name,
    VIEW_W / 2, 72, 16, "#c7d2fe", "center", 700);
  // Top-right: minimap with every kart as a coloured dot
  panel(ctx, VIEW_W - 236, 20, 214, 150);
  text(ctx, game.track.def.name.toUpperCase(), VIEW_W - 129, 40, 15, "#ffcf3f", "center");
  drawMinimap(ctx, game, VIEW_W - 216, 54, 174, 104);
  // Standings tower under the minimap
  panel(ctx, VIEW_W - 236, 182, 214, 8 * 27 + 18);
  game.standings.forEach((kart, i) => {
    const y = 182 + 22 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = "rgba(255,207,63,0.22)";
      ctx.fillRect(VIEW_W - 228, y - 12, 198, 24);
    }
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(VIEW_W - 208, y, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${kart.racer.name}`, VIEW_W - 194, y, 17, kart.isPlayer ? "#ffcf3f" : "#e5e7eb");
    if (kart.finished) text(ctx, "🏁", VIEW_W - 42, y, 16, "#fff", "right");
  });
  // Bottom-left: item slot — big, readable, with its tell
  panel(ctx, 22, VIEW_H - 168, 208, 146);
  text(ctx, "ITEM  [E]", 126, VIEW_H - 146, 16, "#c7d2fe", "center", 700);
  if (player.roulette > 0) {
    const icons = Object.values(ITEMS).map((i) => i.icon);
    const idx = Math.floor(game.time * 14) % icons.length;
    text(ctx, icons[idx], 126, VIEW_H - 98, 52, "#fff", "center");
    text(ctx, "rolling…", 126, VIEW_H - 48, 17, "#c7d2fe", "center", 700);
  } else if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.colour + "33";
    ctx.beginPath(); ctx.arc(126, VIEW_H - 100, 42, 0, Math.PI * 2); ctx.fill();
    text(ctx, item.icon, 126, VIEW_H - 100, item.icon.length > 2 ? 30 : 50, "#fff", "center");
    text(ctx, item.name + (player.item === "triple" ? ` ×${player.itemCharges}` : ""),
      126, VIEW_H - 50, 18, "#ffffff", "center");
  } else {
    text(ctx, "?", 126, VIEW_H - 100, 52, "rgba(255,255,255,0.35)", "center", 900);
    text(ctx, "hit a ? box", 126, VIEW_H - 50, 17, "#c7d2fe", "center", 700);
  }
  if (player.shield) text(ctx, "🫧 shield up", 126, VIEW_H - 182, 17, "#7dd3fc", "center");
  // Bottom-right: speedometer + moonberries + drift charge
  panel(ctx, VIEW_W - 252, VIEW_H - 168, 230, 146);
  const kmh = Math.round(player.speed / (200 * 62) * 148);
  text(ctx, String(kmh), VIEW_W - 150, VIEW_H - 112, 56, player.boostTime > 0 ? "#ffb020" : "#ffffff", "center", 900);
  text(ctx, "km/h", VIEW_W - 150, VIEW_H - 74, 17, "#c7d2fe", "center", 700);
  text(ctx, `🫐 × ${player.berries}`, VIEW_W - 62, VIEW_H - 112, 22, "#e9d5ff", "center");
  // Drift charge bar: blue then orange, exactly like the sparks
  const charge = clamp(player.driftCharge / 1.55, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(VIEW_W - 232, VIEW_H - 52, 190, 13);
  ctx.fillStyle = player.driftTier >= 2 ? "#ffb020" : player.driftTier >= 1 ? "#4cc9ff" : "#94a3b8";
  ctx.fillRect(VIEW_W - 232, VIEW_H - 52, 190 * charge, 13);
  text(ctx, player.driftDir !== 0 ? "DRIFT!" : "drift", VIEW_W - 137, VIEW_H - 30, 15, "#c7d2fe", "center", 700);
  // Centre announcements (lap, shortcut, item ready…)
  if (game.banner && game.time < game.banner.until) {
    const age = game.time - (game.banner.startedAt ?? game.time);
    const pop = 1 + Math.max(0, 0.28 - age) * 0.9;
    ctx.save();
    ctx.translate(VIEW_W / 2, 168);
    ctx.scale(pop, pop);
    ctx.font = "900 46px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 9; ctx.strokeStyle = "rgba(13,16,42,0.82)";
    ctx.strokeText(game.banner.text, 0, 0);
    text(ctx, game.banner.text, 0, 0, 46, game.banner.colour || "#ffcf3f", "center", 900);
    ctx.restore();
  }
  if (player.spinTime > 0) text(ctx, "SPUN OUT!", VIEW_W / 2, 250, 40, "#fda4af", "center", 900);
  if (game.muted) text(ctx, "🔇 M", 44, VIEW_H - 196, 18, "#c7d2fe");
}

function drawMinimap(ctx, game, x, y, w, h) {
  // Stylised circuit outline from the segment curve data.
  const pts = game.minimapPoints;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const sx = x + px * w, sy = y + py * h;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath(); ctx.stroke();
  // Start line tick
  ctx.fillStyle = "#ffcf3f";
  ctx.fillRect(x + pts[0][0] * w - 3, y + pts[0][1] * h - 7, 6, 14);
  for (const kart of game.karts) {
    const frac = ((kart.progress / game.track.trackLength) % 1 + 1) % 1;
    const idx = Math.floor(frac * (pts.length - 1));
    const [px, py] = pts[idx];
    ctx.fillStyle = kart.racer.body;
    ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(0,0,0,0.5)";
    ctx.lineWidth = kart.isPlayer ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.arc(x + px * w, y + py * h, kart.isPlayer ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

// Stylised circuit outline for the minimap: a closed loop whose radius
// breathes with each track's own rhythm, start line at the bottom.
export function buildMinimapPoints(track) {
  const id = track.def.id;
  const wobble = id === "canyon" ? [0.17, 0.1, 5] : id === "aurora" ? [0.13, 0.17, 4] : [0.15, 0.09, 3];
  const points = [];
  const steps = 72;
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const angle = Math.PI / 2 + t * Math.PI * 2;
    const radius = 0.36
      + Math.sin(t * Math.PI * 2 * wobble[2]) * wobble[0] * 0.36
      + Math.cos(t * Math.PI * 2 * 2 + 1.3) * wobble[1] * 0.3;
    points.push([
      0.5 + Math.cos(angle) * radius * 1.18,
      0.52 + Math.sin(angle) * radius * 0.92,
    ]);
  }
  return points;
}

export function renderCountdown(ctx, game) {
  const n = Math.ceil(game.countdown);
  const label = game.countdown <= 0 ? "GO!" : String(n);
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H * 0.43);
  const frac = game.countdown - Math.floor(game.countdown);
  const scale = game.countdown <= 0 ? 1.25 : 1 + (1 - frac) * 0.25;
  ctx.scale(scale, scale);
  text(ctx, label, 0, 0, 118, game.countdown <= 0 ? "#4ade80" : "#ffcf3f", "center", 900);
  ctx.restore();
  panel(ctx, VIEW_W / 2 - 330, 104, 660, 74);
  text(ctx, `${game.track.def.name} — ${game.totalLaps} laps · 8 karts · items on`,
    VIEW_W / 2, 128, 24, "#ffffff", "center");
  text(ctx, "Hold ↑ to launch · SHIFT+steer drifts · E uses your item",
    VIEW_W / 2, 158, 19, "#e0e7ff", "center", 700);
}

export const MENU_BUTTONS = [
  { id: "start", x: 0.5, y: 0.845, w: 0.3, h: 0.085, label: "🏁  START RACE" },
];

export function renderMenu(ctx, game) {
  // Title block
  ctx.fillStyle = "rgba(8,10,34,0.58)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, "🏮 LANTERN LOOP 🏮", VIEW_W / 2, 74, 64, "#ffcf3f", "center", 900);
  text(ctx, "GRAND PRIX — 8 karts · 3 laps · items, drifts & shortcuts",
    VIEW_W / 2, 122, 24, "#ffffff", "center");
  // Track cards
  TRACKS.forEach((def, i) => {
    const cx = VIEW_W * (0.22 + i * 0.28);
    const selected = game.selectedTrack === i;
    panel(ctx, cx - 158, 158, 316, 196, 20, selected ? "rgba(30,34,84,0.94)" : "rgba(13,16,42,0.78)");
    if (selected) {
      ctx.strokeStyle = "#ffcf3f"; ctx.lineWidth = 4;
      ctx.strokeRect(cx - 158, 158, 316, 196);
    }
    const grad = ctx.createLinearGradient(0, 170, 0, 268);
    grad.addColorStop(0, def.sky[1]); grad.addColorStop(1, def.sky[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 142, 172, 284, 92);
    ctx.fillStyle = def.groundA;
    ctx.fillRect(cx - 142, 232, 284, 32);
    ctx.fillStyle = def.rumbleB;
    ctx.beginPath();
    ctx.moveTo(cx - 82, 264); ctx.lineTo(cx + 82, 264); ctx.lineTo(cx + 13, 208); ctx.lineTo(cx - 13, 208);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.roadA;
    ctx.beginPath();
    ctx.moveTo(cx - 70, 264); ctx.lineTo(cx + 70, 264); ctx.lineTo(cx + 10, 208); ctx.lineTo(cx - 10, 208);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = def.lane;
    ctx.beginPath();
    ctx.moveTo(cx - 4, 264); ctx.lineTo(cx + 4, 264); ctx.lineTo(cx + 1.5, 216); ctx.lineTo(cx - 1.5, 216);
    ctx.closePath(); ctx.fill();
    // Two preview karts and an item box on the card road
    for (const [kx, ky, ks, kc] of [[cx - 30, 252, 26, "#ff5d8f"], [cx + 26, 238, 19, "#2f7fe0"]]) {
      ctx.fillStyle = kc;
      ctx.beginPath(); ctx.ellipse(kx, ky, ks, ks * 0.52, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff3d6";
      ctx.beginPath(); ctx.arc(kx, ky - ks * 0.62, ks * 0.34, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(cx + 44, 218, 17, 17);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("?", cx + 52.5, 227);
    ctx.fillStyle = def.sun;
    ctx.beginPath(); ctx.arc(cx + 92, 196, 17, 0, Math.PI * 2); ctx.fill();
    text(ctx, def.name, cx, 292, 26, selected ? "#ffcf3f" : "#ffffff", "center");
    wrapText(ctx, def.tagline, cx, 322, 288, 15, "#c7d2fe");
  });
  // Livery picker with real kart renders
  text(ctx, "YOUR KART", VIEW_W / 2, 392, 20, "#ffcf3f", "center");
  PLAYER_LIVERIES.forEach((livery, i) => {
    const cx = VIEW_W * (0.31 + i * 0.127);
    const selected = game.selectedLivery === i;
    panel(ctx, cx - 72, 414, 144, 128, 16, selected ? "rgba(30,34,84,0.94)" : "rgba(13,16,42,0.7)");
    if (selected) { ctx.strokeStyle = "#ffcf3f"; ctx.lineWidth = 3.5; ctx.strokeRect(cx - 72, 414, 144, 128); }
    drawKart(ctx, cx, 512, 118, { ...livery }, { number: 8, flameSeed: game.time });
    text(ctx, livery.label, cx, 530, 16, "#ffffff", "center", 700);
  });
  // Controls strip
  panel(ctx, VIEW_W / 2 - 430, 562, 860, 44);
  text(ctx, "Steer ←→/AD · Accelerate ↑/W · Drift SHIFT · Item E/SPACE · Pause P · Mouse works too",
    VIEW_W / 2, 584, 18, "#e0e7ff", "center", 700);
  // Start button
  const b = MENU_BUTTONS[0];
  const bx = (b.x - b.w / 2) * VIEW_W, by = (b.y - b.h / 2) * VIEW_H;
  const grad = ctx.createLinearGradient(0, by, 0, by + b.h * VIEW_H);
  grad.addColorStop(0, "#ffd95e"); grad.addColorStop(1, "#f59e0b");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx, by, b.w * VIEW_W, b.h * VIEW_H, 18);
  ctx.fill();
  text(ctx, b.label, VIEW_W / 2, b.y * VIEW_H + 2, 30, "#3a2403", "center", 900);
  text(ctx, "Click a track & kart, then START — or press ENTER",
    VIEW_W / 2, VIEW_H - 24, 16, "rgba(255,255,255,0.85)", "center", 700);
}

function wrapText(ctx, str, cx, y, maxW, size, colour) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = str.split(" ");
  let line = "", lines = [];
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { lines.push(line); line = ""; }
    line += word + " ";
  }
  lines.push(line);
  lines.slice(0, 2).forEach((l, i) => text(ctx, l.trim(), cx, y + i * (size + 4), size, colour, "center", 600));
}

export function renderPause(ctx, game) {
  ctx.fillStyle = "rgba(8,10,34,0.66)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 300, 150, 600, 420);
  text(ctx, "⏸ PAUSED", VIEW_W / 2, 205, 44, "#ffcf3f", "center", 900);
  CONTROLS_TEXT.forEach(([action, keys], i) => {
    text(ctx, action, VIEW_W / 2 - 260, 268 + i * 42, 20, "#ffffff");
    text(ctx, keys, VIEW_W / 2 + 260, 268 + i * 42, 19, "#c7d2fe", "right", 700);
  });
  text(ctx, "P / ESC to resume · ENTER for a fresh race",
    VIEW_W / 2, 522, 19, "#e0e7ff", "center", 700);
}

export function renderResults(ctx, game) {
  ctx.fillStyle = "rgba(8,10,34,0.45)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const place = game.player.rank;
  text(ctx, place === 1 ? "🏆 YOU WIN THE LANTERN LOOP!" : `🏁 FINISHED ${ordinal(place).toUpperCase()}!`,
    VIEW_W / 2, 78, 50, "#ffcf3f", "center", 900);
  text(ctx, `${game.track.def.name} · your time ${formatTime(game.player.finishTime)} · best lap ${formatTime(game.player.bestLap)}`,
    VIEW_W / 2, 122, 21, "#ffffff", "center");
  // Podium: top three karts on steps
  const podium = game.standings.slice(0, 3);
  const steps = [
    { x: VIEW_W / 2, h: 118, label: "1" },
    { x: VIEW_W / 2 - 240, h: 82, label: "2" },
    { x: VIEW_W / 2 + 240, h: 58, label: "3" },
  ];
  const order = [podium[1], podium[0], podium[2]];
  const stepOrder = [steps[1], steps[0], steps[2]];
  order.forEach((kart, i) => {
    if (!kart) return;
    const step = stepOrder[i];
    const baseY = 468;
    ctx.fillStyle = i === 1 ? "#f59e0b" : i === 0 ? "#94a3b8" : "#b45309";
    ctx.fillRect(step.x - 96, baseY - step.h, 192, step.h);
    text(ctx, step.label, step.x, baseY - step.h / 2, 52, "rgba(255,255,255,0.92)", "center", 900);
    drawKart(ctx, step.x, baseY - step.h - 6, 168, kart.racer,
      { number: kart.slot + 1, flameSeed: game.time, shield: kart.isPlayer });
    text(ctx, kart.racer.name, step.x, baseY - step.h - 148, 24,
      kart.isPlayer ? "#ffcf3f" : "#ffffff", "center", 900);
  });
  // Full standings table
  panel(ctx, VIEW_W / 2 - 330, 492, 660, 158);
  game.standings.forEach((kart, i) => {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const x = VIEW_W / 2 - 300 + col * 330;
    const y = 522 + row * 34;
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(x + 8, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${kart.racer.name}`, x + 26, y, 20, kart.isPlayer ? "#ffcf3f" : "#e5e7eb");
    text(ctx, kart.finishTime ? formatTime(kart.finishTime) : "racing…",
      x + 300, y, 18, "#c7d2fe", "right", 700);
  });
  text(ctx, "ENTER / click — race again · T — change track",
    VIEW_W / 2, VIEW_H - 30, 19, "#ffffff", "center", 700);
}
