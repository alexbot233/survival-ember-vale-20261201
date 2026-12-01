// camera.js — a soft-follow camera that leans toward the nearest wolf, so danger enters frame early.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';

export function createCamera() {
  return {
    x: WORLD_W / 2,
    y: WORLD_H / 2,
    zoom: 1,
    targetZoom: 1,
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    lookX: 0,
    lookY: 0,
  };
}

function nearestWolf(state) {
  let best = null;
  let bestD = 620;
  for (const wolf of state.wolves) {
    if (wolf.retreat) continue;
    const d = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = wolf;
    }
  }
  return best;
}

export function updateCamera(state, dt, snap = false) {
  const cam = state.camera;
  const p = state.player;
  const wolf = nearestWolf(state);
  let lookX = p.facing.x * 18;
  let lookY = p.facing.y * 18;
  if (wolf) {
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const pull = Math.min(102, 24 + d * 0.16);
    lookX += (dx / d) * pull;
    lookY += (dy / d) * pull;
  }
  const targetZoom = wolf ? 0.905 : 1;
  cam.targetZoom = targetZoom;
  const targetX = p.x + lookX;
  const targetY = p.y + lookY;

  if (snap) {
    cam.x = targetX;
    cam.y = targetY;
    cam.zoom = targetZoom;
    cam.lookX = lookX;
    cam.lookY = lookY;
  } else {
    const k = 1 - Math.exp(-dt * 5.2);
    cam.x += (targetX - cam.x) * k;
    cam.y += (targetY - cam.y) * k;
    cam.zoom += (targetZoom - cam.zoom) * (1 - Math.exp(-dt * 3.4));
    cam.lookX += (lookX - cam.lookX) * k;
    cam.lookY += (lookY - cam.lookY) * k;
  }

  const halfW = VIEW_W / (2 * cam.zoom);
  const halfH = VIEW_H / (2 * cam.zoom);
  cam.x = Math.max(halfW, Math.min(WORLD_W - halfW, cam.x));
  cam.y = Math.max(halfH, Math.min(WORLD_H - halfH, cam.y));

  cam.shake = Math.max(0, cam.shake - dt * 34);
  const shakeAmp = cam.shake;
  cam.shakeX = Math.sin(state.time * 71) * shakeAmp;
  cam.shakeY = Math.cos(state.time * 57) * shakeAmp * 0.7;
}

export function snapCamera(state) {
  updateCamera(state, 0, true);
}

export function applyCamera(ctx, state) {
  const cam = state.camera;
  ctx.translate(VIEW_W / 2 + cam.shakeX, VIEW_H / 2 + cam.shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
}

export function worldToScreen(state, x, y) {
  const cam = state.camera;
  return {
    x: (x - cam.x) * cam.zoom + VIEW_W / 2 + cam.shakeX,
    y: (y - cam.y) * cam.zoom + VIEW_H / 2 + cam.shakeY,
  };
}

export function screenToWorld(state, sx, sy) {
  const cam = state.camera;
  return {
    x: (sx - VIEW_W / 2 - cam.shakeX) / cam.zoom + cam.x,
    y: (sy - VIEW_H / 2 - cam.shakeY) / cam.zoom + cam.y,
  };
}

/** The visible world rectangle, with a margin for tall canopies. */
export function viewBounds(state, margin = 120) {
  const cam = state.camera;
  const halfW = VIEW_W / (2 * cam.zoom) + margin;
  const halfH = VIEW_H / (2 * cam.zoom) + margin;
  return { x0: cam.x - halfW, y0: cam.y - halfH, x1: cam.x + halfW, y1: cam.y + halfH };
}
