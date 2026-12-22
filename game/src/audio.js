// audio.js — every sound is synthesized with WebAudio: engine hum tied to
// speed, countdown beeps, item pickup, boost whoosh, spin-out, finish fanfare.
let ctx = null, engine = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}
export function toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; }
export function setEngine(speedRatio, racing) {
  if (!ctx || muted) return;
  engine.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.03 : 0, ctx.currentTime, 0.1);
}
function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.12),
  goBeep: () => tone(880, 0.42, 'square', 0.16),
  pickup: () => { tone(660, 0.1, 'triangle', 0.18); tone(990, 0.14, 'triangle', 0.18, null, 0.08); },
  itemReady: () => tone(1320, 0.12, 'triangle', 0.14),
  boost: () => tone(300, 0.5, 'sawtooth', 0.1, 980),
  shield: () => tone(520, 0.3, 'sine', 0.16, 780),
  peelDrop: () => tone(700, 0.18, 'sine', 0.12, 240),
  spin: () => tone(900, 0.55, 'square', 0.1, 180),
  bump: () => tone(120, 0.12, 'triangle', 0.2, 70),
  lap: () => { tone(784, 0.14, 'triangle', 0.16); tone(1046, 0.2, 'triangle', 0.16, null, 0.12); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.18, null, i * 0.16)),
  click: () => tone(740, 0.07, 'triangle', 0.12),
};
