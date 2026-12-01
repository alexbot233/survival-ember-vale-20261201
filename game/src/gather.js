// gather.js — reaching into the ashwood: which node is in reach, what it gives, and how it regrows.

import { GATHER_RANGE, GATHER_COOLDOWN, RESOURCE_INFO } from './config.js';
import { nearestNode } from './world.js';
import { spawnBurst, spawnText } from './fx.js';

export function gatherTarget(state) {
  return nearestNode(state.world, state.player.x, state.player.y, GATHER_RANGE);
}

export function gatherYield(state, node) {
  const info = RESOURCE_INFO[node.kind];
  let amount = info.base;
  if (node.kind === 'tree' && state.player.selected === 'axe') amount += 2;
  return { item: info.resource, amount };
}

/** One swing at the closest living resource. */
export function tryGather(state) {
  if (!state.player.alive) return false;
  const found = gatherTarget(state);
  if (found === null) return false;
  const node = found.node;
  const info = RESOURCE_INFO[node.kind];
  const pay = gatherYield(state, node);
  const p = state.player;
  const dx = node.x - p.x;
  const dy = node.y - p.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  p.facing.x = dx / len;
  p.facing.y = dy / len;
  p.gatherAnim = 0.26;
  state.gatherCd = node.kind === 'rock' ? GATHER_COOLDOWN + 0.12 : GATHER_COOLDOWN;

  node.amount -= 1;
  node.hit = 0.18;
  p.inventory[pay.item] = (p.inventory[pay.item] ?? 0) + pay.amount;
  state.stats.gathered += pay.amount;
  state.pickPulse = { id: pay.item, t: 0.32 };

  const colours = {
    tree: ['#8a5a3c', '#c58a58'],
    rock: ['#8f8f86', '#c8c8bc'],
    bush: ['#d84f4f', '#9fc26b'],
    mushroom: ['#d8c39a', '#c58a58'],
  };
  const c = colours[node.kind] ?? colours.tree;
  spawnBurst(state, node.x, node.y - 10, node.kind === 'tree' ? 10 : 6, {
    color: c[0],
    kind: node.kind === 'tree' ? 'leaf' : 'dust',
    speed: 55,
    life: 0.55,
    jitter: 12,
  });
  spawnBurst(state, node.x, node.y - 8, 3, { color: c[1], kind: 'spark', speed: 35, life: 0.35 });
  spawnText(state, `+${pay.amount} ${info.resource}`, node.x, node.y - node.r - 16, '#ffe6c0');

  const sound = node.kind === 'tree' ? 'chop' : node.kind === 'rock' ? 'mine' : 'pick';
  state.audio?.play(sound);
  // A soft collect blip rides under the tool sound so the gain is audible, not just visual.
  if (node.kind === 'bush' || node.kind === 'mushroom') state.audio?.play('pickup');

  if (node.amount <= 0) {
    node.depleted = true;
    node.amount = 0;
    node.regrowAt = state.elapsed + 105 + ((node.id * 47) % 90);
    spawnBurst(state, node.x, node.y - 8, 14, { color: '#6b5a44', kind: 'dust', speed: 65, life: 0.8 });
  }
  return true;
}

/** Hold-to-gather with a short swing cooldown. */
export function tickGather(state, dt, holding) {
  state.gatherCd = Math.max(0, (state.gatherCd ?? 0) - dt);
  if (holding && state.gatherCd <= 0) tryGather(state);
}
