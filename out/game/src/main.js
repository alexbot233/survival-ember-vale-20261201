// main.js — boots the canvas, owns the loop, and turns keys and clicks into a run.
// Shot mode stages one still frame instead of starting the loop.

import {
  VIEW_W, VIEW_H, RESOURCE_INFO, BUILD_RECIPES,
} from './config.js';
import { createState } from './session.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { audio } from './audio.js';
import { updateDayNight, clockString, isNight } from './daynight.js';
import { updateWorld } from './world.js';
import { updatePlayer, updateRabbits } from './entities.js';
import { tickGather, gatherTarget } from './gather.js';
import { updateHunger, useHotbarSlot } from './hunger.js';
import { updateThreat, playerAttack, nearestWolfTo } from './threat.js';
import { updateFx, fireSparks, spawnText } from './fx.js';
import {
  updateBuild, nearestStructure, canAfford, feedFire, cookAtFire,
} from './build.js';
import { craft, workbenchNear } from './craft.js';
import { place, canPlace } from './build.js';
import { updateCamera, snapCamera, screenToWorld } from './camera.js';
import { drawHud, drawMenu, menuHit } from './hud.js';
import { drawTitle, drawGameOver, restartButton } from './screens.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const statusEl = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = createInput(canvas);
input.onGesture(() => audio.unlock());

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const hasSeedParam = Number.isFinite(seedParam) && seedParam > 0;
const baseSeed = hasSeedParam ? Math.floor(seedParam) : 1;

let state = null;
let fade = 0;
let statusTimer = 0;
let runCount = 0;
let usedSeed = false;
let last = 0;

function nextSeed() {
  runCount += 1;
  return (Date.now() ^ Math.imul(runCount, 0x9e3779b9)) >>> 0;
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function restart(seed = nextSeed()) {
  state = createState(seed, 'play');
  state.audio = audio;
  state.input = input;
  fade = 0.55;
  state.camera.shake = 0;
  snapCamera(state);
  setStatus('Ember Hollow. A run has begun.');
}

function startGame() {
  audio.unlock();
  audio.play('ui');
  const seed = hasSeedParam && !usedSeed ? baseSeed : nextSeed();
  usedSeed = true;
  restart(seed);
}

// ---------------------------------------------------------------- menus and build placement

function openMenu(tab) {
  state.menu = { tab, hover: null, tabHover: null };
  audio.play('ui');
}

function closeMenu() {
  state.menu = null;
  state.ghost = null;
  state.placeValid = false;
}

function updateMenuHover() {
  if (!state.menu) return;
  const hit = menuHit(state, input.mouse.x, input.mouse.y);
  state.menu.hover = hit.type === 'card' ? hit.id : null;
  state.menu.tabHover = hit.type === 'tab' ? hit.id : null;
}

function beginPlacing(id) {
  const recipe = BUILD_RECIPES.find((r) => r.id === id);
  if (!recipe) return;
  if (!canAfford(state.player.inventory, recipe.cost)) {
    spawnText(state, 'Not enough materials', state.player.x, state.player.y - 44, '#e8b08a');
    audio.play('ui');
    return;
  }
  state.menu = null;
  state.placing = id;
  updateGhost();
  audio.play('ui');
}

function updateGhost() {
  if (!state.placing) {
    state.ghost = null;
    state.placeValid = false;
    return;
  }
  const w = screenToWorld(state, input.mouse.x, input.mouse.y);
  state.ghost = { x: w.x, y: w.y };
  state.placeValid = canPlace(state, state.placing, w.x, w.y).ok;
}

function handleMenuInput() {
  updateMenuHover();
  if (input.wasPressed('Escape')) {
    closeMenu();
    audio.play('ui');
    return;
  }
  if (input.wasPressed('KeyC')) {
    if (state.menu.tab === 'craft') closeMenu();
    else state.menu.tab = 'craft';
    audio.play('ui');
    return;
  }
  if (input.wasPressed('KeyB')) {
    if (state.menu.tab === 'build') closeMenu();
    else state.menu.tab = 'build';
    audio.play('ui');
    return;
  }
  if (!input.mouse.clicked) return;
  const hit = menuHit(state, input.mouse.x, input.mouse.y);
  if (hit.type === 'tab') {
    state.menu.tab = hit.id;
    audio.play('ui');
  } else if (hit.type === 'close') {
    closeMenu();
    audio.play('ui');
  } else if (hit.type === 'card') {
    if (state.menu.tab === 'craft') {
      craft(state, hit.id);
    } else {
      beginPlacing(hit.id);
    }
  }
}

// ---------------------------------------------------------------- play actions

function fireNear() {
  const found = nearestStructure(state, 'campfire', state.player.x, state.player.y, 82);
  return found ? found.structure : null;
}

function handleActions() {
  if (input.wasPressed('KeyM')) {
    const muted = audio.toggle();
    spawnText(state, muted ? 'Sound muted' : 'Sound on', state.player.x, state.player.y - 52, '#b9a489', 0.8);
  }
  if (state.placing) {
    if (input.wasPressed('Escape') || input.mouse.right) {
      state.placing = null;
      updateGhost();
      audio.play('ui');
      return;
    }
    if (input.mouse.clicked) {
      const ok = place(state, state.placing, state.ghost.x, state.ghost.y);
      if (ok) {
        state.placing = null;
        updateGhost();
      }
    }
    return;
  }
  if (input.wasPressed('KeyC')) {
    openMenu('craft');
    return;
  }
  if (input.wasPressed('KeyB')) {
    openMenu('build');
    return;
  }
  for (let i = 0; i < 5; i++) {
    if (input.wasPressed(`Digit${i + 1}`)) useHotbarSlot(state, i);
  }
  if (input.wasPressed('KeyF')) {
    if (!fireNear()) spawnText(state, 'No campfire within reach', state.player.x, state.player.y - 46, '#e8b08a');
    else cookAtFire(state);
  }
  if (input.wasPressed('KeyG')) {
    if (!fireNear()) spawnText(state, 'No campfire within reach', state.player.x, state.player.y - 46, '#e8b08a');
    else feedFire(state);
  }
  if (input.wasPressed('Space')) playerAttack(state);
}

function movement() {
  let dx = 0;
  let dy = 0;
  if (input.isDown('KeyA') || input.isDown('ArrowLeft')) dx -= 1;
  if (input.isDown('KeyD') || input.isDown('ArrowRight')) dx += 1;
  if (input.isDown('KeyW') || input.isDown('ArrowUp')) dy -= 1;
  if (input.isDown('KeyS') || input.isDown('ArrowDown')) dy += 1;
  return { dx, dy };
}

function updatePrompt() {
  const p = state.player;
  if (state.placing) {
    state.prompt = '';
    return;
  }
  const wolf = nearestWolfTo(state, p.x, p.y);
  if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < 150) {
    state.prompt = p.tools.spear ? 'SPACE  —  strike the wolf' : 'SPACE  —  strike  ·  a spear would reach farther';
    return;
  }
  const found = gatherTarget(state);
  if (found) {
    const info = RESOURCE_INFO[found.node.kind];
    state.prompt = `E  —  ${info.verb}  ·  hold`;
    return;
  }
  const fire = fireNear();
  if (fire && (p.inventory.mushroom ?? 0) > 0) {
    state.prompt = 'F  —  cook ashcaps  ·  G  —  feed fire';
    return;
  }
  if (fire) {
    state.prompt = 'G  —  feed the fire';
    return;
  }
  if (workbenchNear(state)) {
    state.prompt = 'C  —  craft at the workbench';
    return;
  }
  state.prompt = '';
}

function simulate(dt) {
  const { dx, dy } = movement();
  updatePlayer(state, dx, dy, dt);
  tickGather(state, dt, input.isDown('KeyE') && !state.placing);
  updateWorld(state, dt);
  updateBuild(state, dt);
  const prevDay = state.dayNight.day;
  updateDayNight(state.dayNight, dt);
  if (state.dayNight.day !== prevDay) {
    state.stats.days = state.dayNight.day;
    spawnText(state, `Day ${state.dayNight.day}`, state.player.x, state.player.y - 76, '#ffd27a', 1.15);
    state.threat.banner = 'A new day in the hollow';
  }
  updateHunger(state, dt);
  updateThreat(state, dt);
  updateRabbits(state, dt);
  updateFx(state, dt);
  for (const s of state.structures) {
    if (s.kind === 'campfire') fireSparks(state, s, dt);
  }
  updateCamera(state, dt);
  updateGhost();
  updatePrompt();
}

function updatePlay(dt) {
  if (state.menu) {
    handleMenuInput();
    updateFx(state, dt);
    updateCamera(state, dt);
    return;
  }
  handleActions();
  if (state.mode !== 'play' || state.menu) return;
  simulate(dt);
}

function updateGameOver(dt) {
  updateFx(state, dt);
  updateCamera(state, dt);
  if (input.wasPressed('KeyR') || input.wasPressed('Space') || input.wasPressed('Enter')) {
    restart();
    return;
  }
  if (input.mouse.clicked) {
    const r = restartButton();
    const m = input.mouse;
    if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) restart();
  }
}

// ---------------------------------------------------------------- drawing

function drawFrame() {
  render(ctx, state);
  if (state.mode === 'play' || state.mode === 'gameover') {
    drawHud(ctx, state, state.mode === 'play');
    if (state.mode === 'play' && state.menu) drawMenu(ctx, state);
  }
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'gameover') drawGameOver(ctx, state);
  if (fade > 0.001) {
    ctx.fillStyle = `rgba(5,5,9,${Math.min(1, fade)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function updateStatus() {
  if (state.mode === 'title') {
    setStatus('Ember Hollow title screen. Click begin, or press space, to start a run.');
  } else if (state.mode === 'gameover') {
    setStatus(`Run over. You survived ${state.dayNight.day} day${state.dayNight.day === 1 ? '' : 's'}. Press R to begin again.`);
  } else {
    const wolves = state.wolves.length;
    const time = clockString(state.dayNight.t);
    const phase = isNight(state) ? 'night' : 'day';
    setStatus(`Day ${state.dayNight.day}, ${time}, ${phase}. Health ${Math.ceil(state.player.health)}, hunger ${Math.ceil(state.player.hunger)}. ${wolves} ${wolves === 1 ? 'wolf' : 'wolves'} nearby.`);
  }
}

function frame(now) {
  const dt = last === 0 ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (fade > 0.001) fade = Math.max(0, fade - dt * 2.2);
  if (state.mode === 'play') updatePlay(dt);
  else if (state.mode === 'gameover') updateGameOver(dt);
  else if (state.mode === 'title') {
    updateFx(state, dt);
    if (input.mouse.clicked || input.wasPressed('Space') || input.wasPressed('Enter')) startGame();
  }
  statusTimer -= dt;
  if (statusTimer <= 0) {
    statusTimer = 0.5;
    updateStatus();
  }
  drawFrame();
  input.endFrame();
  window.requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot

function bootShot(name, seed) {
  const mode = ['title', 'day', 'night', 'craft'].includes(name) ? name : 'day';
  state = stageShot(mode, seed);
  state.audio = null;
  state.input = null;
  fade = 0;
  document.documentElement.dataset.shot = mode;
  const paint = () => {
    render(ctx, state);
    if (state.mode === 'play') {
      drawHud(ctx, state, true);
      if (state.menu) drawMenu(ctx, state);
    } else if (state.mode === 'title') {
      drawTitle(ctx, state);
    }
  };
  paint();
  const markReady = () => {
    paint();
    window.__shotReady = true;
    setStatus(`Staged ${mode} frame for screenshot.`);
  };
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(markReady).catch(markReady);
  } else {
    markReady();
  }
}

if (shotName) {
  window.__shotReady = false;
  bootShot(shotName, baseSeed);
} else {
  state = stageShot('title', baseSeed);
  state.audio = null;
  state.input = input;
  setStatus('Loading Ember Hollow.');
  window.requestAnimationFrame((now) => {
    last = now;
    window.requestAnimationFrame(frame);
  });
}
