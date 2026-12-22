// Lantern Loop Grand Prix — shared constants, racer roster and item catalogue.
// Original names, colours and numbers invented for this game.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per rumble-strip alternation
export const ROAD_W = 2150;          // half-width of the road in world units
export const CAM_H = 1180;           // camera height above the road
export const CAM_DEPTH = 0.84;       // focal depth of the projection
export const DRAW_DIST = 190;        // segments drawn ahead of the player
export const FOG_DENSITY = 4.6;
export const PLAYER_Z = CAM_H * CAM_DEPTH;

export const MAX_SPEED = SEG_LEN * 62;        // 12,400 units/s flat out
export const ACCEL = MAX_SPEED / 4.6;
export const BRAKE = -MAX_SPEED / 1.15;
export const DECEL = -MAX_SPEED / 7.5;
export const OFFROAD_DECEL = -MAX_SPEED / 1.35;
export const OFFROAD_LIMIT = MAX_SPEED / 3.4;
export const CENTRIFUGAL = 0.31;
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (w1 + w2) * pct / 2;
  return Math.abs(x1 - x2) < half;
};
export const easeIn = (a, b, t) => a + (b - a) * t * t;
export const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export const increase = (start, inc, max) => {
  let r = start + inc;
  while (r >= max) r -= max;
  while (r < 0) r += max;
  return r;
};
export const formatTime = (t) => {
  if (!isFinite(t) || t == null) return "--:--.---";
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(3);
};
export const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || "th");

// The eight racers. The player picks one of the first four liveries;
// the rest fill the grid. skill = base pace, nerve = how late they brake.
export const RACERS = [
  { name: "YOU",    driver: "Pip",    body: "#ffcf3f", trim: "#e2543e", helmet: "#fff3d6", suit: "#2b6cb0", skill: 1.0,   nerve: 0.8 },
  { name: "MOMO",   driver: "Momo",   body: "#ff5d8f", trim: "#7c2d5e", helmet: "#ffe3ee", suit: "#553c9a", skill: 0.985, nerve: 0.9 },
  { name: "KOBALT", driver: "Kobalt", body: "#2f7fe0", trim: "#123a6e", helmet: "#dceeff", suit: "#1a365d", skill: 0.978, nerve: 0.75 },
  { name: "VERDE",  driver: "Verde",  body: "#35c26e", trim: "#14532d", helmet: "#e2ffe9", suit: "#276749", skill: 0.972, nerve: 0.7 },
  { name: "PLUM",   driver: "Plum",   body: "#9b5de5", trim: "#4a1d7a", helmet: "#f1e4ff", suit: "#44337a", skill: 0.966, nerve: 0.85 },
  { name: "EMBER",  driver: "Ember",  body: "#f97316", trim: "#7c2d12", helmet: "#ffedd5", suit: "#9c4221", skill: 0.959, nerve: 0.95 },
  { name: "MINT",   driver: "Mint",   body: "#2dd4bf", trim: "#0f766e", helmet: "#ccfbf1", suit: "#115e59", skill: 0.952, nerve: 0.65 },
  { name: "COCOA",  driver: "Cocoa",  body: "#b07d4f", trim: "#5b3a1e", helmet: "#fdeeda", suit: "#744210", skill: 0.945, nerve: 0.6 },
];

export const PLAYER_LIVERIES = [
  { label: "Sunbeam", body: "#ffcf3f", trim: "#e2543e", helmet: "#fff3d6", suit: "#2b6cb0" },
  { label: "Coral",   body: "#ff6b5e", trim: "#8c2b1d", helmet: "#ffe8e2", suit: "#285e61" },
  { label: "Lagoon",  body: "#22b8cf", trim: "#0b5563", helmet: "#e0fbff", suit: "#364fc7" },
  { label: "Orchid",  body: "#e599f7", trim: "#862e9c", helmet: "#f8f0fc", suit: "#5f3dc4" },
];

// Items. `read` is the one-line tell shown in the HUD slot so a player
// knows what is coming before it hits. Weights shift with race position:
// leaders draw defence, tail-enders draw comebacks.
export const ITEMS = {
  pepper: {
    id: "pepper", name: "Pepper Comet", icon: "🌶", colour: "#ff7847",
    read: "Boost! E to fire", frontWeight: 26, backWeight: 22,
  },
  triple: {
    id: "triple", name: "Triple Pepper", icon: "🌶🌶🌶", colour: "#ff9f43",
    read: "Three boosts queued", frontWeight: 4, backWeight: 16,
  },
  bubble: {
    id: "bubble", name: "Bubble Dome", icon: "🫧", colour: "#7dd3fc",
    read: "Blocks one hit", frontWeight: 30, backWeight: 12,
  },
  soap: {
    id: "soap", name: "Soap Star", icon: "⭐", colour: "#fde047",
    read: "Spins the kart ahead", frontWeight: 14, backWeight: 20,
  },
  honey: {
    id: "honey", name: "Honey Slick", icon: "🍯", colour: "#f59e0b",
    read: "Drop it behind you", frontWeight: 22, backWeight: 6,
  },
  magnet: {
    id: "magnet", name: "Moon Magnet", icon: "🧲", colour: "#c084fc",
    read: "Comeback pull + boost", frontWeight: 0, backWeight: 24,
  },
};

export const CONTROLS_TEXT = [
  ["Steer", "← →  or  A / D  (or hold mouse)"],
  ["Accelerate / Brake", "↑ ↓  or  W / S"],
  ["Drift (charge mini-turbo)", "Hold SHIFT while steering"],
  ["Use item", "E  or  SPACE  or click the slot"],
  ["Pause / Mute", "P  /  M"],
];

export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
