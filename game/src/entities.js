// entities.js — the bodies that live in the hollow: the player, wolves and rabbits,
// plus shared movement and damage helpers.

import { MAX_HEALTH, MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED, WOLF_MAX_HEALTH, WOLF_RADIUS } from './config.js';
import { isBlockedCircle, clamp } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    r: PLAYER_RADIUS,
    speed: PLAYER_SPEED,
    facing: { x: 0, y: 1 },
    moving: false,
    walkT: 0,
    health: MAX_HEALTH,
    maxHealth: MAX_HEALTH,
    hunger: MAX_HUNGER,
    maxHunger: MAX_HUNGER,
    inventory: { wood: 0, stone: 0, berry: 0, mushroom: 0, roasted: 0, pelt: 0 },
    tools: { axe: false, spear: false },
    selected: 'hands',
    attackCd: 0,
    attackAnim: 0,
    gatherAnim: 0,
    cookAnim: 0,
    hurt: 0,
    alive: true,
    stepDust: 0,
  };
}

/** Structures that physically stop a body: campfires and workbenches. Shelters stay walkable. */
function structureBlocks(state, x, y, r) {
  for (const s of state.structures) {
    if (s.kind === 'shelter') continue;
    const rad = s.kind === 'campfire' ? 17 : s.kind === 'workbench' ? 20 : 0;
    if (rad > 0 && Math.hypot(s.x - x, s.y - y) < rad + r) return true;
  }
  return false;
}

/** Move one circle, resolving each axis on its own so bodies slide along trunks and walls. */
export function moveWithCollision(state, body, dx, dy, radius, useStructures = false) {
  let moved = false;
  if (dx !== 0 && !isBlockedCircle(state.world, body.x + dx, body.y, radius)) {
    if (!useStructures || !structureBlocks(state, body.x + dx, body.y, radius)) {
      body.x += dx;
      moved = true;
    }
  }
  if (dy !== 0 && !isBlockedCircle(state.world, body.x, body.y + dy, radius)) {
    if (!useStructures || !structureBlocks(state, body.x, body.y + dy, radius)) {
      body.y += dy;
      moved = true;
    }
  }
  body.x = clamp(body.x, radius, state.world.width - radius);
  body.y = clamp(body.y, radius, state.world.height - radius);
  return moved;
}

/** Advance the player from an input direction (both components -1..1). */
export function updatePlayer(state, dx, dy, dt) {
  const p = state.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.attackAnim = Math.max(0, p.attackAnim - dt);
  p.gatherAnim = Math.max(0, p.gatherAnim - dt);
  p.cookAnim = Math.max(0, p.cookAnim - dt);
  p.hurt = Math.max(0, p.hurt - dt);

  const len = Math.hypot(dx, dy);
  p.moving = len > 0.01;
  if (p.moving) {
    dx /= len;
    dy /= len;
    p.facing.x = dx;
    p.facing.y = dy;
    const speed = p.speed * (p.attackAnim > 0 ? 0.55 : 1) * (p.cookAnim > 0 ? 0.7 : 1);
    moveWithCollision(state, p, dx * speed * dt, dy * speed * dt, p.r, true);
    p.walkT += dt * 11;
    p.stepDust -= dt;
    if (p.stepDust <= 0) {
      p.stepDust = 0.24;
      state.tread = (state.tread ?? 0) + 1;
    }
  } else {
    p.walkT *= Math.max(0, 1 - dt * 8);
  }
}

/** A rabbit: harmless company that makes the day feel alive. */
export function createRabbit(x, y, rng) {
  return {
    x,
    y,
    r: 7,
    angle: rng() * Math.PI * 2,
    timer: 1 + rng() * 3,
    hop: rng(),
    speed: 0,
  };
}

export function updateRabbits(state, dt) {
  const p = state.player;
  for (const rabbit of state.rabbits) {
    let fleeX = 0;
    let fleeY = 0;
    let danger = 0;
    const pd = Math.hypot(rabbit.x - p.x, rabbit.y - p.y);
    if (pd < 165) {
      fleeX = (rabbit.x - p.x) / Math.max(1, pd);
      fleeY = (rabbit.y - p.y) / Math.max(1, pd);
      danger = 1;
    }
    for (const wolf of state.wolves) {
      const d = Math.hypot(rabbit.x - wolf.x, rabbit.y - wolf.y);
      if (d < 130 && d > 1) {
        fleeX += (rabbit.x - wolf.x) / d;
        fleeY += (rabbit.y - wolf.y) / d;
        danger = 1;
      }
    }
    if (danger > 0) {
      const len = Math.max(0.001, Math.hypot(fleeX, fleeY));
      rabbit.angle = Math.atan2(fleeY / len, fleeX / len);
      rabbit.speed = 122;
    } else {
      rabbit.timer -= dt;
      if (rabbit.timer <= 0) {
        rabbit.timer = 1.4 + ((rabbit.hop * 997) % 1) * 3.2;
        rabbit.angle += 1.7 + ((rabbit.hop * 131) % 1) * 2.6;
      }
      rabbit.speed *= Math.max(0, 1 - dt * 4);
      rabbit.hop += dt * 4.4;
    }
    if (danger > 0) rabbit.hop += dt * 12;
    const vx = Math.cos(rabbit.angle) * rabbit.speed * dt;
    const vy = Math.sin(rabbit.angle) * rabbit.speed * dt;
    moveWithCollision(state, rabbit, vx, vy, rabbit.r);
    rabbit.hop = (rabbit.hop + dt * 2) % 100;
  }
}

/** A night wolf. threat.js drives its mind; entities.js only makes the body. */
export function createWolf(x, y, rng, day = 1) {
  return {
    x,
    y,
    r: WOLF_RADIUS,
    health: WOLF_MAX_HEALTH + Math.min(12, (day - 1) * 3),
    maxHealth: WOLF_MAX_HEALTH + Math.min(12, (day - 1) * 3),
    angle: rng() * Math.PI * 2,
    state: 'stalk',
    biteCd: 0.5 + rng() * 0.8,
    anim: rng() * 10,
    growl: rng() * 4,
    hit: 0,
    retreat: false,
    fade: 1,
  };
}

export function damagePlayer(state, amount, cause) {
  const p = state.player;
  if (!p.alive) return;
  p.health = Math.max(0, p.health - amount);
  p.hurt = 0.55;
  state.damageFlash = 0.5;
  state.hitPulse = 0.55;
  state.lastCause = cause;
  state.camera.shake = Math.max(state.camera.shake, Math.min(14, 5 + amount * 0.5));
  if (p.health <= 0) killPlayer(state, cause);
}

export function killPlayer(state, cause) {
  if (!state.player.alive) return;
  state.player.alive = false;
  state.player.health = 0;
  state.mode = 'gameover';
  state.deathCause = cause;
  state.deathAt = state.clock;
  state.camera.shake = 16;
  state.audio?.play('death');
}
