// daynight.js — the clock, the light level, the phase names and the colours of the sky.
// Pure functions of the cycle position so a staged shot and a live run agree.

import { DAY_CYCLE, START_TIME, NIGHT_START, NIGHT_END, DAY_PHASES } from './config.js';

export function createDayNight(t = START_TIME, day = 1) {
  return { t, day, cycle: DAY_CYCLE };
}

export function updateDayNight(dn, dt) {
  dn.t += dt / dn.cycle;
  while (dn.t >= 1) {
    dn.t -= 1;
    dn.day += 1;
  }
  while (dn.t < 0) dn.t += 1;
}

export function smoothstep(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 0 at deep night, 1 in full day. */
export function lightAt(t) {
  if (t < 0.08) return 0.13;
  if (t < 0.19) return 0.13 + smoothstep(0.08, 0.19, t) * 0.87;
  if (t < 0.5) return 1;
  if (t < 0.63) return 1 - smoothstep(0.5, 0.63, t) * 0.87;
  if (t < 0.95) return 0.13;
  return 0.13 + smoothstep(0.95, 1, t) * 0.02;
}

export function nightnessAt(t) {
  return 1 - lightAt(t);
}

export function isNightAt(t) {
  return t >= NIGHT_START && t < NIGHT_END;
}

export function isNight(state) {
  return isNightAt(state.dayNight.t);
}

/** The phase entry for a cycle position. */
export function phaseAt(t) {
  let phase = DAY_PHASES[0];
  for (const p of DAY_PHASES) {
    if (t >= p.at) phase = p;
  }
  return phase;
}

/** 24-hour clock where dawn is 06:00 and midnight is 00:00. */
export function clockString(t) {
  const total = (6 + t * 24) % 24;
  const h = Math.floor(total);
  const m = Math.floor((total - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Seconds until the next night (or dawn, at night). */
export function secondsTo(state, target) {
  let delta = target - state.dayNight.t;
  if (delta < 0) delta += 1;
  return delta * DAY_CYCLE;
}

/** A warm overlay strength for dawn and dusk; 0 in the middle of day or night. */
export function warmAt(t) {
  if (t >= 0.03 && t < 0.22) return Math.sin(((t - 0.03) / 0.19) * Math.PI) * 0.55;
  if (t >= 0.46 && t < 0.64) return Math.sin(((t - 0.46) / 0.18) * Math.PI) * 0.7;
  return 0;
}

/** A slow, smooth night colour for the darkening pass. */
export function nightColour(t) {
  const light = lightAt(t);
  const dark = Math.max(0, 1 - light);
  const dusk = warmAt(t);
  return {
    dark,
    r: Math.round(6 + dusk * 26),
    g: Math.round(11 + dusk * 10),
    b: Math.round(30 + dusk * 4),
    alpha: Math.min(0.84, dark * 0.84),
  };
}
