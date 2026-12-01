// input.js — keyboard and pointer state in 1280x720 game coordinates.
// `pressed` and the click flags last exactly one frame; `keys` is held state.

import { VIEW_W, VIEW_H } from './config.js';

const BLOCK = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
]);

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false, clicked: false, right: false, inside: true };
  let gesture = null;

  function point(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = Math.max(0, Math.min(VIEW_W, ((e.clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W));
    mouse.y = Math.max(0, Math.min(VIEW_H, ((e.clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H));
    mouse.inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  }

  function onKeyDown(e) {
    if (BLOCK.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
    if (gesture) gesture();
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onMove(e) {
    point(e);
  }

  function onDown(e) {
    point(e);
    if (e.button === 2) {
      mouse.right = true;
      e.preventDefault();
    } else {
      mouse.down = true;
      mouse.clicked = true;
    }
    if (gesture) gesture();
  }

  function onUp(e) {
    if (e.button !== 2) mouse.down = false;
  }

  function onBlur() {
    keys.clear();
    mouse.down = false;
  }

  function onContext(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointerup', onUp);
  canvas.addEventListener('contextmenu', onContext);
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });

  return {
    keys,
    pressed,
    mouse,
    isDown(code) {
      return keys.has(code);
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    anyPressed(codes) {
      for (const c of codes) if (pressed.has(c)) return true;
      return false;
    },
    onGesture(fn) {
      gesture = fn;
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
      mouse.right = false;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointerup', onUp);
    },
  };
}
