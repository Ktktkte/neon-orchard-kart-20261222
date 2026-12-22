// main.js — race state machine for Neon Orchard Grand Prix: title menu,
// countdown on the grid, 3-lap race with items and drift, finish standings.
// Also holds the deterministic ?shot= scenes used for screenshots.
import { TRACK_LENGTH, pointAt } from './track.js';
import { DRIVERS, forwardSpeed, makeKart, placeOnGrid, updateKarts } from './karts.js';
import { makeItemBoxes, updateItems, useItem } from './items.js';
import { drawHUD, drawMenu, drawPause, drawScene, drawStandings, inRect, ui } from './render.js';
import { attachInput, keys, mouse, takeClick, takePressed } from './input.js';
import { ensureAudio, setEngine, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(1.6, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();
attachInput(canvas);

const state = {
  phase: 'menu', // menu | countdown | race | paused | finish
  karts: DRIVERS.map((_, i) => makeKart(i)),
  boxes: makeItemBoxes(), peels: [], particles: [], order: [],
  camera: { x: 760, y: 1330, zoom: 0.62 },
  countdown: 0, raceTime: 0, t: 0, banner: '', bannerUntil: 0, lastCount: 4, muted: false,
};
state.order = [...state.karts];
placeOnGrid(state.karts);

function banner(msg, secs = 1.9) { state.banner = msg; state.bannerUntil = state.t + secs; }
function burst(x, y, color, n = 16, speed = 190) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2.5 + Math.random() * 4, color, life: 0.7, maxLife: 0.7 });
  }
}
function confetti(x, y) {
  const colors = ['#f43f5e', '#facc15', '#38bdf8', '#4ade80', '#a78bfa', '#fb923c'];
  for (let i = 0; i < 130; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 520, y: y - 160 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 130,
      r: 3 + Math.random() * 5, color: colors[i % 6], life: 2.6, maxLife: 2.6,
    });
  }
}

function startRace() {
  ensureAudio();
  placeOnGrid(state.karts);
  state.boxes = makeItemBoxes(); state.peels = []; state.particles = [];
  state.raceTime = 0; state.countdown = 3.4; state.lastCount = 4;
  state.phase = 'countdown'; state.order = [...state.karts];
  status.textContent = 'Race starting. Three laps, eight karts.';
}
function playerInput() {
  return {
    steer: (keys.left ? -1 : 0) + (keys.right ? 1 : 0),
    throttle: (keys.up ? 1 : 0) + (keys.down ? -1 : 0),
    drift: keys.drift,
  };
}
function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'pickup' && e.kart.isPlayer) { sfx.pickup(); burst(e.kart.x, e.kart.y, '#fde047', 14); }
    if (e.type === 'itemReady' && e.kart.isPlayer) sfx.itemReady();
    if (e.type === 'useItem' && e.kart.isPlayer) {
      if (e.item === 'chili') { sfx.boost(); banner('🌶 CHILI BOOST!', 1.1); }
      if (e.item === 'bubble') sfx.shield();
      if (e.item === 'peel') sfx.peelDrop();
    }
    if (e.type === 'spin') { if (e.kart.isPlayer) { sfx.spin(); banner('PEEL SLICK! 🍌', 1.2); } burst(e.kart.x, e.kart.y, '#fde047', 18); }
    if (e.type === 'shieldBlock' && e.kart.isPlayer) { sfx.shield(); banner('🫧 SHIELD BLOCKED IT!', 1.2); }
    if (e.type === 'bump') sfx.bump();
    if (e.type === 'lap' && e.kart.isPlayer) {
      sfx.lap();
      banner(e.lap === 3 ? '🏁 FINAL LAP!' : `LAP ${e.lap} / 3`);
      status.textContent = `Lap ${e.lap} of 3, position ${e.kart.place} of 8.`;
    }
    if (e.type === 'finish' && e.kart.isPlayer) {
      state.phase = 'finish'; sfx.finish();
      confetti(e.kart.x, e.kart.y);
      status.textContent = `Finished ${e.kart.place} of 8.`;
    }
  }
}
function updateCamera(dt) {
  const p = state.karts[0];
  let tx = p.x + p.vx * 0.32, ty = p.y + p.vy * 0.32, tz = 0.98 - Math.min(0.16, Math.abs(forwardSpeed(p)) / 3200);
  if (state.phase === 'menu') { tx = 760; ty = 1290; tz = Math.min(W / 1750, 0.66); }
  if (state.phase === 'countdown') { tx = 700; ty = 1345; tz = 0.8; }
  const k = Math.min(1, dt * 4.2);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
  state.camera.zoom += (tz - state.camera.zoom) * Math.min(1, dt * 2.4);
}
function update(dt) {
  state.t += dt;
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  // drift sparks + boost trail
  for (const kart of state.karts) {
    if (kart.drifting && Math.random() < 0.85) {
      state.particles.push({ x: kart.x - Math.cos(kart.angle) * 22, y: kart.y - Math.sin(kart.angle) * 22, vx: (Math.random() - 0.5) * 130, vy: (Math.random() - 0.5) * 130, r: 2.6, color: kart.driftCharge > 0.55 ? '#f97316' : '#38bdf8', life: 0.4, maxLife: 0.4 });
    }
    if (kart.boost > 0 && Math.random() < 0.7) {
      state.particles.push({ x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30, vx: -kart.vx * 0.25, vy: -kart.vy * 0.25, r: 4, color: '#fb923c', life: 0.35, maxLife: 0.35 });
    }
  }
  if (takePressed('mute')) state.muted = toggleMute();
  if (state.phase === 'menu') {
    if (takePressed('confirm')) startRace();
    if (takeClick()) {
      ensureAudio();
      for (const s of ui.swatches(W, H)) {
        if (Math.hypot(mouse.x - s.x, mouse.y - s.y) < s.r + 6) { state.karts[0].color = s.color; sfx.click(); }
      }
      if (inRect(mouse.x, mouse.y, ui.startButton(W, H))) { sfx.click(); startRace(); }
    }
  } else if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n < state.lastCount && n >= 1) { state.lastCount = n; sfx.countBeep(); }
    if (state.countdown <= 0) { state.phase = 'race'; sfx.goBeep(); banner('GO! 🏁', 1.2); }
  } else if (state.phase === 'race') {
    state.raceTime += dt;
    const events = [];
    if (takePressed('item')) useItem(state.karts[0], state.peels, events);
    if (takeClick() && inRect(mouse.x, mouse.y, ui.itemSlot(W, H))) useItem(state.karts[0], state.peels, events);
    state.order = updateKarts(state.karts, playerInput(), dt, state.raceTime, events);
    updateItems(state.boxes, state.peels, state.karts, dt, events);
    handleEvents(events);
    if (takePressed('pause')) state.phase = 'paused';
    if (takePressed('restart')) startRace();
  } else if (state.phase === 'paused') {
    if (takePressed('pause')) state.phase = 'race';
    if (takePressed('restart')) startRace();
  } else if (state.phase === 'finish') {
    // rivals keep rolling to the line behind the standings
    const events = [];
    state.order = updateKarts(state.karts, { steer: 0, throttle: 0.4, drift: false }, dt, state.raceTime, events);
    if (takePressed('restart') || takePressed('confirm')) startRace();
    if (takeClick() && inRect(mouse.x, mouse.y, ui.restartButton(W, H))) startRace();
  }
  setEngine(Math.min(1, Math.abs(forwardSpeed(state.karts[0])) / 480), state.phase === 'race');
  updateCamera(dt);
}
function draw() {
  drawScene(ctx, state, W, H);
  if (state.phase === 'menu') drawMenu(ctx, state, W, H);
  else {
    drawHUD(ctx, state, W, H);
    if (state.phase === 'paused') drawPause(ctx, W, H);
    if (state.phase === 'finish') {
      const place = state.karts[0].place;
      drawStandings(ctx, state, W, H, place === 1 ? '🏆 YOU WIN!' : `FINISH — ${place}${['st', 'nd', 'rd'][place - 1] || 'th'} PLACE`);
    }
  }
}

// ----- deterministic screenshot scenes (?shot=grid|race|final|finish) -----
function placeKart(k, s, lane, speed = 0) {
  const p = pointAt(s, lane);
  k.x = p.x; k.y = p.y; k.angle = p.angle; k.indexHint = p.index;
  k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
  k.s = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
}
function setupShot(name) {
  const P = state.karts[0];
  state.t = 12.4;
  if (name === 'grid') {
    state.phase = 'countdown'; state.countdown = 2.2; state.raceTime = 0;
    state.camera = { x: 700, y: 1310, zoom: 0.9 };
  } else if (name === 'race') {
    state.phase = 'race'; state.raceTime = 24.6;
    // mid-race pack approaching an item row, player drifting with a chili held
    const base = 0.605 * TRACK_LENGTH;
    const spots = [[0, -34], [175, 40], [92, -58], [-105, 46], [-195, -20], [-290, 30], [-385, -46], [-480, 20]];
    state.karts.forEach((k, i) => { placeKart(k, base + spots[i][0], spots[i][1], 292); k.lap = 2; k.checkpoint = 1; k.progress = TRACK_LENGTH + base + spots[i][0]; });
    P.item = 'chili'; P.drifting = true; P.driftCharge = 0.95; P.angle += 0.34; P.bestLap = 18.4;
    state.karts[1].shield = 9; state.karts[3].boost = 1.2;
    state.peels = [{ x: P.x + 155, y: P.y + 84, age: 3, owner: 2 }];
    for (let i = 0; i < 26; i++) state.particles.push({ x: P.x - 24 - i * 3.4, y: P.y + 16 + Math.sin(i) * 9, vx: 0, vy: 0, r: 3.2, color: i % 2 ? '#f97316' : '#38bdf8', life: 0.4, maxLife: 0.4 });
    state.order = [...state.karts].sort((a, b) => b.progress - a.progress);
    state.order.forEach((k, i) => { k.place = i + 1; });
    banner('LAP 2 / 3', 99);
    state.camera = { x: P.x + 90, y: P.y - 30, zoom: 0.94 };
  } else if (name === 'final') {
    state.phase = 'race'; state.raceTime = 52.2;
    const base = 0.955 * TRACK_LENGTH; // final lap, finish line in sight
    const spots = [[0, -26], [-120, 44], [-215, -52], [-320, 18], [-430, -30], [-540, 52], [-650, -14], [-760, 34]];
    state.karts.forEach((k, i) => { placeKart(k, base + spots[i][0], spots[i][1], 318); k.lap = 3; k.checkpoint = 3; k.progress = 2 * TRACK_LENGTH + base + spots[i][0]; });
    P.item = 'bubble'; P.shield = 8; P.boost = 1.1; P.bestLap = 17.9;
    state.order = [...state.karts].sort((a, b) => b.progress - a.progress);
    state.order.forEach((k, i) => { k.place = i + 1; });
    banner('🏁 FINAL LAP!', 99);
    state.camera = { x: P.x + 150, y: P.y - 10, zoom: 0.9 };
  } else if (name === 'finish') {
    state.phase = 'finish'; state.raceTime = 56.4;
    const spots = [[26, -20], [-150, 46], [-265, -50], [-380, 16], [-500, -28], [-615, 50], [-730, -12], [-845, 32]];
    state.karts.forEach((k, i) => {
      placeKart(k, spots[i][0], spots[i][1], 300);
      k.lap = i === 0 ? 4 : 3; k.finished = i === 0; k.finishTime = i === 0 ? 56.4 : 0;
      k.progress = 3 * TRACK_LENGTH + spots[i][0]; k.bestLap = 17.9;
    });
    P.boost = 0.8;
    state.order = [...state.karts];
    state.order.forEach((k, i) => { k.place = i + 1; });
    confetti(P.x, P.y);
    state.camera = { x: P.x + 60, y: P.y, zoom: 0.88 };
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  setupShot(shot);
  draw();
  document.title = `shot:${shot} ready`;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    update(dt); draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
