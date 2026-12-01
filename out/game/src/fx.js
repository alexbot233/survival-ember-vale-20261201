// fx.js — sparks, dust, floating words and the weather that rolls through the hollow.
// Everything is seeded; a staged frame and a live run produce the same motes.

import { WEATHERS } from './config.js';
import { mulberry32 } from './world.js';

const TAU = Math.PI * 2;

export function createWeather(seed) {
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  return {
    kind: 'mist',
    intensity: 0.32,
    wind: 0.22,
    timer: 46,
    rng,
  };
}

export function updateWeather(state, dt) {
  const w = state.weather;
  w.timer -= dt;
  if (w.timer > 0) return;
  const kind = WEATHERS[Math.floor(w.rng() * WEATHERS.length)];
  w.kind = kind;
  w.intensity = 0.22 + w.rng() * 0.52;
  w.wind = (w.rng() - 0.5) * 1.1;
  w.timer = 42 + w.rng() * 66;
}

export function setWeather(state, kind, intensity = 0.4) {
  state.weather.kind = kind;
  state.weather.intensity = intensity;
  state.weather.timer = 999;
}

/** Throw a handful of motes outward from a point. */
export function spawnBurst(state, x, y, count, opts = {}) {
  const rng = state.fxRng;
  const kind = opts.kind ?? 'spark';
  const color = opts.color ?? '#ffb35c';
  const speed = opts.speed ?? 80;
  const life = opts.life ?? 0.6;
  const spread = opts.spread ?? TAU;
  const baseAngle = opts.angle ?? 0;
  for (let i = 0; i < count; i++) {
    const angle = baseAngle + (rng() - 0.5) * spread;
    const v = speed * (0.35 + rng() * 0.9);
    state.particles.push({
      kind,
      x: x + (rng() - 0.5) * (opts.jitter ?? 8),
      y: y + (rng() - 0.5) * (opts.jitter ?? 8),
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      gravity: opts.gravity ?? (kind === 'ember' || kind === 'smoke' ? -18 : kind === 'dust' ? -2 : 90),
      drag: opts.drag ?? 2.2,
      life: life * (0.6 + rng() * 0.8),
      maxLife: life,
      size: opts.size ?? (kind === 'smoke' ? 8 : kind === 'dust' ? 4 : 2.4) * (0.6 + rng() * 0.9),
      color,
      rot: rng() * TAU,
      vr: (rng() - 0.5) * 8,
    });
  }
}

export function spawnText(state, text, x, y, color = '#ffe6c0', scale = 1, opts = {}) {
  const life = opts.life ?? 1.25;
  state.texts.push({
    text,
    x,
    y,
    color,
    scale,
    baseScale: scale,
    // Staged shots never tick, so only live runs get the little pop-in.
    pop: opts.pop ?? !state.shot,
    age: 0,
    life,
    maxLife: life,
    vy: opts.vy ?? -30,
  });
}

/** Add a visible sweep for a spear or axe swing. */
export function spawnSlash(state, x, y, angle, range, color = '#ffe6c0') {
  state.particles.push({
    kind: 'slash',
    x,
    y,
    angle,
    range,
    life: 0.22,
    maxLife: 0.22,
    size: 1,
    color,
    vx: 0,
    vy: 0,
    gravity: 0,
    drag: 0,
    rot: angle,
    vr: 0,
  });
}

export function updateFx(state, dt) {
  updateWeather(state, dt);
  const particles = state.particles;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    if (p.kind === 'slash') continue;
    const drag = Math.max(0, 1 - p.drag * dt);
    p.vx *= drag;
    p.vy = p.vy * drag + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.kind === 'leaf' || p.kind === 'ash') p.vx += Math.sin((p.rot + state.time) * 2) * 12 * dt;
  }
  const texts = state.texts;
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    t.life -= dt;
    t.age = (t.age ?? 0) + dt;
    t.y += t.vy * dt;
    t.vy *= Math.max(0, 1 - dt * 2);
    if (t.life <= 0) texts.splice(i, 1);
  }

  // Short HUD pulses: a gathered item lifts its icon, a bite flashes the vitals.
  if (state.pickPulse) {
    state.pickPulse.t -= dt;
    if (state.pickPulse.t <= 0) state.pickPulse = null;
  }
  state.hitPulse = Math.max(0, (state.hitPulse ?? 0) - dt * 2.6);
}

/** Emit a campfire's crackle sparks; called by the live loop, never in a still shot. */
export function fireSparks(state, fire, dt) {
  state.fireClock = (state.fireClock ?? 0) + dt;
  if (state.fireClock < 0.18) return;
  state.fireClock = 0;
  if (fire.lit) {
    spawnBurst(state, fire.x + (state.fxRng() - 0.5) * 12, fire.y - 16, 1, {
      kind: 'ember',
      color: state.fxRng() > 0.4 ? '#ff9a3c' : '#ffd27a',
      speed: 32,
      life: 0.9,
      size: 1.8,
      jitter: 4,
    });
  }
}
