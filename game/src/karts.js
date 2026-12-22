// karts.js — kart physics (grip, drift, off-track drag), AI drivers that
// follow the racing line with mild rubber-banding, lap/checkpoint progress
// and kart-to-kart collisions.
import { CENTERLINE, CHECKPOINTS, N, TRACK_HALF, TRACK_LENGTH, TOTAL_LAPS, nearestOnTrack, pointAt, surfaceAt } from './track.js';

export const DRIVERS = [
  { name: 'YOU', color: '#f43f5e', dark: '#881337', skill: 1 },
  { name: 'Mira', color: '#38bdf8', dark: '#075985', skill: 0.985 },
  { name: 'Juno', color: '#facc15', dark: '#854d0e', skill: 0.975 },
  { name: 'Piko', color: '#4ade80', dark: '#166534', skill: 0.965 },
  { name: 'Sable', color: '#a78bfa', dark: '#5b21b6', skill: 0.955 },
  { name: 'Rocco', color: '#fb923c', dark: '#9a3412', skill: 0.945 },
  { name: 'Wren', color: '#2dd4bf', dark: '#115e59', skill: 0.935 },
  { name: 'Otto', color: '#f472b6', dark: '#9d174d', skill: 0.925 },
];

export function makeKart(i) {
  const d = DRIVERS[i];
  return {
    i, name: d.name, color: d.color, dark: d.dark, skill: d.skill, isPlayer: i === 0,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, steerVis: 0,
    lap: 1, checkpoint: 0, progress: 0, indexHint: 0, s: 0, dist: 0, surface: 'asphalt',
    item: null, roulette: 0, boost: 0, shield: 0, spin: 0, driftCharge: 0, drifting: false,
    lane: (i % 3 - 1) * 42, laneTimer: 2 + i, finished: false, finishTime: 0,
    lapStart: 0, bestLap: 0, place: i + 1, sparks: [],
  };
}

/** Place all 8 karts on the starting grid behind the start/finish line. */
export function placeOnGrid(karts) {
  karts.forEach((k, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const p = pointAt(-46 - row * 58, col === 0 ? -46 : 46);
    k.x = p.x; k.y = p.y; k.angle = p.angle; k.vx = k.vy = 0;
    k.lap = 1; k.checkpoint = 0; k.progress = -46 - row * 58; k.indexHint = p.index;
    k.s = TRACK_LENGTH - 46 - row * 58; k.item = null; k.boost = k.shield = k.spin = 0;
    k.finished = false; k.finishTime = 0; k.bestLap = 0; k.lapStart = 0; k.place = i + 1;
  });
}

const MAX_SPEED = 330, BOOST_SPEED = 445, ACCEL = 285;
export function forwardSpeed(k) { return k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle); }

function stepPhysics(k, input, dt) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fwd = k.vx * fx + k.vy * fy;
  let lat = -k.vx * fy + k.vy * fx;
  const surfaceCap = k.surface === 'grass' ? 0.42 : k.surface === 'dirt' ? 0.78 : k.surface === 'kerb' ? 0.92 : 1;
  const top = (k.boost > 0 ? BOOST_SPEED : MAX_SPEED * (k.isPlayer ? 1 : k.skill)) * surfaceCap;
  if (k.spin > 0) { fwd *= Math.exp(-2.6 * dt); k.angle += dt * 9; }
  else {
    if (input.throttle > 0) fwd += ACCEL * input.throttle * dt * (fwd < top ? 1 : 0.25);
    if (input.throttle < 0) fwd += (fwd > 12 ? -560 : -240) * dt;
    const speedRatio = Math.min(1, Math.abs(fwd) / MAX_SPEED);
    const steerRate = 2.55 * (0.35 + 0.65 * speedRatio) * (input.drift ? 1.45 : 1);
    if (Math.abs(fwd) > 8) k.angle += input.steer * steerRate * dt * Math.sign(fwd);
    k.steerVis += (input.steer - k.steerVis) * Math.min(1, dt * 10);
    k.drifting = input.drift && Math.abs(fwd) > 140 && input.steer !== 0;
    if (k.drifting) k.driftCharge = Math.min(1.4, k.driftCharge + dt);
    else if (k.driftCharge > 0.55) { k.boost = Math.max(k.boost, 0.55 + k.driftCharge * 0.4); k.driftCharge = 0; }
    else k.driftCharge = Math.max(0, k.driftCharge - dt * 2);
  }
  // drag toward top speed; grip kills sideways slide (less while drifting)
  fwd -= fwd * (k.surface === 'grass' ? 0.9 : 0.22) * dt;
  if (fwd > top) fwd = Math.max(top, fwd - 420 * dt);
  fwd = Math.max(-150, fwd);
  lat *= Math.exp(-(k.drifting ? 2.1 : 9) * dt);
  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fwd - nfy * lat;
  k.vy = nfy * fwd + nfx * lat;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.boost = Math.max(0, k.boost - dt);
  k.shield = Math.max(0, k.shield - dt);
  k.spin = Math.max(0, k.spin - dt);
}

/** Soft orchard fence: keep karts within reach of the circuit. */
function applyFence(k) {
  if (k.surface === 'dirt') return;
  const limit = TRACK_HALF + 88;
  if (k.dist > limit) {
    const c = CENTERLINE[k.indexHint];
    const dx = k.x - c.x, dy = k.y - c.y, m = Math.hypot(dx, dy) || 1;
    k.x = c.x + (dx / m) * limit; k.y = c.y + (dy / m) * limit;
    const outward = (k.vx * dx + k.vy * dy) / m;
    if (outward > 0) { k.vx -= (dx / m) * outward * 1.4; k.vy -= (dy / m) * outward * 1.4; }
  }
}

function updateProgress(k, raceTime, events) {
  const near = nearestOnTrack(k.x, k.y, k.indexHint);
  k.indexHint = near.index; k.dist = near.dist;
  const prevS = k.s; k.s = near.s;
  k.surface = surfaceAt(k.x, k.y, k.indexHint);
  const frac = k.s / TRACK_LENGTH;
  if (k.checkpoint < CHECKPOINTS.length && frac > CHECKPOINTS[k.checkpoint] && frac < CHECKPOINTS[k.checkpoint] + 0.2) {
    k.checkpoint++;
  }
  // crossed start/finish forward with every checkpoint banked?
  if (prevS > TRACK_LENGTH * 0.9 && k.s < TRACK_LENGTH * 0.1 && k.checkpoint >= CHECKPOINTS.length && !k.finished) {
    const lapTime = raceTime - k.lapStart;
    if (k.lap >= 1 && lapTime > 5 && (!k.bestLap || lapTime < k.bestLap)) k.bestLap = lapTime;
    k.lap++; k.checkpoint = 0; k.lapStart = raceTime;
    if (k.lap > TOTAL_LAPS) { k.finished = true; k.finishTime = raceTime; events.push({ type: 'finish', kart: k }); }
    else events.push({ type: 'lap', kart: k, lap: k.lap });
  }
  // finished karts freeze ahead of the field, earlier finishers first
  k.progress = k.finished
    ? (TOTAL_LAPS + 2) * TRACK_LENGTH - k.finishTime
    : (Math.min(k.lap, TOTAL_LAPS) - 1) * TRACK_LENGTH + k.s;
}

function aiInput(k, player, dt) {
  k.laneTimer -= dt;
  if (k.laneTimer <= 0) { k.lane = (Math.random() * 2 - 1) * 52; k.laneTimer = 2.5 + Math.random() * 3; }
  const speed = Math.max(0, forwardSpeed(k));
  const target = pointAt(k.s + 130 + speed * 0.42, k.lane);
  let diff = Math.atan2(target.y - k.y, target.x - k.x) - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // brake for curvature ahead; rubber-band gently toward the player
  const ahead = CENTERLINE[(k.indexHint + 46) % N];
  const here = CENTERLINE[k.indexHint];
  const curve = Math.abs(Math.atan2(ahead.ty, ahead.tx) - Math.atan2(here.ty, here.tx));
  const gap = (player.progress - k.progress) / TRACK_LENGTH;
  const band = Math.max(0.93, Math.min(1.07, 1 + gap * 0.22));
  const want = Math.min(1, Math.max(0.45, 1.12 - curve * 1.5)) * band;
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: speed < MAX_SPEED * k.skill * want ? 1 : (curve > 0.85 && speed > 225 ? -0.4 : 0.25),
    drift: Math.abs(diff) > 0.62 && speed > 205,
  };
}

export function updateKarts(karts, playerInput, dt, raceTime, events) {
  const player = karts[0];
  for (const k of karts) {
    const input = k.isPlayer ? playerInput : aiInput(k, player, dt);
    stepPhysics(k, input, dt);
    updateProgress(k, raceTime, events);
    applyFence(k);
  }
  // kart-to-kart bumps: separate circles, bleed a little speed
  for (let a = 0; a < karts.length; a++) for (let b = a + 1; b < karts.length; b++) {
    const A = karts[a], B = karts[b];
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 40) {
      const push = (40 - d) / 2, ux = dx / d, uy = dy / d;
      A.x -= ux * push; A.y -= uy * push; B.x += ux * push; B.y += uy * push;
      A.vx -= ux * 26; A.vy -= uy * 26; B.vx += ux * 26; B.vy += uy * 26;
      if (A.isPlayer || B.isPlayer) events.push({ type: 'bump' });
    }
  }
  const order = [...karts].sort((p, q) => q.progress - p.progress);
  order.forEach((k, i) => { k.place = i + 1; });
  return order;
}
