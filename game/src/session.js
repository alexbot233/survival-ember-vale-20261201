// session.js — assembles one run: world, body, clock, wolves, rabbits and the bookkeeping.

import { START_TIME } from './config.js';
import { createWorld, mulberry32, findOpenPoint } from './world.js';
import { createPlayer, createRabbit } from './entities.js';
import { createCamera } from './camera.js';
import { createDayNight } from './daynight.js';
import { createWeather } from './fx.js';
import { initThreat } from './threat.js';

export function createState(seed, mode = 'play') {
  const world = createWorld(seed >>> 0);
  const rng = mulberry32((seed ^ 0x51ed270b) >>> 0);
  const player = createPlayer(world.spawn.x, world.spawn.y + 26);
  const state = {
    seed: seed >>> 0,
    mode,
    world,
    player,
    camera: createCamera(),
    dayNight: createDayNight(START_TIME, 1),
    weather: createWeather(seed),
    particles: [],
    texts: [],
    fxRng: mulberry32((seed ^ 0x9e3779b9) >>> 0),
    rng,
    structures: [],
    wolves: [],
    rabbits: [],
    stats: { days: 1, gathered: 0, crafted: 0, built: 0, kills: 0, eaten: 0 },
    menu: null,
    placing: null,
    gatherCd: 0,
    cookCd: 0,
    elapsed: 0,
    clock: 0,
    time: 0,
    comfort: null,
    warmth: 0,
    deathCause: null,
    deathAt: 0,
    message: null,
    banner: '',
    damageFlash: 0,
    prompt: '',
    audio: null,
    input: null,
    shot: false,
  };
  state.camera.x = player.x;
  state.camera.y = player.y;
  initThreat(state);
  for (let i = 0; i < 9; i++) {
    const point = findOpenPoint(world, world.spawn.x, world.spawn.y, 230, 820, rng, 30);
    state.rabbits.push(createRabbit(point.x, point.y, rng));
  }
  return state;
}
