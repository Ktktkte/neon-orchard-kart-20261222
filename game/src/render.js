// render.js — paints the dusk orchard circuit once to an offscreen canvas
// (asphalt, kerbs, grandstand, lanterns, sea cliff, blossom trees), then
// draws karts, item boxes, particles and the full HUD every frame.
import { CENTERLINE, GRANDSTAND, HOUSES, ITEM_ROWS, LANTERNS, ROCKS, SHORTCUT, TRACK_HALF, TRACK_LENGTH, TREES, WORLD, pointAt } from './track.js';
import { ITEM_DEFS } from './items.js';
import { forwardSpeed } from './karts.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const fmtTime = (t) => {
  if (!t && t !== 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, r = 14) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = 'rgba(24,12,44,0.87)'; ctx.fill();
  ctx.strokeStyle = 'rgba(244,114,182,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

// ---------- static world painting ----------
let worldCanvas = null;
export function paintWorld() {
  if (worldCanvas) return worldCanvas;
  const c = document.createElement('canvas'); c.width = WORLD.w; c.height = WORLD.h;
  const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  sky.addColorStop(0, '#2c5f4a'); sky.addColorStop(0.55, '#27584a'); sky.addColorStop(1, '#3b2d5c');
  x.fillStyle = sky; x.fillRect(0, 0, WORLD.w, WORLD.h);
  // orchard field patches + mowing stripes
  const patches = ['rgba(74,222,128,0.10)', 'rgba(250,204,21,0.08)', 'rgba(244,114,182,0.08)', 'rgba(56,189,248,0.07)'];
  for (let i = 0; i < 26; i++) {
    x.fillStyle = patches[i % 4];
    x.beginPath(); x.ellipse((i * 397) % WORLD.w, (i * 613) % WORLD.h, 240 + (i % 5) * 70, 130 + (i % 3) * 60, i, 0, 7); x.fill();
  }
  x.strokeStyle = 'rgba(255,255,255,0.045)'; x.lineWidth = 26;
  for (let i = -8; i < 30; i++) { x.beginPath(); x.moveTo(i * 130, 0); x.lineTo(i * 130 + 500, WORLD.h); x.stroke(); }
  // sea + cliff, bottom-right
  const sea = x.createLinearGradient(2150, 700, WORLD.w, WORLD.h);
  sea.addColorStop(0, '#0e7490'); sea.addColorStop(1, '#1e3a8a');
  x.fillStyle = sea; x.beginPath();
  x.moveTo(2380, 620); x.quadraticCurveTo(2260, 1050, 2400, 1400); x.quadraticCurveTo(2480, 1620, 2600, 1680);
  x.lineTo(2600, 1750); x.lineTo(2050, 1750); x.quadraticCurveTo(2280, 1500, 2320, 1150); x.quadraticCurveTo(2340, 850, 2380, 620); x.fill();
  x.strokeStyle = 'rgba(186,230,253,0.5)'; x.lineWidth = 4;
  for (let i = 0; i < 22; i++) {
    const wx = 2330 + (i * 53) % 240, wy = 760 + (i * 97) % 920;
    x.beginPath(); x.arc(wx, wy, 16 + (i % 4) * 7, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
  }
  x.fillStyle = '#57534e';
  for (const r of ROCKS) { x.beginPath(); x.ellipse(r.x, r.y, r.r, r.r * 0.7, r.x, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,0.75)';
  for (const r of ROCKS.slice(0, 18)) { x.beginPath(); x.ellipse(r.x - r.r * 0.3, r.y - r.r * 0.35, r.r * 0.4, r.r * 0.2, 0, 0, 7); x.fill(); }

  const path = () => { x.beginPath(); CENTERLINE.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.closePath(); };
  x.lineJoin = x.lineCap = 'round';
  // dirt shortcut under the asphalt edges
  x.strokeStyle = '#a16207'; x.lineWidth = SHORTCUT.half * 2 + 16;
  x.beginPath(); x.moveTo(...SHORTCUT.a); x.lineTo(...SHORTCUT.b); x.stroke();
  x.strokeStyle = '#ca8a04'; x.lineWidth = SHORTCUT.half * 2 - 8;
  x.beginPath(); x.moveTo(...SHORTCUT.a); x.lineTo(...SHORTCUT.b); x.stroke();
  x.strokeStyle = 'rgba(69,26,3,0.45)'; x.lineWidth = 7; x.setLineDash([26, 30]);
  for (const off of [-24, 24]) { x.beginPath(); x.moveTo(SHORTCUT.a[0], SHORTCUT.a[1] + off); x.lineTo(SHORTCUT.b[0], SHORTCUT.b[1] + off); x.stroke(); }
  x.setLineDash([]);
  // track shadow, kerbs, asphalt
  path(); x.strokeStyle = 'rgba(10,6,24,0.55)'; x.lineWidth = TRACK_HALF * 2 + 52; x.stroke();
  for (let i = 0; i < CENTERLINE.length; i += 6) {
    const a = CENTERLINE[i], b = CENTERLINE[(i + 6) % CENTERLINE.length];
    x.strokeStyle = (i / 6) % 2 ? '#f8fafc' : '#e11d78'; x.lineWidth = TRACK_HALF * 2 + 30;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
  }
  path(); x.strokeStyle = '#333a55'; x.lineWidth = TRACK_HALF * 2; x.stroke();
  path(); x.strokeStyle = 'rgba(99,102,241,0.20)'; x.lineWidth = TRACK_HALF * 2 - 34; x.stroke();
  // asphalt speckle + edge lines + centre dashes
  for (let i = 0; i < CENTERLINE.length; i += 3) {
    const p = CENTERLINE[i], off = ((i * 37) % 150) - 75;
    x.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.16)';
    x.fillRect(p.x + p.nx * off, p.y + p.ny * off, 5, 5);
  }
  for (const side of [-1, 1]) {
    x.beginPath();
    CENTERLINE.forEach((p, i) => { const px = p.x + p.nx * side * (TRACK_HALF - 7), py = p.y + p.ny * side * (TRACK_HALF - 7); i ? x.lineTo(px, py) : x.moveTo(px, py); });
    x.closePath(); x.strokeStyle = 'rgba(248,250,252,0.85)'; x.lineWidth = 5; x.stroke();
  }
  x.setLineDash([34, 42]); path(); x.strokeStyle = 'rgba(250,204,21,0.5)'; x.lineWidth = 6; x.stroke(); x.setLineDash([]);
  // direction chevrons
  for (const f of [0.12, 0.3, 0.46, 0.62, 0.78, 0.9]) {
    const p = pointAt(f * TRACK_LENGTH, 0);
    x.save(); x.translate(p.x, p.y); x.rotate(p.angle);
    x.fillStyle = 'rgba(255,255,255,0.30)';
    x.beginPath(); x.moveTo(26, 0); x.lineTo(-14, -30); x.lineTo(-2, 0); x.lineTo(-14, 30); x.closePath(); x.fill(); x.restore();
  }
  // start/finish checkers + grid slots
  const start = pointAt(0, 0);
  x.save(); x.translate(start.x, start.y); x.rotate(start.angle);
  for (let r = 0; r < 4; r++) for (let col = 0; col < 12; col++) {
    x.fillStyle = (r + col) % 2 ? '#0f172a' : '#f8fafc';
    x.fillRect(-22 + r * 11, -TRACK_HALF + col * (TRACK_HALF * 2 / 12), 11, TRACK_HALF * 2 / 12);
  }
  x.restore();
  for (let i = 0; i < 8; i++) {
    const p = pointAt(-46 - Math.floor(i / 2) * 58, i % 2 ? 46 : -46);
    x.save(); x.translate(p.x, p.y); x.rotate(p.angle);
    x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 4; x.strokeRect(-26, -24, 52, 48); x.restore();
  }
  // item-row glow pads
  for (const row of ITEM_ROWS) for (const lane of row.lanes) {
    const p = pointAt(row.at * TRACK_LENGTH, lane);
    const g = x.createRadialGradient(p.x, p.y, 2, p.x, p.y, 46);
    g.addColorStop(0, 'rgba(250,204,21,0.4)'); g.addColorStop(1, 'rgba(250,204,21,0)');
    x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, 46, 0, 7); x.fill();
  }
  // houses, grandstand, trees, lanterns
  for (const h of HOUSES) {
    x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(h.x - h.w / 2 + 8, h.y - h.h / 2 + 10, h.w, h.h);
    x.fillStyle = '#fef3c7'; x.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
    x.fillStyle = h.roof; x.beginPath();
    x.moveTo(h.x - h.w / 2 - 10, h.y); x.lineTo(h.x, h.y - h.h / 2 - 26); x.lineTo(h.x + h.w / 2 + 10, h.y); x.closePath(); x.fill();
    x.fillStyle = '#fde68a';
    for (let i = -1; i <= 1; i++) x.fillRect(h.x + i * h.w / 3 - 9, h.y + 8, 18, 20);
  }
  const G = GRANDSTAND;
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(G.x - G.w / 2 + 10, G.y - G.h / 2 + 12, G.w, G.h);
  x.fillStyle = '#312e81'; x.fillRect(G.x - G.w / 2, G.y - G.h / 2, G.w, G.h);
  for (let i = 0; i < 260; i++) {
    x.fillStyle = ['#f472b6', '#facc15', '#38bdf8', '#f8fafc', '#4ade80'][i % 5];
    x.beginPath(); x.arc(G.x - G.w / 2 + 14 + (i * 37) % (G.w - 28), G.y - G.h / 2 + 30 + (i * 23) % (G.h - 42), 4.5, 0, 7); x.fill();
  }
  x.fillStyle = '#e11d78'; x.fillRect(G.x - G.w / 2, G.y - G.h / 2, G.w, 24);
  text(x, '★ NEON ORCHARD GRAND PRIX ★', G.x, G.y - G.h / 2 + 13, 19, '#fff', 'center');
  for (const t of TREES) {
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(t.x + 7, t.y + 9, t.r, t.r * 0.8, 0, 0, 7); x.fill();
    const blossom = t.hue > 0.72;
    x.fillStyle = blossom ? '#9d4edd' : t.hue > 0.4 ? '#166534' : '#14532d';
    x.beginPath(); x.arc(t.x, t.y, t.r, 0, 7); x.fill();
    x.fillStyle = blossom ? '#e0aaff' : '#22c55e';
    x.beginPath(); x.arc(t.x - t.r * 0.32, t.y - t.r * 0.32, t.r * 0.62, 0, 7); x.fill();
    x.fillStyle = t.fruit > 0.5 ? '#fb923c' : '#f43f5e';
    for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(t.x + Math.cos(i * 2.4 + t.hue * 9) * t.r * 0.6, t.y + Math.sin(i * 2.4) * t.r * 0.55, 4, 0, 7); x.fill(); }
  }
  const lanternColors = ['#fbbf24', '#f472b6', '#38bdf8'];
  for (const l of LANTERNS) {
    const col = lanternColors[l.warm];
    const g = x.createRadialGradient(l.x, l.y, 1, l.x, l.y, 44);
    g.addColorStop(0, col + 'cc'); g.addColorStop(1, col + '00');
    x.fillStyle = g; x.beginPath(); x.arc(l.x, l.y, 44, 0, 7); x.fill();
    x.fillStyle = '#1e293b'; x.fillRect(l.x - 2, l.y, 4, 16);
    x.fillStyle = col; x.beginPath(); x.arc(l.x, l.y - 4, 8, 0, 7); x.fill();
    x.fillStyle = '#fff7ed'; x.beginPath(); x.arc(l.x, l.y - 4, 3.5, 0, 7); x.fill();
  }
  // shortcut sign
  x.save(); x.translate(1545, 300); x.rotate(-0.06);
  x.fillStyle = '#78350f'; x.fillRect(-4, 0, 8, 34);
  rr(x, -72, -34, 144, 38, 8); x.fillStyle = '#f59e0b'; x.fill(); x.strokeStyle = '#78350f'; x.lineWidth = 3; x.stroke();
  text(x, 'DIRT SHORTCUT →', 0, -15, 17, '#451a03', 'center'); x.restore();
  worldCanvas = c;
  return c;
}

// ---------- item icons (drawn, so they read on every system) ----------
export function drawPeel(ctx, x, y, scale = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(2, 5, 19, 8, 0, 0, 7); ctx.fill();
  for (const a of [-0.85, -0.3, 0.3, 0.85]) {
    ctx.save(); ctx.rotate(a);
    ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#a16207'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(7, -16, 20, -22); ctx.quadraticCurveTo(10, -8, 4, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
  ctx.restore();
}
function drawItemIcon(ctx, item, x, y) {
  if (item === 'peel') { drawPeel(ctx, x, y + 8, 1.5); return; }
  if (item === 'bubble') {
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 4; ctx.fillStyle = 'rgba(56,189,248,0.25)';
    ctx.beginPath(); ctx.arc(x, y, 27, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 24, y + 18, 13, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(x - 10, y - 12, 7, 0, 7); ctx.fill();
    return;
  }
  // chili: red crescent with a green stem and flame tip
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.5); ctx.scale(0.6, 0.6);
  const g = ctx.createLinearGradient(-24, -20, 26, 24);
  g.addColorStop(0, '#fca5a5'); g.addColorStop(0.4, '#ef4444'); g.addColorStop(1, '#991b1b');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-14, -22); ctx.quadraticCurveTo(30, -14, 24, 22); ctx.quadraticCurveTo(20, 34, 8, 30);
  ctx.quadraticCurveTo(14, 2, -22, -8); ctx.quadraticCurveTo(-28, -18, -14, -22); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16, -20); ctx.quadraticCurveTo(-26, -34, -12, -38); ctx.stroke();
  ctx.fillStyle = '#f97316'; ctx.beginPath();
  ctx.moveTo(16, 28); ctx.quadraticCurveTo(34, 30, 30, 44); ctx.quadraticCurveTo(20, 40, 14, 36); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---------- dynamic scene ----------
function drawKart(ctx, k, t) {
  ctx.save(); ctx.translate(k.x, k.y);
  ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(4, 7, 30, 19, 0, 0, 7); ctx.fill();
  ctx.rotate(k.angle);
  if (k.boost > 0) { // chili flames
    const flick = 26 + Math.sin(t * 42 + k.i) * 9;
    const g = ctx.createLinearGradient(-24, 0, -24 - flick - 22, 0);
    g.addColorStop(0, '#fef08a'); g.addColorStop(0.45, '#f97316'); g.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(-22, -9); ctx.lineTo(-24 - flick - 24, 0); ctx.lineTo(-22, 9); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#111827'; // tires
  for (const [wx, wy] of [[16, -19], [16, 19], [-17, -20], [-17, 20]]) {
    ctx.save(); ctx.translate(wx, wy); if (wx > 0) ctx.rotate(k.steerVis * 0.45);
    rr(ctx, -9, -6, 18, 12, 5); ctx.fill();
    ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill(); ctx.fillStyle = '#111827'; ctx.restore();
  }
  ctx.fillStyle = k.dark; rr(ctx, -27, -17, 18, 34, 6); ctx.fill(); // rear wing base
  ctx.fillStyle = k.color; rr(ctx, -30, -21, 9, 42, 4); ctx.fill(); // spoiler
  const body = ctx.createLinearGradient(-24, -16, 28, 16);
  body.addColorStop(0, k.dark); body.addColorStop(0.55, k.color); body.addColorStop(1, '#ffffff88');
  ctx.fillStyle = body; rr(ctx, -24, -16, 50, 32, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = k.color; ctx.beginPath(); // nose cone
  ctx.moveTo(24, -11); ctx.lineTo(40, 0); ctx.lineTo(24, 11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(12, 0, 9, 0, 7); ctx.fill();
  text(ctx, String(k.i + 1), 12, 1, 13, k.dark, 'center');
  ctx.fillStyle = '#1f2937'; rr(ctx, -16, -11, 22, 22, 8); ctx.fill(); // seat
  ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(-6, 0, 10.5, 0, 7); ctx.fill(); // driver suit
  ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(-4, 0, 8.6, 0, 7); ctx.fill(); // helmet
  ctx.fillStyle = k.dark; ctx.beginPath(); ctx.arc(-4, 0, 8.6, -0.7, 0.7); ctx.lineTo(-4, 0); ctx.fill(); // visor
  ctx.fillStyle = '#fff'; ctx.fillRect(-12, -2.4, 15, 4.8); // helmet stripe
  ctx.restore();
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(125,211,252,0.9)'; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(56,189,248,0.16)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 40 + Math.sin(t * 5 + k.i) * 2.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(k.x - 15, k.y - 17, 6, 0, 7); ctx.fill();
  }
  if (k.spin > 0) for (let i = 0; i < 3; i++) {
    const a = t * 9 + i * 2.1;
    text(ctx, '★', k.x + Math.cos(a) * 30, k.y - 30 + Math.sin(a) * 7, 19, '#fde047', 'center');
  }
  // name plate
  ctx.font = `800 15px ${FONT}`; const w = ctx.measureText(k.name).width + 16;
  rr(ctx, k.x - w / 2, k.y - 56, w, 21, 10);
  ctx.fillStyle = k.isPlayer ? 'rgba(225,29,120,0.92)' : 'rgba(15,10,35,0.72)'; ctx.fill();
  text(ctx, k.isPlayer ? '▼ YOU' : k.name, k.x, k.y - 45, 14, '#fff', 'center');
}

export function drawScene(ctx, state, w, h) {
  const { camera, karts, boxes, peels, particles, t } = state;
  ctx.fillStyle = '#1b1030'; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.scale(camera.zoom, camera.zoom); ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(paintWorld(), 0, 0);
  for (const peel of peels) drawPeel(ctx, peel.x, peel.y, 1, peel.age * 0.4);
  for (const box of boxes) {
    if (box.respawn > 0) continue;
    const bob = Math.sin(t * 3.2 + box.phase) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(t * 2.4 + box.phase) * 0.35);
    ctx.shadowColor = '#facc15'; ctx.shadowBlur = 22;
    const g = ctx.createLinearGradient(-19, -19, 19, 19);
    g.addColorStop(0, '#fde047'); g.addColorStop(0.55, '#f59e0b'); g.addColorStop(1, '#db2777');
    ctx.fillStyle = g; rr(ctx, -20, -20, 40, 40, 9); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '?', 0, 2, 30, '#fff', 'center', 900);
    ctx.restore();
  }
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  [...karts].sort((a, b) => a.y - b.y).forEach((k) => drawKart(ctx, k, t));
  ctx.restore();
  // dusk vignette
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  v.addColorStop(0, 'rgba(76,29,149,0)'); v.addColorStop(1, 'rgba(49,10,80,0.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
}

// ---------- HUD / overlays ----------
export const ui = {
  startButton: (w, h) => ({ x: w / 2 - 150, y: h - 196, w: 300, h: 62 }),
  restartButton: (w, h) => ({ x: w / 2 - 130, y: h - 108, w: 260, h: 54 }),
  itemSlot: (w, h) => ({ x: 22, y: h - 122, w: 104, h: 104 }),
  swatches: (w, h) => ['#f43f5e', '#38bdf8', '#facc15', '#4ade80', '#a78bfa', '#fb923c'].map((color, i) => ({ x: w / 2 - 165 + i * 58, y: h - 262, r: 21, color })),
};
export const inRect = (mx, my, r) => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;

function drawMinimap(ctx, state, w) {
  const mw = 218, mh = 150, x0 = w - mw - 20, y0 = 18;
  panel(ctx, x0, y0, mw, mh, 14);
  text(ctx, 'ORCHARD CIRCUIT', x0 + mw / 2, y0 + 17, 12, '#f9a8d4', 'center');
  const sx = (x) => x0 + 14 + (x / WORLD.w) * (mw - 28);
  const sy = (y) => y0 + 30 + (y / WORLD.h) * (mh - 42);
  ctx.beginPath(); CENTERLINE.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.stroke();
  const st = pointAt(0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(sx(st.x) - 4, sy(st.y) - 4, 8, 8);
  for (const k of state.karts) {
    ctx.fillStyle = k.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = k.isPlayer ? 2.4 : 1.2;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6 : 4.4, 0, 7); ctx.fill(); ctx.stroke();
  }
}

export function drawHUD(ctx, state, w, h) {
  const player = state.karts[0];
  // lap + place, top-left
  panel(ctx, 18, 16, 208, 104);
  text(ctx, `LAP ${Math.min(player.lap, 3)}/3`, 34, 40, 34, '#fff');
  text(ctx, `${player.place}${['st', 'nd', 'rd'][player.place - 1] || 'th'} / 8`, 34, 78, 25, '#fde047');
  text(ctx, fmtTime(state.raceTime), 210, 78, 17, '#e9d5ff', 'right');
  if (player.bestLap) text(ctx, `BEST LAP ${fmtTime(player.bestLap)}`, 210, 102, 12.5, '#a5f3fc', 'right');
  // live standings
  panel(ctx, 18, 130, 158, 8 * 24 + 14);
  state.order.forEach((k, i) => {
    const y = 152 + i * 24;
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(38, y, 7, 0, 7); ctx.fill();
    text(ctx, `${i + 1}. ${k.name}`, 52, y, 15, k.isPlayer ? '#fde047' : '#f1f5f9');
    if (k.finished) text(ctx, '🏁', 162, y, 13, '#fff', 'right');
  });
  drawMinimap(ctx, state, w);
  // item slot, bottom-left (clickable)
  const slot = ui.itemSlot(w, h);
  panel(ctx, slot.x, slot.y, slot.w, slot.h, 16);
  text(ctx, 'ITEM', slot.x + slot.w / 2, slot.y + 16, 12, '#f9a8d4', 'center');
  if (player.roulette > 0) {
    drawItemIcon(ctx, ['chili', 'bubble', 'peel'][Math.floor(state.t * 14) % 3], slot.x + slot.w / 2, slot.y + 52);
    text(ctx, 'rolling…', slot.x + slot.w / 2, slot.y + 90, 13, '#e9d5ff', 'center');
  } else if (player.item) {
    const def = ITEM_DEFS[player.item];
    drawItemIcon(ctx, player.item, slot.x + slot.w / 2, slot.y + 50);
    text(ctx, def.name, slot.x + slot.w / 2, slot.y + 86, 13.5, def.color, 'center');
  } else {
    text(ctx, '◇', slot.x + slot.w / 2, slot.y + 52, 40, 'rgba(255,255,255,0.4)', 'center');
    text(ctx, 'grab a ? box', slot.x + slot.w / 2, slot.y + 88, 12.5, '#c4b5fd', 'center');
  }
  text(ctx, 'SPACE / CLICK', slot.x + slot.w / 2, slot.y + slot.h + 13, 11, 'rgba(255,255,255,0.75)', 'center');
  // speed + drift, bottom-right
  const kmh = Math.round(Math.abs(forwardSpeed(player)) * 0.43);
  panel(ctx, w - 196, h - 112, 178, 94);
  text(ctx, `${kmh}`, w - 182, h - 78, 42, player.boost > 0 ? '#fde047' : '#fff');
  text(ctx, 'km/h', w - 88, h - 70, 16, '#f9a8d4');
  rr(ctx, w - 180, h - 44, 146, 12, 6); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  const driftRatio = Math.min(1, player.driftCharge / 0.9);
  if (driftRatio > 0) {
    rr(ctx, w - 180, h - 44, 146 * driftRatio, 12, 6);
    ctx.fillStyle = driftRatio >= 0.62 ? '#f97316' : '#38bdf8'; ctx.fill();
  }
  text(ctx, player.drifting ? 'DRIFT!' : 'drift meter', w - 107, h - 58, 11.5, '#c4b5fd', 'center');
  text(ctx, 'WASD drive · SHIFT drift · SPACE item · P pause', w / 2, h - 18, 13, 'rgba(255,255,255,0.8)', 'center', 600);
  if (state.banner && state.t < state.bannerUntil) {
    ctx.save(); ctx.translate(w / 2, h * 0.23);
    const scale = 1 + Math.min(0.14, Math.max(0, state.bannerUntil - state.t - 1.55) * 0.5);
    ctx.scale(scale, scale);
    ctx.font = `900 64px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(49,10,80,0.9)'; ctx.strokeText(state.banner, 0, 0);
    const g = ctx.createLinearGradient(-220, 0, 220, 0);
    g.addColorStop(0, '#fde047'); g.addColorStop(0.55, '#fb7185'); g.addColorStop(1, '#38bdf8');
    ctx.fillStyle = g; ctx.fillText(state.banner, 0, 0); ctx.restore();
  }
  if (state.phase === 'countdown') {
    const n = Math.ceil(state.countdown);
    ctx.font = `900 128px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(49,10,80,0.9)';
    const label = state.countdown > 0.15 ? String(Math.min(3, n)) : 'GO!';
    ctx.strokeText(label, w * 0.64, h * 0.4);
    text(ctx, label, w * 0.64, h * 0.4, 128, state.countdown > 0.15 ? '#fde047' : '#4ade80', 'center', 900);
    ctx.font = `800 19px ${FONT}`; ctx.lineWidth = 6;
    ctx.strokeText('3 LAPS · 8 KARTS · FIRST ACROSS THE LINE WINS', w * 0.64, h * 0.4 + 92);
    text(ctx, '3 LAPS · 8 KARTS · FIRST ACROSS THE LINE WINS', w * 0.64, h * 0.4 + 92, 19, '#fff', 'center');
  }
}

export function drawMenu(ctx, state, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(49,10,80,0.62)'); g.addColorStop(0.55, 'rgba(49,10,80,0.12)'); g.addColorStop(1, 'rgba(24,6,44,0.72)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.font = `900 ${Math.min(76, w * 0.062)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(49,10,80,0.92)';
  ctx.strokeText('NEON ORCHARD', w / 2, 74); ctx.strokeText('GRAND PRIX', w / 2, 148);
  const tg = ctx.createLinearGradient(w / 2 - 330, 0, w / 2 + 330, 0);
  tg.addColorStop(0, '#fde047'); tg.addColorStop(0.5, '#fb7185'); tg.addColorStop(1, '#38bdf8');
  ctx.fillStyle = tg; ctx.fillText('NEON ORCHARD', w / 2, 74); ctx.fillText('GRAND PRIX', w / 2, 148);
  text(ctx, '🏁  8 karts on the grid · 3 laps · chili boosts, bubble shields & peel slicks  🏁', w / 2, 202, 19, '#fff', 'center');
  text(ctx, 'Pick your kart colour:', w / 2, h - 292, 16, '#f9a8d4', 'center');
  for (const s of ui.swatches(w, h)) {
    ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    ctx.lineWidth = state.karts[0].color === s.color ? 5 : 2;
    ctx.strokeStyle = state.karts[0].color === s.color ? '#fff' : 'rgba(255,255,255,0.45)'; ctx.stroke();
  }
  const b = ui.startButton(w, h);
  const bg = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y);
  bg.addColorStop(0, '#e11d78'); bg.addColorStop(1, '#f59e0b');
  rr(ctx, b.x, b.y, b.w, b.h, 18); ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '▶  START RACE', w / 2, b.y + b.h / 2 + 1, 30, '#fff', 'center', 900);
  text(ctx, 'WASD / arrows drive · SHIFT drift (release = mini-boost) · SPACE use item · mouse clicks work too', w / 2, h - 104, 16.5, '#fff', 'center', 600);
  text(ctx, 'Tip: the dirt shortcut past the lantern hairpin is shorter — but loose. Checkpoints keep laps honest.', w / 2, h - 76, 15, '#fde68a', 'center', 600);
}

export function drawStandings(ctx, state, w, h, title) {
  ctx.fillStyle = 'rgba(24,6,44,0.55)'; ctx.fillRect(0, 0, w, h);
  const pw = 460, ph = 8 * 40 + 150, x0 = w / 2 - pw / 2, y0 = Math.max(26, h / 2 - ph / 2 - 30);
  panel(ctx, x0, y0, pw, ph, 20);
  text(ctx, title, w / 2, y0 + 44, 36, '#fde047', 'center', 900);
  state.order.forEach((k, i) => {
    const y = y0 + 96 + i * 40;
    if (k.isPlayer) { rr(ctx, x0 + 16, y - 18, pw - 32, 37, 10); ctx.fillStyle = 'rgba(225,29,120,0.35)'; ctx.fill(); }
    text(ctx, `${i + 1}`, x0 + 44, y, 22, i === 0 ? '#fde047' : '#e9d5ff', 'center', 900);
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(x0 + 82, y, 11, 0, 7); ctx.fill();
    text(ctx, k.name + (i === 0 ? '  🏆' : ''), x0 + 106, y, 21, k.isPlayer ? '#fff' : '#f1f5f9');
    text(ctx, k.finishTime ? fmtTime(k.finishTime) : (k.finished ? fmtTime(state.raceTime) : `lap ${Math.min(k.lap, 3)}/3`), x0 + pw - 34, y, 18, '#a5f3fc', 'right');
  });
  const player = state.karts[0];
  if (player.bestLap) text(ctx, `Your best lap ${fmtTime(player.bestLap)}`, w / 2, y0 + ph - 24, 16, '#f9a8d4', 'center');
  const b = ui.restartButton(w, h);
  const bg = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y);
  bg.addColorStop(0, '#e11d78'); bg.addColorStop(1, '#f59e0b');
  rr(ctx, b.x, b.y, b.w, b.h, 16); ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '↻  RACE AGAIN', w / 2, b.y + b.h / 2 + 1, 25, '#fff', 'center', 900);
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(24,6,44,0.6)'; ctx.fillRect(0, 0, w, h);
  text(ctx, 'PAUSED', w / 2, h / 2 - 40, 64, '#fff', 'center', 900);
  text(ctx, 'P / Esc to resume · R to restart · M mute', w / 2, h / 2 + 24, 19, '#f9a8d4', 'center');
}
