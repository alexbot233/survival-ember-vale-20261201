// hunger.js — appetite, warmth, starvation and the small comfort of a cooked meal.

import { FOOD, MAX_HUNGER } from './config.js';
import { warmthAt, inShelter } from './build.js';
import { killPlayer } from './entities.js';
import { spawnText } from './fx.js';
import { isNight } from './daynight.js';

export function updateHunger(state, dt) {
  const p = state.player;
  if (!p.alive) return;
  const shelter = inShelter(state, p.x, p.y);
  const warmth = warmthAt(state, p.x, p.y);
  const night = isNight(state);
  let rate = night ? 0.29 : 0.185;
  if (p.moving) rate += 0.045;
  if (shelter) rate *= 0.62;
  if (warmth > 0.05) rate *= 0.7;
  p.hunger = Math.max(0, p.hunger - rate * dt);
  state.comfort = shelter ? 'sheltered' : warmth > 0.05 ? 'warm' : null;
  state.warmth = warmth;

  if (p.hunger <= 0) {
    p.health -= 2.5 * dt;
    state.lastCause = 'starvation';
    if (p.health <= 0) killPlayer(state, 'starvation');
  } else if (p.health < p.maxHealth && p.hunger > 36 && p.hurt <= 0 && (shelter || warmth > 0.05)) {
    p.health = Math.min(p.maxHealth, p.health + (shelter ? 1.05 : 0.7) * dt);
  }
}

export function eat(state, kind) {
  const p = state.player;
  const def = FOOD[kind];
  if (!def) return false;
  if ((p.inventory[kind] ?? 0) <= 0) {
    spawnText(state, `No ${def.name.toLowerCase()} left`, p.x, p.y - 34, '#e8b08a');
    return false;
  }
  p.inventory[kind] -= 1;
  p.hunger = Math.min(MAX_HUNGER, p.hunger + def.hunger);
  state.stats.eaten += 1;
  spawnText(state, `+${def.hunger} hunger`, p.x, p.y - 42, '#e8c87a');
  spawnText(state, def.name, p.x, p.y - 62, '#f3e4cc', 0.72);
  state.audio?.play('eat');
  return true;
}

/** Number-key hotbar behaviour: tools equip, food is eaten at once. */
export function useHotbarSlot(state, slot) {
  const p = state.player;
  if (slot === 0) {
    if (p.tools.axe) {
      p.selected = 'axe';
      spawnText(state, 'Stone Axe ready', p.x, p.y - 38, '#f3e4cc', 0.8);
      state.audio?.play('ui');
    } else {
      spawnText(state, 'Craft a stone axe first', p.x, p.y - 38, '#e8b08a');
    }
    return;
  }
  if (slot === 1) {
    if (p.tools.spear) {
      p.selected = 'spear';
      spawnText(state, 'Ash Spear ready', p.x, p.y - 38, '#f3e4cc', 0.8);
      state.audio?.play('ui');
    } else {
      spawnText(state, 'Craft a spear at a workbench', p.x, p.y - 38, '#e8b08a');
    }
    return;
  }
  if (slot === 2) eat(state, 'berry');
  else if (slot === 3) eat(state, 'mushroom');
  else if (slot === 4) eat(state, 'roasted');
}
