// input.js — keyboard + mouse state for driving and menus.
export const keys = { up: false, down: false, left: false, right: false, drift: false };
export const pressed = new Set(); // one-shot actions consumed by main.js
export const mouse = { x: 0, y: 0, clicked: false };

const MAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};
const ACTIONS = { Space: 'item', Enter: 'confirm', KeyP: 'pause', Escape: 'pause', KeyR: 'restart', KeyM: 'mute' };

export function attachInput(canvas) {
  addEventListener('keydown', (e) => {
    if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
    if (ACTIONS[e.code] && !e.repeat) { pressed.add(ACTIONS[e.code]); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  canvas.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('pointerdown', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.clicked = true; });
}
export function takePressed(action) { const had = pressed.has(action); pressed.delete(action); return had; }
export function takeClick() { const had = mouse.clicked; mouse.clicked = false; return had; }
