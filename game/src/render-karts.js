// Procedural kart art: every kart is drawn from vector shapes in its
// livery colours — body, spoiler, wheels, driver, helmet, exhaust flame,
// drift sparks and the Bubble Dome shield. No image assets anywhere.

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draw one kart centred at (x, groundY) with body width w.
// opts: yaw (-1..1 visual turn), steer, spin (radians), boost 0..1,
// shield, driftTier 0..2, magnet, flameSeed for flicker.
export function drawKart(ctx, x, groundY, w, racer, opts = {}) {
  const yaw = opts.yaw || 0;
  const spin = opts.spin || 0;
  const h = w * 0.62;
  ctx.save();
  ctx.translate(x, groundY);
  if (spin) {
    ctx.scale(Math.cos(spin), 1);
  }
  ctx.rotate(yaw * 0.06);

  // Ground shadow
  ctx.fillStyle = "rgba(10,10,30,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, w * 0.58, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  const skew = yaw * w * 0.1;
  const wheelW = w * 0.17, wheelH = h * 0.34;
  const rearY = -wheelH;
  // Rear wheels (big, chunky) and front wheels peeking out
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#191924";
    roundRectPath(ctx, side * w * 0.46 - wheelW / 2 + skew * 0.4, rearY, wheelW, wheelH, wheelW * 0.32);
    ctx.fill();
    ctx.fillStyle = "#3c3c4e";
    roundRectPath(ctx, side * w * 0.46 - wheelW * 0.28 + skew * 0.4, rearY + wheelH * 0.18, wheelW * 0.56, wheelH * 0.64, wheelW * 0.2);
    ctx.fill();
    ctx.fillStyle = racer.trim;
    ctx.beginPath();
    ctx.arc(side * w * 0.46 + skew * 0.4, rearY + wheelH * 0.5, wheelW * 0.16, 0, Math.PI * 2);
    ctx.fill();
    // front wheel
    ctx.fillStyle = "#191924";
    roundRectPath(ctx, side * w * 0.4 - wheelW * 0.36 + skew, -h * 0.52, wheelW * 0.72, wheelH * 0.72, wheelW * 0.24);
    ctx.fill();
  }

  // Exhaust flames behind the rear bumper (boost reads at a glance)
  if (opts.boost > 0) {
    const flick = 0.8 + 0.35 * Math.sin((opts.flameSeed || 0) * 47);
    for (const side of [-1, 1]) {
      const fx = side * w * 0.2 + skew * 0.3;
      const fy = -h * 0.2;
      const len = w * 0.42 * opts.boost * flick;
      const grad = ctx.createLinearGradient(fx, fy, fx, fy + len);
      grad.addColorStop(0, "rgba(255,255,230,0.95)");
      grad.addColorStop(0.35, "rgba(255,170,40,0.9)");
      grad.addColorStop(1, "rgba(255,60,20,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.055, fy);
      ctx.lineTo(fx + w * 0.055, fy);
      ctx.lineTo(fx, fy + len);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Drift sparks at the rear tyres: blue tier 1, orange tier 2
  if (opts.driftTier > 0) {
    ctx.fillStyle = opts.driftTier >= 2 ? "#ffb020" : "#4cc9ff";
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side * w * 0.5 + Math.sin(i * 12.9 + (opts.flameSeed || 0) * 30) * w * 0.09;
      const sy = -h * 0.06 - Math.abs(Math.cos(i * 7.3)) * h * 0.16;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, w * 0.016), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main body shell with a centre stripe
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.95, 0, -h * 0.1);
  bodyGrad.addColorStop(0, shade(racer.body, 42));
  bodyGrad.addColorStop(0.55, racer.body);
  bodyGrad.addColorStop(1, shade(racer.body, -46));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.44 + skew * 0.3, -h * 0.16);
  ctx.lineTo(-w * 0.4 + skew * 0.6, -h * 0.52);
  ctx.quadraticCurveTo(-w * 0.3 + skew, -h * 0.68, -w * 0.16 + skew, -h * 0.7);
  ctx.lineTo(w * 0.16 + skew, -h * 0.7);
  ctx.quadraticCurveTo(w * 0.3 + skew, -h * 0.68, w * 0.4 + skew * 0.6, -h * 0.52);
  ctx.lineTo(w * 0.44 + skew * 0.3, -h * 0.16);
  ctx.quadraticCurveTo(0, -h * 0.04, -w * 0.44 + skew * 0.3, -h * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(15,15,35,0.45)";
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.stroke();
  // Nose cone ahead of the driver
  ctx.fillStyle = shade(racer.body, 18);
  ctx.beginPath();
  ctx.moveTo(-w * 0.17 + skew, -h * 0.66);
  ctx.lineTo(w * 0.17 + skew, -h * 0.66);
  ctx.lineTo(w * 0.09 + skew * 1.25, -h * 0.92);
  ctx.lineTo(-w * 0.09 + skew * 1.25, -h * 0.92);
  ctx.closePath();
  ctx.fill();
  // Racing stripe
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-w * 0.055 + skew * 0.75, -h * 0.7, w * 0.11, h * 0.52);
  // Side pods
  for (const side of [-1, 1]) {
    ctx.fillStyle = shade(racer.trim, 8);
    roundRectPath(ctx, side * w * 0.4 - w * 0.07 + skew * 0.45, -h * 0.44, w * 0.14, h * 0.24, w * 0.05);
    ctx.fill();
  }
  // Rear bumper + number plate
  ctx.fillStyle = shade(racer.body, -30);
  roundRectPath(ctx, -w * 0.34 + skew * 0.3, -h * 0.3, w * 0.68, h * 0.17, w * 0.05);
  ctx.fill();
  if (w > 46) {
    ctx.fillStyle = "#fffdf4";
    roundRectPath(ctx, -w * 0.11 + skew * 0.3, -h * 0.285, w * 0.22, h * 0.14, w * 0.03);
    ctx.fill();
    ctx.fillStyle = "#23233a";
    ctx.font = `900 ${Math.round(h * 0.13)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(opts.number || ""), skew * 0.3, -h * 0.21);
  }
  // Exhaust pipes
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#8b93a7";
    ctx.beginPath();
    ctx.arc(side * w * 0.2 + skew * 0.3, -h * 0.2, w * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b2b3a";
    ctx.beginPath();
    ctx.arc(side * w * 0.2 + skew * 0.3, -h * 0.2, w * 0.026, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spoiler on two struts
  ctx.strokeStyle = shade(racer.trim, -24);
  ctx.lineWidth = Math.max(2, w * 0.035);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.24 + skew * 0.5, -h * 0.55);
    ctx.lineTo(side * w * 0.3 + skew * 0.55, -h * 0.94);
    ctx.stroke();
  }
  const wingGrad = ctx.createLinearGradient(0, -h * 1.06, 0, -h * 0.9);
  wingGrad.addColorStop(0, shade(racer.trim, 36));
  wingGrad.addColorStop(1, shade(racer.trim, -18));
  ctx.fillStyle = wingGrad;
  roundRectPath(ctx, -w * 0.48 + skew * 0.55, -h * 1.06, w * 0.96, h * 0.15, w * 0.05);
  ctx.fill();
  ctx.strokeStyle = "rgba(15,15,35,0.4)";
  ctx.lineWidth = Math.max(1, w * 0.01);
  ctx.stroke();

  // Driver: suit torso, arms to the wheel, helmet with visor and stripe
  const driverX = skew * 0.85;
  ctx.fillStyle = racer.suit;
  ctx.beginPath();
  ctx.moveTo(driverX - w * 0.17, -h * 0.62);
  ctx.quadraticCurveTo(driverX - w * 0.19, -h * 1.02, driverX - w * 0.09, -h * 1.08);
  ctx.lineTo(driverX + w * 0.09, -h * 1.08);
  ctx.quadraticCurveTo(driverX + w * 0.19, -h * 1.02, driverX + w * 0.17, -h * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = Math.max(2.5, w * 0.075);
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(driverX + side * w * 0.14, -h * 0.98);
    ctx.lineTo(driverX + side * w * 0.21 + (opts.steer || 0) * w * 0.03, -h * 0.78);
    ctx.stroke();
  }
  // Steering wheel
  ctx.strokeStyle = "#23233a";
  ctx.lineWidth = Math.max(2, w * 0.045);
  ctx.beginPath();
  ctx.ellipse(driverX + (opts.steer || 0) * w * 0.03, -h * 0.76, w * 0.115, h * 0.065, (opts.steer || 0) * 0.35, 0, Math.PI * 2);
  ctx.stroke();

  const helmetR = w * 0.142;
  const helmetY = -h * 1.24;
  const helmetGrad = ctx.createRadialGradient(driverX - helmetR * 0.35, helmetY - helmetR * 0.4, helmetR * 0.2, driverX, helmetY, helmetR * 1.25);
  helmetGrad.addColorStop(0, shade(racer.helmet, 24));
  helmetGrad.addColorStop(1, shade(racer.helmet, -34));
  ctx.fillStyle = helmetGrad;
  ctx.beginPath();
  ctx.arc(driverX, helmetY, helmetR, 0, Math.PI * 2);
  ctx.fill();
  // Helmet stripe + visor band (seen from behind: strap and shine)
  ctx.fillStyle = racer.trim;
  ctx.beginPath();
  ctx.arc(driverX, helmetY, helmetR, Math.PI * 1.18, Math.PI * 1.82);
  ctx.lineTo(driverX, helmetY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(driverX - helmetR * 0.42, helmetY - helmetR * 0.48, helmetR * 0.3, helmetR * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();

  // Bubble Dome shield
  if (opts.shield) {
    const pulse = 1 + Math.sin((opts.flameSeed || 0) * 6) * 0.02;
    ctx.strokeStyle = "rgba(125,211,252,0.9)";
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = "rgba(125,211,252,0.16)";
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.72, w * 0.66 * pulse, h * 0.95 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.ellipse(-w * 0.34, -h * 1.28, w * 0.13, h * 0.07, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Moon Magnet aura
  if (opts.magnet) {
    ctx.strokeStyle = "rgba(192,132,252,0.75)";
    ctx.lineWidth = Math.max(2, w * 0.018);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.7, w * (0.55 + i * 0.14), h * (0.8 + i * 0.16), 0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Name plate above rival karts so the pack reads by colour AND name
  if (opts.name && w > 54) {
    ctx.save();
    ctx.font = `800 ${Math.max(11, Math.round(w * 0.13))}px system-ui, sans-serif`;
    const tw = ctx.measureText(opts.name).width + 14;
    const ny = groundY - h * 1.72;
    ctx.fillStyle = "rgba(12,12,32,0.62)";
    roundRectPath(ctx, x - tw / 2, ny - 11, tw, 22, 11);
    ctx.fill();
    ctx.fillStyle = racer.body;
    ctx.beginPath();
    ctx.arc(x - tw / 2 + 11, ny, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.name, x - tw / 2 + 20, ny + 0.5);
    ctx.restore();
  }
}
