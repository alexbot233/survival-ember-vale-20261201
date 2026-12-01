// build.js — the three things a survivor can raise, their costs, light and upkeep.
// A campfire is a warm circle of safety; a shelter is a place to hide; a workbench unlocks tools.

import { BUILD_RECIPES, WATER } from './config.js';
import { tileAt, isBlockedCircle } from './world.js';
import { spawnBurst, spawnText } from './fx.js';

export const BUILD_BY_ID = Object.fromEntries(BUILD_RECIPES.map((r) => [r.id, r]));

export function buildRecipe(id) {
  return BUILD_BY_ID[id] ?? null;
}

export function canAfford(inventory, cost) {
  for (const [item, n] of Object.entries(cost)) {
    if ((inventory[item] ?? 0) < n) return false;
  }
  return true;
}

function pay(inventory, cost) {
  for (const [item, n] of Object.entries(cost)) inventory[item] -= n;
}

/** Add a structure without charging for it: generation of the world's starting camp uses this. */
export function addStructure(state, id, x, y, opts = {}) {
  const recipe = buildRecipe(id);
  if (!recipe) return null;
  const s = {
    kind: id,
    x,
    y,
    r: recipe.radius,
    seed: Math.sin(x * 0.13 + y * 0.07) * 43758.5453,
    born: state.elapsed ?? 0,
  };
  if (id === 'campfire') {
    s.fuel = opts.fuel ?? 100;
    s.maxFuel = 140;
    s.lit = s.fuel > 0;
  }
  if (id === 'shelter') s.angle = opts.angle ?? -0.16;
  state.structures.push(s);
  return s;
}

/** Why a structure cannot go at (x, y), or {ok:true}. */
export function canPlace(state, id, x, y) {
  const recipe = buildRecipe(id);
  if (!recipe) return { ok: false, reason: 'Unknown structure' };
  if (!canAfford(state.player.inventory, recipe.cost)) {
    const need = Object.entries(recipe.cost)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
    return { ok: false, reason: `Need ${need}` };
  }
  if (Math.hypot(state.player.x - x, state.player.y - y) > 260) {
    return { ok: false, reason: 'Too far from you' };
  }
  if (tileAt(state.world, x, y) === WATER) return { ok: false, reason: 'Cannot build on water' };
  if (isBlockedCircle(state.world, x, y, 8)) return { ok: false, reason: 'The ground is crowded' };
  if (Math.hypot(state.player.x - x, state.player.y - y) < 28) {
    return { ok: false, reason: 'Step aside first' };
  }
  for (const s of state.structures) {
    if (Math.hypot(s.x - x, s.y - y) < s.r + recipe.radius + 12) {
      return { ok: false, reason: 'Too close to another structure' };
    }
  }
  for (const node of state.world.nodes) {
    if (Math.hypot(node.x - x, node.y - y) < node.r + 10) {
      return { ok: false, reason: 'Clear the branches first' };
    }
  }
  return { ok: true, reason: 'Ready to build' };
}

/** Charge the cost and raise the structure. */
export function place(state, id, x, y) {
  const check = canPlace(state, id, x, y);
  if (!check.ok) {
    spawnText(state, check.reason, x, y - 24, '#e8b08a');
    return false;
  }
  const recipe = buildRecipe(id);
  pay(state.player.inventory, recipe.cost);
  addStructure(state, id, x, y);
  state.stats.built += 1;
  spawnBurst(state, x, y, 16, { color: '#ffd27a', kind: 'spark', speed: 95, life: 0.55 });
  spawnBurst(state, x, y, 12, { color: '#7a5a3a', kind: 'dust', speed: 55, life: 0.7 });
  spawnText(state, `${recipe.name} raised`, x, y - 40, '#ffd27a');
  state.audio?.play('build');
  return true;
}

export function nearestStructure(state, kind, x, y, range = Infinity) {
  let best = null;
  let bestD = range;
  for (const s of state.structures) {
    if (kind !== null && s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best === null ? null : { structure: best, distance: bestD };
}

export function campfireLightRadius(fire) {
  if (!fire || !fire.lit || fire.fuel <= 0) return 0;
  return 72 + 112 * Math.min(1, fire.fuel / fire.maxFuel);
}

/** Every warm circle in the world, for the render light pass and the wolves' fear. */
export function lightSources(state) {
  const out = [];
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const radius = campfireLightRadius(s);
    if (radius > 0) out.push({ x: s.x, y: s.y, radius, warmth: Math.min(1, radius / 160), kind: 'campfire' });
  }
  return out;
}

export function warmthAt(state, x, y) {
  let best = 0;
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const radius = campfireLightRadius(s);
    if (radius <= 0) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < radius) best = Math.max(best, 1 - (d / radius) * 0.55);
  }
  return best;
}

export function inShelter(state, x, y) {
  for (const s of state.structures) {
    if (s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) < s.r) return s;
  }
  return null;
}

/** Feed one wood to the nearest campfire. */
export function feedFire(state) {
  const found = nearestStructure(state, 'campfire', state.player.x, state.player.y, 82);
  if (!found) return false;
  const fire = found.structure;
  if ((state.player.inventory.wood ?? 0) <= 0) {
    spawnText(state, 'No wood to feed the fire', fire.x, fire.y - 34, '#e8b08a');
    return false;
  }
  state.player.inventory.wood -= 1;
  fire.fuel = Math.min(fire.maxFuel, fire.fuel + 46);
  fire.lit = true;
  spawnBurst(state, fire.x, fire.y - 6, 10, { color: '#ffb35c', kind: 'ember', speed: 70, life: 0.6 });
  spawnText(state, '+46 fire', fire.x, fire.y - 40, '#ffd27a');
  state.audio?.play('fire');
  return true;
}

/** Cook one ashcap over the nearest campfire. */
export function cookAtFire(state) {
  const found = nearestStructure(state, 'campfire', state.player.x, state.player.y, 82);
  if (!found) return false;
  const fire = found.structure;
  if (state.player.cookAnim > 0) return false;
  if ((state.player.inventory.mushroom ?? 0) <= 0) {
    spawnText(state, 'No ashcaps to cook', fire.x, fire.y - 34, '#e8b08a');
    return false;
  }
  state.player.inventory.mushroom -= 1;
  state.player.inventory.roasted = (state.player.inventory.roasted ?? 0) + 1;
  state.player.cookAnim = 0.85;
  spawnBurst(state, fire.x, fire.y - 14, 9, { color: '#ffe6a8', kind: 'spark', speed: 50, life: 0.5 });
  spawnText(state, 'Roasted +1', fire.x, fire.y - 40, '#ffe6a8');
  state.audio?.play('cook');
  return true;
}

/** Burn fuel down and let a dead fire go cold. */
export function updateBuild(state, dt) {
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    s.fuel -= dt * 1.05;
    if (s.fuel <= 0) {
      s.fuel = 0;
      s.lit = false;
    }
  }
}
