// Three original circuits. Each is a list of straights, curves and hills
// that buildTrack() expands into road segments with scenery, item-box rows,
// moonberry lines and one glowing shortcut lane per lap.

import { SEG_LEN, RUMBLE, seededRandom, easeIn, easeInOut } from "./config.js";

export const TRACKS = [
  {
    id: "harbor",
    name: "Lantern Harbor",
    tagline: "Sunset quays, paper lanterns and a harbour shortcut ramp.",
    laps: 3,
    sky: ["#2b1055", "#7597de", "#ff9a76", "#ffd29d"],
    sun: "#fff2c4", sunY: 0.34, night: false,
    fog: "#f2a97e",
    groundA: "#3e7d5b", groundB: "#356e4f",
    roadA: "#4a4e69", roadB: "#43475f",
    rumbleA: "#f4f1de", rumbleB: "#e2543e",
    lane: "#ffe8a3",
    scenery: ["lantern", "palm", "crate", "lantern", "boat", "sign"],
    hills: "#5b4a8a", hillsFar: "#7a68b0",
    layout: [
      ["straight", 28, 0], ["curve", 42, 2.2, 14], ["straight", 18, 8],
      ["curve", 52, -3.4, -10], ["hill", 36, 22], ["curve", 44, 4.2, -16],
      ["straight", 24, 0], ["curve", 58, -2.4, 18], ["hill", 30, -20],
      ["curve", 40, 3.2, 6], ["straight", 20, -6], ["curve", 48, -4.6, 12],
      ["curve", 36, 2.0, -8], ["straight", 30, 0],
    ],
    shortcutAt: 0.46,
  },
  {
    id: "canyon",
    name: "Cactus Canyon",
    tagline: "Red rock switchbacks, dust devils and a dry-river cut-through.",
    laps: 3,
    sky: ["#7dd3fc", "#bae6fd", "#fef3c7", "#fde68a"],
    sun: "#fffbe6", sunY: 0.18, night: false,
    fog: "#f6d8a8",
    groundA: "#d9a05b", groundB: "#c98f4a",
    roadA: "#6b5d54", roadB: "#61534b",
    rumbleA: "#fef9ec", rumbleB: "#c2410c",
    lane: "#fff7d6",
    scenery: ["cactus", "rock", "cactus", "bones", "sign", "rock"],
    hills: "#b45309", hillsFar: "#d97706",
    layout: [
      ["straight", 24, 0], ["curve", 46, -3.8, 18], ["hill", 34, 26],
      ["curve", 54, 4.6, -14], ["straight", 16, 4], ["curve", 44, -2.6, -20],
      ["curve", 50, 3.4, 16], ["hill", 28, -24], ["straight", 26, 0],
      ["curve", 60, -4.8, 10], ["curve", 38, 2.4, -12], ["straight", 22, 6],
      ["curve", 42, -3.0, 0],
    ],
    shortcutAt: 0.62,
  },
  {
    id: "aurora",
    name: "Aurora Frostway",
    tagline: "Night ice, pine forest and ribbons of green sky-fire.",
    laps: 3,
    sky: ["#050816", "#0b1e3a", "#123a5e", "#1d5c63"],
    sun: "#e8fbff", sunY: 0.16, night: true,
    fog: "#9fc7d8",
    groundA: "#dbeafe", groundB: "#bfdbfe",
    roadA: "#334155", roadB: "#2c3a4f",
    rumbleA: "#f8fafc", rumbleB: "#38bdf8",
    lane: "#a5f3fc",
    scenery: ["pine", "pine", "snowman", "lantern", "rock", "sign"],
    hills: "#164e63", hillsFar: "#155e75",
    layout: [
      ["straight", 26, 0], ["curve", 48, 3.0, 12], ["hill", 32, 20],
      ["curve", 56, -4.4, -18], ["straight", 20, 0], ["curve", 42, 2.6, 22],
      ["curve", 52, -3.2, -12], ["hill", 30, -22], ["straight", 18, 8],
      ["curve", 46, 4.8, -6], ["curve", 40, -2.2, 14], ["straight", 28, 0],
    ],
    shortcutAt: 0.34,
  },
];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    itemBoxes: [],
    berries: [],
    shortcut: false,
    fog: 0,
    clip: 0,
    looped: false,
    alt: Math.floor(n / RUMBLE) % 2 === 0,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++)
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++)
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++)
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function addStraight(segments, num, y = 0) {
  const third = Math.max(1, Math.floor(num / 3));
  addRoad(segments, third, third, num - third * 2, 0, y);
}
function addCurve(segments, num, curve, y = 0) {
  const third = Math.max(1, Math.floor(num / 3));
  addRoad(segments, third, third, num - third * 2, curve, y);
}
function addHill(segments, num, y) {
  const third = Math.max(1, Math.floor(num / 3));
  addRoad(segments, third, third, num - third * 2, 0, y);
}

// Expand a track definition into a full circuit, then dress it:
// scenery on both verges, item-box rows, moonberry racing lines,
// start gantry markers and the shortcut lane.
export function buildTrack(def, seed = 7) {
  const rand = seededRandom(seed * 7919 + def.id.length * 131);
  const segments = [];
  for (const [kind, num, a, b] of def.layout) {
    // Layouts are authored in half-lengths; doubling gives ~22s laps
    // and a full three-lap race of a little over a minute.
    const n = num * 2;
    if (kind === "straight") addStraight(segments, n, a || 0);
    else if (kind === "curve") addCurve(segments, n, a, b || 0);
    else if (kind === "hill") addHill(segments, n, a);
  }
  // Close the loop smoothly back to y=0 at the start line.
  const drift = lastY(segments) / SEG_LEN;
  addRoad(segments, 12, 12, 12, 0, -drift);
  const total = segments.length;
  const trackLength = total * SEG_LEN;

  // Scenery: denser near the road, sparser far out, never on the shortcut side.
  const shortcutStart = Math.floor(total * def.shortcutAt);
  const shortcutEnd = shortcutStart + 78;
  for (let i = 0; i < total; i++) {
    const seg = segments[i];
    const inShortcut = i >= shortcutStart && i < shortcutEnd;
    if (inShortcut) seg.shortcut = true;
    if (i % 2 === 0) {
      const type = def.scenery[Math.floor(rand() * def.scenery.length)];
      seg.sprites.push({ type, offset: -(1.7 + rand() * 2.6), scale: 0.85 + rand() * 0.7, flip: rand() < 0.5 });
    }
    if (i % 3 === 1 && !inShortcut) {
      const type = def.scenery[Math.floor(rand() * def.scenery.length)];
      seg.sprites.push({ type, offset: 1.7 + rand() * 2.8, scale: 0.85 + rand() * 0.7, flip: rand() < 0.5 });
    }
    if (i % 17 === 0) seg.sprites.push({ type: "banner", offset: -1.45, scale: 1, flip: false });
    if (i % 17 === 8) seg.sprites.push({ type: "banner", offset: 1.45, scale: 1, flip: true });
  }
  // Grandstands and the start gantry around segment 0.
  for (let i = -6; i < 8; i += 2) {
    const seg = segments[(i + total) % total];
    seg.sprites.push({ type: "stand", offset: -3.2, scale: 1.1, flip: false });
    seg.sprites.push({ type: "stand", offset: 3.2, scale: 1.1, flip: true });
  }
  segments[2].sprites.push({ type: "gantry", offset: 0, scale: 1, flip: false });
  segments[shortcutStart].sprites.push({ type: "shortcutSign", offset: 1.5, scale: 1, flip: false });

  // Item-box rows: three boxes across the road, roughly every 34 segments,
  // never on the start straight so the grid launch stays clean.
  for (let i = 30; i < total - 10; i += 34) {
    for (const off of [-0.58, 0, 0.58]) {
      segments[i].itemBoxes.push({ offset: off, takenUntil: 0, id: i + ":" + off });
    }
  }
  // Moonberry lines hug the inside of curves — the racing line pays.
  for (let i = 16; i < total - 8; i += 23) {
    const curve = segments[i].curve;
    const base = curve > 0.4 ? -0.52 : curve < -0.4 ? 0.52 : (rand() < 0.5 ? -0.4 : 0.4);
    for (let k = 0; k < 5; k++) {
      segments[i + k].berries.push({ offset: base + Math.sin(k / 4 * Math.PI) * 0.12, taken: false, id: (i + k) + "b" });
    }
  }
  return { def, segments, total, trackLength, shortcutStart, shortcutEnd };
}

export function findSegment(track, z) {
  const n = track.total;
  const idx = ((Math.floor(z / SEG_LEN) % n) + n) % n;
  return track.segments[idx];
}

// Starting grid: two columns, staggered, pole position nearest the line.
// Slot 7 (back of the grid) is the player's — comebacks are the fun part.
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2 === 0 ? -0.42 : 0.42;
  return { progress: -(row * SEG_LEN * 3.2 + SEG_LEN * 2), offset: col };
}
