// shots.js — stage one still, seeded frame per screenshot mode.
// It only arranges real state; the normal renderer paints it. No animation loop runs.

import { MAX_HEALTH, MAX_HUNGER } from './config.js';
import { createState } from './session.js';
import { addNode } from './world.js';
import { addStructure } from './build.js';
import { stageWolf } from './threat.js';
import { setWeather, spawnBurst, spawnText } from './fx.js';
import { snapCamera } from './camera.js';

function stock(state, inv) {
  Object.assign(state.player.inventory, inv);
}

function baseAround(state, variant) {
  const p = state.player;
  const w = state.world;
  if (variant === 'night') {
    addStructure(state, 'campfire', p.x - 92, p.y + 18, { fuel: 92 });
    addStructure(state, 'workbench', p.x + 252, p.y + 62);
    addStructure(state, 'shelter', p.x + 178, p.y - 208, { angle: -0.12 });
    addNode(w, 'tree', p.x - 356, p.y - 96);
    addNode(w, 'tree', p.x - 292, p.y + 226);
    addNode(w, 'tree', p.x + 404, p.y - 44);
    addNode(w, 'rock', p.x - 404, p.y + 118);
    addNode(w, 'bush', p.x + 386, p.y + 212);
    addNode(w, 'mushroom', p.x - 218, p.y - 120);
  } else if (variant === 'craft') {
    addStructure(state, 'workbench', p.x + 62, p.y + 20);
    addStructure(state, 'campfire', p.x - 500, p.y + 148, { fuel: 82 });
    addStructure(state, 'shelter', p.x - 380, p.y - 300, { angle: 0.16 });
    addNode(w, 'tree', p.x - 548, p.y - 178);
    addNode(w, 'tree', p.x + 548, p.y - 210);
    addNode(w, 'rock', p.x + 566, p.y + 84);
    addNode(w, 'bush', p.x + 520, p.y + 268);
  } else if (variant === 'title') {
    addStructure(state, 'campfire', p.x + 76, p.y + 34, { fuel: 104 });
    addStructure(state, 'shelter', p.x - 188, p.y - 162, { angle: -0.18 });
    addStructure(state, 'workbench', p.x + 254, p.y + 54);
    addNode(w, 'tree', p.x - 384, p.y + 62);
    addNode(w, 'tree', p.x + 372, p.y - 190);
    addNode(w, 'tree', p.x - 268, p.y + 262);
    addNode(w, 'bush', p.x + 330, p.y + 178);
    addNode(w, 'rock', p.x - 330, p.y - 78);
  } else {
    addStructure(state, 'campfire', p.x - 118, p.y + 44, { fuel: 86 });
    addStructure(state, 'workbench', p.x + 120, p.y + 36);
    addStructure(state, 'shelter', p.x + 16, p.y - 198, { angle: -0.1 });
    addNode(w, 'tree', p.x - 360, p.y - 20);
    addNode(w, 'tree', p.x - 302, p.y - 162);
    addNode(w, 'tree', p.x + 332, p.y - 128);
    addNode(w, 'tree', p.x + 408, p.y + 52);
    addNode(w, 'tree', p.x + 252, p.y + 232);
    addNode(w, 'rock', p.x - 422, p.y + 124);
    addNode(w, 'bush', p.x - 208, p.y + 96);
    addNode(w, 'bush', p.x + 56, p.y + 34);
    addNode(w, 'bush', p.x + 286, p.y + 116);
    addNode(w, 'mushroom', p.x + 64, p.y + 150);
    addNode(w, 'mushroom', p.x - 58, p.y - 96);
    const stump = addNode(w, 'tree', p.x - 320, p.y + 176);
    stump.depleted = true;
    stump.amount = 0;
  }
}

function embers(state, x, y) {
  spawnBurst(state, x, y - 12, 7, { color: '#ffb35c', kind: 'ember', speed: 30, life: 0.9, jitter: 5 });
}

export function stageShot(mode, seed = 1) {
  const state = createState(seed, mode === 'title' ? 'title' : 'play');
  state.shot = true;
  state.audio = null;
  state.menu = null;
  state.placing = null;
  state.deathCause = null;

  if (mode === 'title') {
    state.mode = 'title';
    state.dayNight.t = 0.565;
    state.dayNight.day = 2;
    state.time = 22.4;
    state.player.x = state.world.spawn.x - 20;
    state.player.y = state.world.spawn.y + 64;
    state.player.facing = { x: 0.2, y: -1 };
    state.player.selected = 'spear';
    state.player.tools = { axe: true, spear: true };
    stock(state, { wood: 14, stone: 8, berry: 3, mushroom: 2, roasted: 1, pelt: 1 });
    baseAround(state, 'title');
    setWeather(state, 'mist', 0.28);
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) embers(state, fire.x, fire.y);
    stageWolf(state, state.player.x + 326, state.player.y - 146, 7);
    stageWolf(state, state.player.x - 344, state.player.y + 178, 11);
    state.camera.shake = 0;
    snapCamera(state);
    state.prompt = '';
    return state;
  }

  if (mode === 'day') {
    state.mode = 'play';
    const p = state.player;
    state.dayNight.t = 0.325;
    state.dayNight.day = 2;
    state.time = 12.8;
    state.player.facing = { x: 0.72, y: 0.42 };
    state.player.selected = 'axe';
    state.player.tools = { axe: true, spear: true };
    state.player.health = 88;
    state.player.hunger = 64;
    state.player.gatherAnim = 0.18;
    stock(state, { wood: 23, stone: 14, berry: 6, mushroom: 3, roasted: 2, pelt: 1 });
    baseAround(state, 'day');
    setWeather(state, 'clear', 0.3);
    state.stats = { days: 2, gathered: 31, crafted: 2, built: 3, kills: 1, eaten: 3 };
    state.comfort = 'warm';
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) embers(state, fire.x, fire.y);
    spawnBurst(state, p.x + 56, p.y + 34, 7, { color: '#d84f4f', kind: 'leaf', speed: 46, life: 0.6, jitter: 12 });
    spawnText(state, '+2 berries', p.x + 94, p.y - 4, '#ffe6c0');
    state.camera.shake = 0;
    snapCamera(state);
    state.prompt = 'E  —  Gather Emberberries  ·  hold';
    return state;
  }

  if (mode === 'night') {
    state.mode = 'play';
    state.dayNight.t = 0.79;
    state.dayNight.day = 2;
    state.time = 41.6;
    state.player.facing = { x: -0.4, y: -1 };
    state.player.selected = 'spear';
    state.player.tools = { axe: true, spear: true };
    state.player.health = 44;
    state.player.hunger = 27;
    state.player.hurt = 0.25;
    stock(state, { wood: 7, stone: 5, berry: 1, mushroom: 2, roasted: 1, pelt: 2 });
    baseAround(state, 'night');
    setWeather(state, 'mist', 0.5);
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) embers(state, fire.x, fire.y);
    const w1 = stageWolf(state, state.player.x - 300, state.player.y - 100, 5);
    const w2 = stageWolf(state, state.player.x + 300, state.player.y - 140, 13);
    const w3 = stageWolf(state, state.player.x + 250, state.player.y + 180, 21);
    w1.state = 'charge';
    w2.state = 'charge';
    w3.state = 'stalk';
    state.stats = { days: 2, gathered: 24, crafted: 2, built: 3, kills: 0, eaten: 2 };
    state.comfort = 'warm';
    state.camera.shake = 0.4;
    snapCamera(state);
    state.camera.shake = 0.4;
    state.prompt = 'SPACE  —  strike the wolf';
    return state;
  }

  // craft
  state.mode = 'play';
  state.dayNight.t = 0.3;
  state.dayNight.day = 2;
  state.time = 9.2;
  state.player.facing = { x: 1, y: 0 };
  state.player.selected = 'hands';
  state.player.tools = { axe: false, spear: false };
  state.player.health = MAX_HEALTH;
  state.player.hunger = MAX_HUNGER - 20;
  stock(state, { wood: 19, stone: 12, berry: 4, mushroom: 2, roasted: 1, pelt: 0 });
  baseAround(state, 'craft');
  setWeather(state, 'ash', 0.34);
  state.stats = { days: 2, gathered: 22, crafted: 0, built: 2, kills: 0, eaten: 1 };
  state.comfort = 'warm';
  state.menu = { tab: 'craft', hover: 'spear', tabHover: 'craft' };
  state.camera.shake = 0;
  snapCamera(state);
  state.prompt = '';
  return state;
}
