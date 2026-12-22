// items.js — item boxes on the circuit and the three original pickups:
// Chili Boost (burst of speed), Bubble Shield (blocks one hit) and
// Peel Slick (dropped behind you; spins whoever runs over it).
import { ITEM_ROWS, TRACK_LENGTH, pointAt } from './track.js';

export const ITEM_DEFS = {
  chili: { name: 'Chili Boost', icon: '🌶', color: '#ef4444' },
  bubble: { name: 'Bubble Shield', icon: '🫧', color: '#38bdf8' },
  peel: { name: 'Peel Slick', icon: '🍌', color: '#facc15' },
};

export function makeItemBoxes() {
  const boxes = [];
  for (const row of ITEM_ROWS) for (const lane of row.lanes) {
    const p = pointAt(row.at * TRACK_LENGTH, lane);
    boxes.push({ x: p.x, y: p.y, respawn: 0, phase: Math.random() * Math.PI * 2 });
  }
  return boxes;
}

/** Comeback-weighted draw: trailing karts see more boosts. */
export function rollItem(place) {
  const boostWeight = 0.22 + (place - 1) * 0.07;
  const r = Math.random();
  if (r < boostWeight) return 'chili';
  if (r < boostWeight + 0.38) return 'bubble';
  return 'peel';
}

export function useItem(kart, peels, events) {
  if (!kart.item || kart.roulette > 0 || kart.spin > 0) return false;
  const item = kart.item; kart.item = null;
  if (item === 'chili') kart.boost = Math.max(kart.boost, 1.7);
  else if (item === 'bubble') kart.shield = 14;
  else if (item === 'peel') {
    peels.push({ x: kart.x - Math.cos(kart.angle) * 42, y: kart.y - Math.sin(kart.angle) * 42, age: 0, owner: kart.i });
  }
  events.push({ type: 'useItem', kart, item });
  return true;
}

export function updateItems(boxes, peels, karts, dt, events) {
  for (const box of boxes) {
    box.respawn = Math.max(0, box.respawn - dt);
    if (box.respawn > 0) continue;
    for (const k of karts) {
      if (k.item || k.roulette > 0 || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 38) {
        box.respawn = 6; k.roulette = 0.75;
        events.push({ type: 'pickup', kart: k });
        break;
      }
    }
  }
  for (const k of karts) {
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) { k.item = rollItem(k.place); events.push({ type: 'itemReady', kart: k }); }
    }
    // AI spends items with a little showmanship delay
    if (!k.isPlayer && k.item && k.roulette <= 0 && Math.random() < dt * 0.55) useItem(k, peels, events);
  }
  for (let i = peels.length - 1; i >= 0; i--) {
    const peel = peels[i]; peel.age += dt;
    if (peel.age > 45) { peels.splice(i, 1); continue; }
    for (const k of karts) {
      if (k.spin > 0 || (peel.age < 1.2 && peel.owner === k.i)) continue;
      if (Math.hypot(k.x - peel.x, k.y - peel.y) < 30) {
        peels.splice(i, 1);
        if (k.shield > 0) { k.shield = 0; events.push({ type: 'shieldBlock', kart: k }); }
        else { k.spin = 1.15; events.push({ type: 'spin', kart: k }); }
        break;
      }
    }
  }
}
