// track.js — the Neon Orchard circuit: a closed spline through orchard rows,
// a lantern hairpin and a cliff-edge sweeper above the sea. Owns the racing
// line, checkpoints, item-box spots, the dirt shortcut and all scenery data.
export const WORLD = { w: 2600, h: 1750 };
export const TRACK_HALF = 96; // half the asphalt width, world units
export const TOTAL_LAPS = 3;

// Control points, start/finish on the grandstand straight (bottom).
const CONTROL = [
  [640, 1400], [1180, 1460], [1720, 1400], [2120, 1180], [2300, 800],
  [2140, 430], [1720, 300], [1380, 470], [1080, 330], [720, 300],
  [420, 520], [330, 900], [420, 1220],
];

// Dirt shortcut cutting the lantern hairpin (top centre): shorter, looser.
export const SHORTCUT = { a: [1500, 360], b: [1180, 345], half: 52 };

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const SAMPLES_PER_SEG = 56;
export const CENTERLINE = [];
for (let i = 0; i < CONTROL.length; i++) {
  const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
  const p1 = CONTROL[i], p2 = CONTROL[(i + 1) % CONTROL.length];
  const p3 = CONTROL[(i + 2) % CONTROL.length];
  for (let j = 0; j < SAMPLES_PER_SEG; j++) {
    const [x, y] = catmull(p0, p1, p2, p3, j / SAMPLES_PER_SEG);
    CENTERLINE.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, s: 0 });
  }
}
export const N = CENTERLINE.length;
let length = 0;
for (let i = 0; i < N; i++) {
  const a = CENTERLINE[i], b = CENTERLINE[(i + 1) % N];
  a.s = length;
  length += Math.hypot(b.x - a.x, b.y - a.y);
  const p = CENTERLINE[(i - 1 + N) % N];
  const dx = b.x - p.x, dy = b.y - p.y, m = Math.hypot(dx, dy) || 1;
  a.tx = dx / m; a.ty = dy / m; a.nx = -a.ty; a.ny = a.tx;
}
export const TRACK_LENGTH = length;

/** Point at arc-distance s (wraps), offset sideways by lane. */
export function pointAt(s, lane = 0) {
  const wrapped = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  // binary search the sample table
  let lo = 0, hi = N - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (CENTERLINE[mid].s <= wrapped) lo = mid; else hi = mid - 1; }
  const a = CENTERLINE[lo], b = CENTERLINE[(lo + 1) % N];
  const segLen = ((b.s - a.s) + TRACK_LENGTH) % TRACK_LENGTH || 1;
  const t = Math.min(1, (wrapped - a.s) / segLen);
  return {
    x: a.x + (b.x - a.x) * t + a.nx * lane,
    y: a.y + (b.y - a.y) * t + a.ny * lane,
    angle: Math.atan2(a.ty, a.tx), index: lo,
  };
}

/** Nearest centreline sample near a hint index (windowed, so parallel
 *  straights never steal a kart's progress). Returns index + distance. */
export function nearestOnTrack(x, y, hint = 0, window = 90) {
  let best = hint, bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = ((hint + k) % N + N) % N;
    const p = CENTERLINE[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD), s: CENTERLINE[best].s };
}

export function distToSegment(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}

/** Surface under a point: 'asphalt' | 'kerb' | 'dirt' | 'grass'. */
export function surfaceAt(x, y, hint) {
  if (distToSegment(x, y, SHORTCUT.a, SHORTCUT.b) < SHORTCUT.half) return 'dirt';
  const { dist } = nearestOnTrack(x, y, hint);
  if (dist <= TRACK_HALF) return 'asphalt';
  if (dist <= TRACK_HALF + 24) return 'kerb';
  return 'grass';
}

// Checkpoint fractions of a lap; all must be passed in order before the
// start line counts, so cutting across the infield never fakes a lap.
export const CHECKPOINTS = [0.25, 0.5, 0.75];

// Item-box rows: fraction of lap + lane offsets. First row is in sight of
// the grid so the opening straight already teaches pickups.
export const ITEM_ROWS = [
  { at: 0.045, lanes: [-52, 0, 52] },
  { at: 0.19, lanes: [-52, 52] },
  { at: 0.34, lanes: [-52, 0, 52] },
  { at: 0.5, lanes: [-52, 52] },
  { at: 0.66, lanes: [-52, 0, 52] },
  { at: 0.82, lanes: [-52, 52] },
  { at: 0.94, lanes: [-52, 0, 52] },
];

// Deterministic scenery (seeded, so every load paints the same orchard).
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export const TREES = [], LANTERNS = [], HOUSES = [], ROCKS = [];
{
  const rand = rng(20261222);
  for (let i = 0; i < 900 && TREES.length < 240; i++) {
    const x = 60 + rand() * (WORLD.w - 120), y = 60 + rand() * (WORLD.h - 120);
    if (nearestOnTrack(x, y, Math.floor(rand() * N), N).dist < TRACK_HALF + 70) continue;
    if (distToSegment(x, y, SHORTCUT.a, SHORTCUT.b) < 95) continue;
    if (x > 2240 && y > 900) continue; // keep the sea clear
    if (x > 300 && x < 980 && y > 1490) continue; // keep the grandstand clear
    TREES.push({ x, y, r: 26 + rand() * 30, hue: rand(), fruit: rand() });
  }
  for (let i = 0; i < N; i += 18) {
    const p = CENTERLINE[i], side = (i / 18) % 2 === 0 ? 1 : -1;
    LANTERNS.push({ x: p.x + p.nx * side * (TRACK_HALF + 34), y: p.y + p.ny * side * (TRACK_HALF + 34), warm: (i / 18) % 3 });
  }
  HOUSES.push(
    { x: 900, y: 760, w: 150, h: 96, roof: '#7c3aed' }, { x: 1500, y: 820, w: 170, h: 104, roof: '#db2777' },
    { x: 1150, y: 1080, w: 140, h: 90, roof: '#0ea5e9' }, { x: 640, y: 760, w: 120, h: 84, roof: '#f59e0b' },
  );
  for (let i = 0; i < 46; i++) ROCKS.push({ x: 2260 + rand() * 300, y: 950 + rand() * 720, r: 12 + rand() * 30 });
}
export const GRANDSTAND = { x: 640, y: 1585, w: 560, h: 92 };
