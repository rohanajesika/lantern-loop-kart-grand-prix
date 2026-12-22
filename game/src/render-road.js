// Pseudo-3D road renderer: sky, parallax hills, projected road polygons,
// scenery sprites, item boxes, moonberries, the start gantry, the glowing
// shortcut lane, projectiles and slicks. Karts are drawn by render-karts.

import {
  VIEW_W, VIEW_H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST,
  FOG_DENSITY, PLAYER_Z, clamp, increase,
} from "./config.js";
import { findSegment } from "./tracks.js";
import { drawKart } from "./render-karts.js";

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(VIEW_W / 2 + p.screen.scale * p.camera.x * VIEW_W / 2);
  p.screen.y = Math.round(VIEW_H / 2 - p.screen.scale * p.camera.y * VIEW_H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * VIEW_W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSky(ctx, def, skyOffset, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  def.sky.forEach((c, i) => grad.addColorStop(i / (def.sky.length - 1), c));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun or moon
  const sunX = VIEW_W * 0.72 - (skyOffset * 30 % 400);
  const sunY = VIEW_H * def.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, def.night ? "rgba(220,245,255,0.85)" : "rgba(255,240,190,0.95)");
  glow.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = def.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, def.night ? 34 : 46, 0, Math.PI * 2); ctx.fill();
  if (def.night) {
    ctx.fillStyle = def.sky[1];
    ctx.beginPath(); ctx.arc(sunX + 16, sunY - 8, 30, 0, Math.PI * 2); ctx.fill();
    // Stars + aurora ribbons
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3 - skyOffset * 60) % VIEW_W + VIEW_W) % VIEW_W;
      const sy = (i * 97.7) % (VIEW_H * 0.42);
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(i * 3.1 + time * 0.7));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle = band === 1 ? "rgba(45,212,191,0.4)" : "rgba(74,222,128,0.3)";
      ctx.lineWidth = 26 - band * 6;
      ctx.beginPath();
      for (let x = 0; x <= VIEW_W; x += 32) {
        const y = 70 + band * 34 + Math.sin(x / 190 + time * 0.35 + band * 1.7) * 26;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    // Drifting clouds
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 9; i++) {
      const cx = (((i * 331 - skyOffset * 90 - time * 4) % (VIEW_W + 320)) + VIEW_W + 320) % (VIEW_W + 320) - 160;
      const cy = 46 + (i * 53) % 170;
      const s = 0.7 + (i % 3) * 0.35;
      for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [8, -14, 24]]) {
        ctx.beginPath(); ctx.ellipse(cx + ox * s, cy + oy * s, r * s * 1.35, r * s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Parallax hill silhouettes, two layers
  for (const [colour, base, amp, speed] of [[def.hillsFar, 0.52, 58, 140], [def.hills, 0.57, 42, 260]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H * base + amp);
    for (let x = 0; x <= VIEW_W; x += 24) {
      const y = VIEW_H * base + Math.sin((x + skyOffset * speed) / 210) * amp * 0.55
        + Math.sin((x + skyOffset * speed) / 67) * amp * 0.22;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW_W, VIEW_H * 0.74);
    ctx.lineTo(0, VIEW_H * 0.74);
    ctx.closePath(); ctx.fill();
  }
}

// ---- scenery sprites (x = centre, groundY = base, w = world-scaled width)
const SPRITE_DRAW = {
  lantern(ctx, x, y, w, h, flip, time) {
    ctx.strokeStyle = "#4a3226"; ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h * 0.92); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - h * 0.92); ctx.lineTo(x + (flip ? -1 : 1) * w * 0.34, y - h * 0.92); ctx.stroke();
    const lx = x + (flip ? -1 : 1) * w * 0.34;
    const sway = Math.sin(time * 1.6 + x * 0.01) * w * 0.03;
    const grad = ctx.createRadialGradient(lx + sway, y - h * 0.78, 2, lx + sway, y - h * 0.78, w * 0.42);
    grad.addColorStop(0, "rgba(255,214,120,0.95)");
    grad.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lx + sway, y - h * 0.78, w * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath(); ctx.ellipse(lx + sway, y - h * 0.78, w * 0.17, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#c2410c"; ctx.lineWidth = Math.max(1, w * 0.02);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.ellipse(lx + sway, y - h * 0.78, w * 0.17 * Math.abs(Math.cos(i)), h * 0.13, 0, 0, Math.PI * 2); ctx.stroke();
    }
  },
  palm(ctx, x, y, w, h, flip) {
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = Math.max(2, w * 0.07); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (flip ? -1 : 1) * w * 0.12, y - h * 0.55, x + (flip ? -1 : 1) * w * 0.3, y - h * 0.94);
    ctx.stroke();
    const tx = x + (flip ? -1 : 1) * w * 0.3, ty = y - h * 0.94;
    ctx.strokeStyle = "#2f9e5f"; ctx.lineWidth = Math.max(2, w * 0.045);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * w * 0.42, ty - Math.sin(a) * h * 0.3,
        tx + Math.cos(a) * w * 0.62, ty - Math.sin(a) * h * 0.16 + h * 0.1);
      ctx.stroke();
    }
    ctx.fillStyle = "#8a5a2b";
    ctx.beginPath(); ctx.arc(tx - w * 0.05, ty + h * 0.04, w * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + w * 0.06, ty + h * 0.05, w * 0.05, 0, Math.PI * 2); ctx.fill();
  },
  pine(ctx, x, y, w, h) {
    ctx.fillStyle = "#5b3a24";
    ctx.fillRect(x - w * 0.045, y - h * 0.18, w * 0.09, h * 0.18);
    for (let i = 0; i < 4; i++) {
      const tw = w * (0.95 - i * 0.2), ty = y - h * (0.14 + i * 0.21);
      ctx.fillStyle = i % 2 ? "#166534" : "#15803d";
      ctx.beginPath();
      ctx.moveTo(x - tw / 2, ty); ctx.lineTo(x + tw / 2, ty); ctx.lineTo(x, ty - h * 0.34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.moveTo(x - tw * 0.22, ty - h * 0.2); ctx.lineTo(x + tw * 0.22, ty - h * 0.2); ctx.lineTo(x, ty - h * 0.34);
      ctx.closePath(); ctx.fill();
    }
  },
  cactus(ctx, x, y, w, h, flip) {
    ctx.strokeStyle = "#2e8b57"; ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, w * 0.2);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h * 0.92); ctx.stroke();
    ctx.lineWidth = Math.max(2, w * 0.13);
    const s = flip ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(x, y - h * 0.55);
    ctx.lineTo(x + s * w * 0.34, y - h * 0.55); ctx.lineTo(x + s * w * 0.34, y - h * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - h * 0.42);
    ctx.lineTo(x - s * w * 0.3, y - h * 0.42); ctx.lineTo(x - s * w * 0.3, y - h * 0.64); ctx.stroke();
    ctx.fillStyle = "#ff8fab";
    ctx.beginPath(); ctx.arc(x, y - h * 0.96, w * 0.09, 0, Math.PI * 2); ctx.fill();
  },
  rock(ctx, x, y, w, h) {
    ctx.fillStyle = "#9a8c7a";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y); ctx.lineTo(x - w * 0.32, y - h * 0.62);
    ctx.lineTo(x + w * 0.05, y - h); ctx.lineTo(x + w * 0.42, y - h * 0.55);
    ctx.lineTo(x + w * 0.5, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.32, y - h * 0.62); ctx.lineTo(x + w * 0.05, y - h);
    ctx.lineTo(x + w * 0.1, y - h * 0.4); ctx.lineTo(x - w * 0.14, y - h * 0.36);
    ctx.closePath(); ctx.fill();
  },
  crate(ctx, x, y, w, h) {
    ctx.fillStyle = "#a9743f"; ctx.fillRect(x - w * 0.42, y - h * 0.62, w * 0.84, h * 0.62);
    ctx.fillStyle = "#bf8648"; ctx.fillRect(x - w * 0.3, y - h, w * 0.6, h * 0.42);
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = Math.max(1.5, w * 0.035);
    ctx.strokeRect(x - w * 0.42, y - h * 0.62, w * 0.84, h * 0.62);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, y - h * 0.62); ctx.lineTo(x + w * 0.42, y);
    ctx.moveTo(x + w * 0.42, y - h * 0.62); ctx.lineTo(x - w * 0.42, y);
    ctx.stroke();
  },
  boat(ctx, x, y, w, h, flip) {
    const s = flip ? -1 : 1;
    ctx.fillStyle = "#8c4a2f";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y - h * 0.22); ctx.lineTo(x + w * 0.5, y - h * 0.22);
    ctx.lineTo(x + w * 0.34, y); ctx.lineTo(x - w * 0.34, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#5b3a24"; ctx.lineWidth = Math.max(2, w * 0.04);
    ctx.beginPath(); ctx.moveTo(x, y - h * 0.22); ctx.lineTo(x, y - h); ctx.stroke();
    ctx.fillStyle = "#fff7e0";
    ctx.beginPath();
    ctx.moveTo(x, y - h); ctx.lineTo(x, y - h * 0.3); ctx.lineTo(x + s * w * 0.4, y - h * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e2543e";
    ctx.beginPath();
    ctx.moveTo(x, y - h); ctx.lineTo(x + s * w * 0.2, y - h * 0.93); ctx.lineTo(x, y - h * 0.86);
    ctx.closePath(); ctx.fill();
  },
  bones(ctx, x, y, w, h) {
    ctx.strokeStyle = "#f5eedd"; ctx.lineWidth = Math.max(2, w * 0.06); ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x, y, w * (0.16 + i * 0.11), Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.fillStyle = "#f5eedd";
    ctx.beginPath(); ctx.ellipse(x + w * 0.44, y - h * 0.16, w * 0.16, h * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  },
  snowman(ctx, x, y, w, h) {
    ctx.fillStyle = "#ffffff";
    for (const [r, cy] of [[0.34, 0.3], [0.25, 0.68], [0.17, 0.98]]) {
      ctx.beginPath(); ctx.arc(x, y - h * cy, w * r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#23233a";
    ctx.beginPath(); ctx.arc(x - w * 0.06, y - h * 1.02, w * 0.025, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.06, y - h * 1.02, w * 0.025, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.97); ctx.lineTo(x + w * 0.2, y - h * 0.94); ctx.lineTo(x, y - h * 0.92);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e2543e";
    ctx.fillRect(x - w * 0.17, y - h * 0.88, w * 0.34, h * 0.07);
  },
  sign(ctx, x, y, w, h, flip) {
    ctx.fillStyle = "#6b4a2f";
    ctx.fillRect(x - w * 0.04, y - h * 0.72, w * 0.08, h * 0.72);
    ctx.fillStyle = "#f4f1de";
    const s = flip ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(x - s * w * 0.34, y - h);
    ctx.lineTo(x + s * w * 0.2, y - h);
    ctx.lineTo(x + s * w * 0.42, y - h * 0.86);
    ctx.lineTo(x + s * w * 0.2, y - h * 0.72);
    ctx.lineTo(x - s * w * 0.34, y - h * 0.72);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#c2410c"; ctx.lineWidth = Math.max(1.5, w * 0.03); ctx.stroke();
    if (w > 40) {
      ctx.fillStyle = "#9a3412";
      ctx.font = `900 ${Math.round(h * 0.17)}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("GO!", x - s * w * 0.04, y - h * 0.86);
    }
  },
  banner(ctx, x, y, w, h, flip) {
    ctx.strokeStyle = "#3f3f5a"; ctx.lineWidth = Math.max(2, w * 0.04);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    const colours = ["#ff5d8f", "#ffcf3f", "#2dd4bf", "#7dd3fc"];
    const s = flip ? -1 : 1;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = colours[i];
      const fy = y - h + i * h * 0.16;
      ctx.beginPath();
      ctx.moveTo(x, fy);
      ctx.lineTo(x + s * w * 0.52, fy + h * 0.07);
      ctx.lineTo(x, fy + h * 0.15);
      ctx.closePath(); ctx.fill();
    }
  },
  stand(ctx, x, y, w, h) {
    ctx.fillStyle = "#3d405b";
    ctx.fillRect(x - w * 0.5, y - h * 0.72, w, h * 0.72);
    ctx.fillStyle = "#e2543e";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.56, y - h * 0.72); ctx.lineTo(x + w * 0.56, y - h * 0.72);
    ctx.lineTo(x + w * 0.42, y - h); ctx.lineTo(x - w * 0.42, y - h);
    ctx.closePath(); ctx.fill();
    const dots = ["#ffd166", "#8ecae6", "#ff8fab", "#b7e4c7", "#f4f1de", "#cdb4db"];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 14; col++) {
        ctx.fillStyle = dots[(row * 14 + col * 7) % dots.length];
        ctx.beginPath();
        ctx.arc(x - w * 0.44 + col * w * 0.068, y - h * (0.6 - row * 0.14), Math.max(1.4, w * 0.02), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },
  gantry(ctx, x, y, w, h) {
    // Full-width start/finish arch: two towers and a chequered banner.
    const towerW = w * 0.055;
    for (const side of [-1, 1]) {
      const tx = x + side * w * 0.52;
      ctx.fillStyle = "#2b2d4a";
      ctx.fillRect(tx - towerW / 2, y - h, towerW, h);
      ctx.fillStyle = "#ffcf3f";
      for (let i = 0; i < 5; i++) ctx.fillRect(tx - towerW / 2, y - h + i * h * 0.2, towerW, h * 0.09);
    }
    const bannerY = y - h;
    const bannerH = h * 0.17;
    ctx.fillStyle = "#fffdf4";
    ctx.fillRect(x - w * 0.55, bannerY, w * 1.1, bannerH);
    const sq = w * 1.1 / 22;
    ctx.fillStyle = "#23233a";
    for (let i = 0; i < 22; i++) {
      if (i % 2 === 0) ctx.fillRect(x - w * 0.55 + i * sq, bannerY, sq, bannerH / 2);
      else ctx.fillRect(x - w * 0.55 + i * sq, bannerY + bannerH / 2, sq, bannerH / 2);
    }
    ctx.fillStyle = "rgba(20,20,44,0.88)";
    const labelW = w * 0.46;
    ctx.fillRect(x - labelW / 2, bannerY + bannerH * 0.18, labelW, bannerH * 0.64);
    if (w > 260) {
      ctx.fillStyle = "#ffcf3f";
      ctx.font = `900 ${Math.round(bannerH * 0.5)}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("★ FINISH ★", x, bannerY + bannerH * 0.52);
    }
    // Bunting under the banner
    const colours = ["#ff5d8f", "#ffcf3f", "#2dd4bf", "#7dd3fc", "#ff9f43"];
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = colours[i % colours.length];
      const bx = x - w * 0.52 + i * w * 0.068;
      const sag = Math.sin(i / 15 * Math.PI) * h * 0.05;
      ctx.beginPath();
      ctx.moveTo(bx, bannerY + bannerH + sag);
      ctx.lineTo(bx + w * 0.06, bannerY + bannerH + sag);
      ctx.lineTo(bx + w * 0.03, bannerY + bannerH + sag + h * 0.07);
      ctx.closePath(); ctx.fill();
    }
  },
  shortcutSign(ctx, x, y, w, h, flip, time) {
    ctx.fillStyle = "#134e4a";
    ctx.fillRect(x - w * 0.04, y - h * 0.7, w * 0.08, h * 0.7);
    const pulse = 0.75 + 0.25 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(45,212,191,${pulse})`;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.4, y - h);
    ctx.lineTo(x + w * 0.16, y - h);
    ctx.lineTo(x + w * 0.44, y - h * 0.82);
    ctx.lineTo(x + w * 0.16, y - h * 0.64);
    ctx.lineTo(x - w * 0.4, y - h * 0.64);
    ctx.closePath(); ctx.fill();
    if (w > 44) {
      ctx.fillStyle = "#042f2e";
      ctx.font = `900 ${Math.round(h * 0.2)}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("SHORTCUT →", x - w * 0.02, y - h * 0.82);
    }
  },
};

const SPRITE_SIZE = {
  lantern: [300, 620], palm: [760, 980], pine: [620, 1050], cactus: [420, 640],
  rock: [560, 420], crate: [460, 460], boat: [900, 780], bones: [620, 300],
  snowman: [380, 560], sign: [420, 560], banner: [360, 760], stand: [1850, 820],
  gantry: [5600, 1500], shortcutSign: [640, 620],
};

function drawItemBox(ctx, x, y, size, time, seed) {
  const bob = Math.sin(time * 3 + seed) * size * 0.08;
  const cy = y - size * 0.85 + bob;
  const grad = ctx.createRadialGradient(x, cy, 2, x, cy, size * 0.95);
  grad.addColorStop(0, "rgba(125,211,252,0.75)");
  grad.addColorStop(1, "rgba(125,211,252,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, cy, size * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(Math.sin(time * 2.2 + seed) * 0.16);
  const boxGrad = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  boxGrad.addColorStop(0, "#a5f3fc");
  boxGrad.addColorStop(0.5, "#38bdf8");
  boxGrad.addColorStop(1, "#2563eb");
  ctx.fillStyle = boxGrad;
  const r = size * 0.18;
  ctx.beginPath();
  ctx.moveTo(-size / 2 + r, -size / 2);
  ctx.arcTo(size / 2, -size / 2, size / 2, size / 2, r);
  ctx.arcTo(size / 2, size / 2, -size / 2, size / 2, r);
  ctx.arcTo(-size / 2, size / 2, -size / 2, -size / 2, r);
  ctx.arcTo(-size / 2, -size / 2, size / 2, -size / 2, r);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = Math.max(1.5, size * 0.045);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 ${Math.round(size * 0.72)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", 0, size * 0.04);
  ctx.restore();
}

function drawBerry(ctx, x, y, size, time, seed) {
  const bob = Math.sin(time * 3.4 + seed * 2) * size * 0.1;
  const cy = y - size * 0.55 + bob;
  const grad = ctx.createRadialGradient(x - size * 0.2, cy - size * 0.2, 1, x, cy, size * 0.62);
  grad.addColorStop(0, "#f5d0fe");
  grad.addColorStop(0.55, "#c026d3");
  grad.addColorStop(1, "#701a75");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, cy, size * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4ade80";
  ctx.beginPath();
  ctx.ellipse(x + size * 0.12, cy - size * 0.52, size * 0.24, size * 0.1, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.arc(x - size * 0.18, cy - size * 0.2, size * 0.11, 0, Math.PI * 2); ctx.fill();
}

// Main world render. game: {track, player, karts, projectiles, slicks,
// time, skyOffset, cameraShake}
export function renderWorld(ctx, game) {
  const { track, player } = game;
  const def = track.def;
  drawSky(ctx, def, game.skyOffset, game.time);
  ctx.fillStyle = def.groundA;
  ctx.fillRect(0, VIEW_H * 0.64, VIEW_W, VIEW_H * 0.36);

  // Camera sits PLAYER_Z behind the kart, so rivals alongside the player
  // render at the same scale as the player's own kart.
  const cameraProgress = player.progress - PLAYER_Z;
  const position = ((cameraProgress % track.trackLength) + track.trackLength) % track.trackLength;
  const baseSegment = findSegment(track, position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSegment = findSegment(track, player.progress + PLAYER_Z);
  const playerPct = ((player.progress + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPct;
  const maxY = VIEW_H;
  let x = 0;
  let dx = -(baseSegment.curve * basePct);
  const shakeY = game.cameraShake ? Math.sin(game.time * 55) * game.cameraShake : 0;

  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.total];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * (FOG_DENSITY / 5);
    seg.clip = maxY;
    const camZ = position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, player.offset * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, player.offset * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx;
    dx += seg.curve;
    seg._camX = player.offset * ROAD_W - x;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      continue;
    }
    drawn.push(seg);
    const alt = seg.alt;
    const r1 = seg.p1.screen.w / 11, r2 = seg.p2.screen.w / 11;
    const l1 = seg.p1.screen.w / 34, l2 = seg.p2.screen.w / 34;
    // Ground band
    ctx.fillStyle = alt ? def.groundA : def.groundB;
    ctx.fillRect(0, seg.p2.screen.y + shakeY, VIEW_W, seg.p1.screen.y - seg.p2.screen.y);
    // Shortcut lane on the right shoulder
    if (seg.shortcut) {
      polygon(ctx,
        seg.p1.screen.x + seg.p1.screen.w * 1.02, seg.p1.screen.y + shakeY,
        seg.p1.screen.x + seg.p1.screen.w * 1.8, seg.p1.screen.y + shakeY,
        seg.p2.screen.x + seg.p2.screen.w * 1.8, seg.p2.screen.y + shakeY,
        seg.p2.screen.x + seg.p2.screen.w * 1.02, seg.p2.screen.y + shakeY,
        alt ? "#14b8a6" : "#0d9488");
      if (seg.index % 4 === 0) {
        const cx = seg.p1.screen.x + seg.p1.screen.w * 1.41;
        const cy = seg.p1.screen.y + shakeY;
        const s = Math.max(3, seg.p1.screen.w * 0.09);
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath();
        ctx.moveTo(cx - s, cy); ctx.lineTo(cx, cy - s * 0.7); ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx + s * 0.55, cy); ctx.lineTo(cx, cy - s * 0.32); ctx.lineTo(cx - s * 0.55, cy);
        ctx.closePath(); ctx.fill();
      }
    }
    // Rumble strips then road
    polygon(ctx, seg.p1.screen.x - seg.p1.screen.w - r1, seg.p1.screen.y + shakeY,
      seg.p1.screen.x + seg.p1.screen.w + r1, seg.p1.screen.y + shakeY,
      seg.p2.screen.x + seg.p2.screen.w + r2, seg.p2.screen.y + shakeY,
      seg.p2.screen.x - seg.p2.screen.w - r2, seg.p2.screen.y + shakeY,
      alt ? def.rumbleA : def.rumbleB);
    polygon(ctx, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y + shakeY,
      seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y + shakeY,
      seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y + shakeY,
      seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y + shakeY,
      alt ? def.roadA : def.roadB);
    // Chequered start/finish line
    if (seg.index < 2) {
      const cols = 10;
      for (let c = 0; c < cols; c++) {
        if ((c + seg.index) % 2 === 0) continue;
        const t0 = c / cols * 2 - 1, t1 = (c + 1) / cols * 2 - 1;
        polygon(ctx,
          seg.p1.screen.x + seg.p1.screen.w * t0, seg.p1.screen.y + shakeY,
          seg.p1.screen.x + seg.p1.screen.w * t1, seg.p1.screen.y + shakeY,
          seg.p2.screen.x + seg.p2.screen.w * t1, seg.p2.screen.y + shakeY,
          seg.p2.screen.x + seg.p2.screen.w * t0, seg.p2.screen.y + shakeY,
          "#f8fafc");
      }
    } else if (alt) {
      for (const laneOff of [-0.34, 0.34]) {
        polygon(ctx,
          seg.p1.screen.x + seg.p1.screen.w * laneOff - l1, seg.p1.screen.y + shakeY,
          seg.p1.screen.x + seg.p1.screen.w * laneOff + l1, seg.p1.screen.y + shakeY,
          seg.p2.screen.x + seg.p2.screen.w * laneOff + l2, seg.p2.screen.y + shakeY,
          seg.p2.screen.x + seg.p2.screen.w * laneOff - l2, seg.p2.screen.y + shakeY,
          def.lane);
      }
    }
    if (seg.fog > 0.02) {
      ctx.globalAlpha = clamp(seg.fog, 0, 0.92);
      ctx.fillStyle = def.fog;
      ctx.fillRect(0, seg.p2.screen.y + shakeY, VIEW_W, seg.p1.screen.y - seg.p2.screen.y + 1);
      ctx.globalAlpha = 1;
    }
  }

  // Sprites, pickups and rival karts, far to near.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    // Anything closer than the player's kart plane is behind the kart:
    // drawing it would explode across the screen.
    if (seg.p1.camera.z < PLAYER_Z * 0.62) continue;
    const scale = seg.p1.screen.scale;
    const spriteScale = scale * VIEW_W / 2;
    for (const sprite of seg.sprites) {
      const [worldW, worldH] = SPRITE_SIZE[sprite.type] || [400, 600];
      const destW = worldW * spriteScale * (sprite.scale || 1);
      if (destW < 3) continue;
      const destH = worldH * spriteScale * (sprite.scale || 1);
      const destX = seg.p1.screen.x + spriteScale * sprite.offset * ROAD_W;
      const destY = seg.p1.screen.y + shakeY;
      if (destX < -destW || destX > VIEW_W + destW) continue;
      SPRITE_DRAW[sprite.type]?.(ctx, destX, destY, destW, destH, sprite.flip, game.time);
    }
    for (const box of seg.itemBoxes) {
      if (game.time < box.takenUntil) continue;
      const size = Math.min(118, 248 * spriteScale);
      if (size < 4) continue;
      const bx = seg.p1.screen.x + spriteScale * box.offset * ROAD_W;
      drawItemBox(ctx, bx, seg.p1.screen.y + shakeY, size, game.time, seg.index);
    }
    for (const berry of seg.berries) {
      if (berry.taken) continue;
      const size = Math.min(76, 170 * spriteScale);
      if (size < 3) continue;
      const bx = seg.p1.screen.x + spriteScale * berry.offset * ROAD_W;
      drawBerry(ctx, bx, seg.p1.screen.y + shakeY, size, game.time, seg.index);
    }
    // Honey slicks sitting on this segment
    for (const slick of game.slicks) {
      if (findSegment(track, slick.progress) !== seg) continue;
      const sx = seg.p1.screen.x + spriteScale * slick.offset * ROAD_W;
      const sw = 560 * spriteScale;
      ctx.fillStyle = "rgba(217,119,6,0.92)";
      ctx.beginPath();
      ctx.ellipse(sx, seg.p1.screen.y + shakeY, sw / 2, sw * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(253,224,171,0.8)";
      ctx.beginPath();
      ctx.ellipse(sx - sw * 0.14, seg.p1.screen.y + shakeY - sw * 0.03, sw * 0.16, sw * 0.045, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Soap Star projectiles
    for (const proj of game.projectiles) {
      if (findSegment(track, proj.progress) !== seg) continue;
      const px = seg.p1.screen.x + spriteScale * proj.offset * ROAD_W;
      const size = 300 * spriteScale;
      const py = seg.p1.screen.y + shakeY - size * 0.7;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(game.time * 9);
      ctx.fillStyle = "#fde047";
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = Math.max(1.5, size * 0.05);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? size * 0.55 : size * 0.26;
        const a = i / 10 * Math.PI * 2 - Math.PI / 2;
        const vx = Math.cos(a) * r, vy = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Rival karts on this segment
    for (const kart of game.karts) {
      if (kart.isPlayer) continue;
      const kartSeg = findSegment(track, kart.progress);
      if (kartSeg !== seg) continue;
      const relZ = kart.progress - player.progress;
      if (relZ < -SEG_LEN * 0.5) continue;
      const kartW = 640 * spriteScale;
      if (kartW < 6 || kartW > 470) continue;
      const kx = seg.p1.screen.x + spriteScale * kart.offset * ROAD_W;
      const ky = seg.p1.screen.y + shakeY;
      drawKart(ctx, kx, ky, kartW, kart.racer, {
        yaw: kart.yawVisual, steer: kart.steerVisual,
        spin: kart.spinTime > 0 ? kart.spinAngle : 0,
        boost: kart.boostTime > 0 ? 1 : 0,
        shield: kart.shield, magnet: kart.magnetTime > 0,
        number: kart.slot + 1, name: kart.racer.name,
        flameSeed: game.time,
      });
    }
  }
  return { playerSegment, playerY };
}

// The player's own kart, big in the foreground with speed lean and bounce.
export function renderPlayerKart(ctx, game) {
  const player = game.player;
  const speedPct = player.speed / (SEG_LEN * 62);
  const kartW = 302 + speedPct * 22;
  const x = VIEW_W / 2 - player.yawVisual * 46;
  const y = VIEW_H - 26 + (player.bounce || 0) + Math.sin(game.time * 26) * speedPct * 1.6;
  drawKart(ctx, x, y, kartW, player.racer, {
    yaw: player.yawVisual, steer: player.steerVisual,
    spin: player.spinTime > 0 ? player.spinAngle : 0,
    boost: player.boostTime > 0 ? 1 : 0,
    shield: player.shield, magnet: player.magnetTime > 0,
    driftTier: player.driftTier, number: player.slot + 1,
    flameSeed: game.time,
  });
  // Speed lines when boosting
  if (player.boostTime > 0) {
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const ly = 90 + ((i * 97 + game.time * 900) % 520);
      const lx = VIEW_W / 2 + side * (330 + (i * 53) % 260);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + side * 26, ly + 64);
      ctx.stroke();
    }
  }
}

export { increase };
