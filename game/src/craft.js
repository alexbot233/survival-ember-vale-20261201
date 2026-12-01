// craft.js — the two tools, their workbench, and the moment a branch becomes an answer.

import { CRAFT_RECIPES } from './config.js';
import { nearestStructure } from './build.js';
import { canAfford } from './build.js';
import { spawnBurst, spawnText } from './fx.js';

const BY_ID = Object.fromEntries(CRAFT_RECIPES.map((r) => [r.id, r]));

export function craftRecipe(id) {
  return BY_ID[id] ?? null;
}

export function workbenchNear(state) {
  const found = nearestStructure(state, 'workbench', state.player.x, state.player.y, 108);
  return found ? found.structure : null;
}

export function canCraft(state, id) {
  const recipe = craftRecipe(id);
  if (!recipe) return { ok: false, reason: 'Unknown recipe' };
  if (state.player.tools[id]) return { ok: false, reason: 'Already crafted' };
  if (recipe.needsWorkbench && !workbenchNear(state)) {
    return { ok: false, reason: 'Build a workbench nearby' };
  }
  if (!canAfford(state.player.inventory, recipe.cost)) {
    const need = Object.entries(recipe.cost)
      .filter(([k, v]) => (state.player.inventory[k] ?? 0) < v)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
    return { ok: false, reason: `Need ${need}` };
  }
  return { ok: true, reason: 'Ready to craft' };
}

export function craft(state, id) {
  const check = canCraft(state, id);
  const recipe = craftRecipe(id);
  const p = state.player;
  if (!check.ok) {
    spawnText(state, check.reason, p.x, p.y - 44, '#e8b08a');
    return false;
  }
  for (const [item, n] of Object.entries(recipe.cost)) p.inventory[item] -= n;
  p.tools[id] = true;
  p.selected = id;
  state.stats.crafted += 1;
  spawnBurst(state, p.x, p.y - 10, 16, { color: '#ffd27a', kind: 'spark', speed: 80, life: 0.5 });
  spawnText(state, `${recipe.name} crafted`, p.x, p.y - 48, '#ffe6a8');
  state.audio?.play('craft');
  return true;
}
