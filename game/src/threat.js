// threat.js — the wolves: when they wake, how light and shelter turn them, and how a spear answers.

import { WOLF_SPEED } from './config.js';
import { findOpenPoint, clamp } from './world.js';
import { createWolf, damagePlayer, moveWithCollision } from './entities.js';
import { lightSources, inShelter } from './build.js';
import { spawnBurst, spawnSlash, spawnText } from './fx.js';
import { isNight } from './daynight.js';

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function initThreat(state) {
  state.threat = { spawnCd: 4.2, howlCd: 0, wolvesThisNight: 0, banner: '' };
  state.wolves = state.wolves ?? [];
  return state.threat;
}

function fearPoint(state, wolf) {
  // The nearest fire or occupied shelter pushes a wolf away.
  let best = null;
  let bestD = Infinity;
  for (const s of state.structures) {
    if (s.kind === 'campfire') {
      const radius = 72 + 112 * Math.min(1, s.fuel / s.maxFuel);
      if (radius <= 0 || !s.lit) continue;
      const d = Math.hypot(s.x - wolf.x, s.y - wolf.y);
      if (d < radius + 54 && d < bestD) {
        bestD = d;
        best = s;
      }
    } else if (s.kind === 'shelter') {
      const p = state.player;
      if (!inShelter(state, p.x, p.y)) continue;
      const d = Math.hypot(s.x - wolf.x, s.y - wolf.y);
      if (d < s.r + 64 && d < bestD) {
        bestD = d;
        best = s;
      }
    }
  }
  return best;
}

/** How far the player is from any warm or sheltered spot: drives wolf courage. */
export function playerExposure(state) {
  const p = state.player;
  let best = 560;
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit && s.fuel > 0) {
      const radius = 72 + 112 * Math.min(1, s.fuel / s.maxFuel);
      best = Math.min(best, Math.max(0, Math.hypot(s.x - p.x, s.y - p.y) - radius * 0.85));
    } else if (s.kind === 'shelter') {
      best = Math.min(best, Math.max(0, Math.hypot(s.x - p.x, s.y - p.y) - s.r));
    }
  }
  return best;
}

function spawnNightWolf(state, rng) {
  const p = state.player;
  let point = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    point = findOpenPoint(state.world, p.x, p.y, 430, 720, rng, 26);
    let lit = false;
    for (const light of lightSources(state)) {
      if (Math.hypot(point.x - light.x, point.y - light.y) < light.radius + 90) lit = true;
    }
    if (!lit) break;
  }
  if (!point) return null;
  const wolf = createWolf(point.x, point.y, rng, state.dayNight.day);
  state.wolves.push(wolf);
  state.threat.wolvesThisNight += 1;
  state.threat.banner = 'A howl rises from the trees';
  if (state.threat.howlCd <= 0) {
    state.audio?.play('howl');
    state.threat.howlCd = 9;
  }
  return wolf;
}

export function updateThreat(state, dt) {
  const threat = state.threat ?? initThreat(state);
  threat.howlCd = Math.max(0, threat.howlCd - dt);
  const night = isNight(state);
  const p = state.player;
  const rng = state.rng;
  const day = state.dayNight.day;

  if (!night) {
    if (state.wolves.length > 0) {
      let any = false;
      for (const wolf of state.wolves) {
        wolf.retreat = true;
        any = true;
      }
      if (any) threat.banner = 'Dawn — the wolves slip away';
    }
    threat.spawnCd = 5;
  } else if (p.alive) {
    const target = Math.min(6, 2 + Math.floor((day - 1) * 0.5));
    if (state.wolves.length < target) {
      threat.spawnCd -= dt;
      if (threat.spawnCd <= 0) {
        spawnNightWolf(state, rng);
        threat.spawnCd = Math.max(2.6, 7.2 - day * 0.55) + rng() * 2.2;
      }
    } else {
      threat.spawnCd = Math.min(threat.spawnCd, 3.5);
    }
  }

  const exposure = playerExposure(state);
  const courage = clamp(exposure / 430, 0.1, 1);
  const survivors = [];

  for (const wolf of state.wolves) {
    wolf.anim += dt;
    wolf.hit = Math.max(0, wolf.hit - dt);
    wolf.biteCd = Math.max(0, wolf.biteCd - dt);
    let alive = true;

    if (night && !wolf.retreat) {
      const fear = fearPoint(state, wolf);
      if (fear) {
        const dx = wolf.x - fear.x;
        const dy = wolf.y - fear.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        wolf.state = 'flee';
        wolf.angle = Math.atan2(dy, dx);
        const speed = WOLF_SPEED * 1.16;
        moveWithCollision(state, wolf, (dx / d) * speed * dt, (dy / d) * speed * dt, wolf.r);
      } else {
        const dx = p.x - wolf.x;
        const dy = p.y - wolf.y;
        const dist = Math.max(0.001, Math.hypot(dx, dy));
        const desired = Math.atan2(dy, dx) + Math.sin(wolf.anim * 1.7 + wolf.growl) * 0.22;
        wolf.angle += angleDelta(desired, wolf.angle) * Math.min(1, dt * 5.6);
        wolf.state = dist < 300 ? 'charge' : 'stalk';
        const speed = WOLF_SPEED * (0.72 + courage * 0.48);
        const stepX = Math.cos(wolf.angle) * speed * dt;
        const stepY = Math.sin(wolf.angle) * speed * dt;
        let sepX = 0;
        let sepY = 0;
        for (const other of state.wolves) {
          if (other === wolf) continue;
          const od = Math.hypot(other.x - wolf.x, other.y - wolf.y);
          if (od < 44 && od > 1) {
            sepX += ((wolf.x - other.x) / od) * 18 * dt;
            sepY += ((wolf.y - other.y) / od) * 18 * dt;
          }
        }
        const moved = moveWithCollision(state, wolf, stepX + sepX, stepY + sepY, wolf.r);
        if (!moved) {
          moveWithCollision(state, wolf, Math.cos(wolf.angle + Math.PI / 2) * speed * dt * 0.7, Math.sin(wolf.angle + Math.PI / 2) * speed * dt * 0.7, wolf.r);
        }

        if (dist < wolf.r + p.r + 4 && wolf.biteCd <= 0 && p.alive) {
          const bite = 7.5 + courage * 5 + Math.min(3, day * 0.35);
          wolf.biteCd = 1.15 + rng() * 0.35;
          wolf.state = 'bite';
          wolf.hit = 0.12;
          const push = 16;
          moveWithCollision(state, p, (p.x - wolf.x) / Math.max(1, dist) * push, (p.y - wolf.y) / Math.max(1, dist) * push, p.r, true);
          spawnBurst(state, p.x, p.y - 8, 9, { color: '#a23a32', kind: 'dust', speed: 65, life: 0.5, gravity: 40 });
          spawnBurst(state, p.x, p.y - 10, 4, { color: '#f4e8d0', kind: 'spark', speed: 95, life: 0.24 });
          spawnText(state, `-${Math.round(bite)}`, p.x, p.y - 40, '#e0705e');
          damagePlayer(state, bite, 'wolves');
          state.audio?.play('bite');
        } else if (wolf.state === 'charge' && wolf.growl < dt && rng() < 0.006) {
          state.audio?.play('growl');
        }
        wolf.growl = (wolf.growl + dt * 0.7) % 5;
      }
    } else {
      wolf.retreat = true;
      wolf.fade -= dt * 0.55;
      const dx = wolf.x - p.x;
      const dy = wolf.y - p.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      moveWithCollision(state, wolf, (dx / d) * 95 * dt, (dy / d) * 95 * dt, wolf.r);
      if (wolf.fade <= 0) alive = false;
    }

    if (alive) survivors.push(wolf);
  }
  state.wolves = survivors;

  if (state.wolves.length === 0 && !night) {
    state.threat.wolvesThisNight = 0;
  }
}

/** Space bar: a spear thrust (or axe, or bare fists) in the facing arc. */
export function playerAttack(state) {
  const p = state.player;
  if (!p.alive || p.attackCd > 0) return false;
  let weapon = 'fists';
  let range = 44;
  let arc = 1.15;
  let damage = 6;
  if (p.tools.spear) {
    weapon = 'spear';
    range = 68;
    arc = 1.5;
    damage = 27;
  } else if (p.tools.axe) {
    weapon = 'axe';
    range = 52;
    arc = 1.35;
    damage = 13;
  }

  let target = null;
  let bestD = range + 42;
  for (const wolf of state.wolves) {
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    if (d < bestD) {
      bestD = d;
      target = wolf;
    }
  }
  if (target) {
    p.facing.x = (target.x - p.x) / Math.max(1, Math.hypot(target.x - p.x, target.y - p.y));
    p.facing.y = (target.y - p.y) / Math.max(1, Math.hypot(target.x - p.x, target.y - p.y));
  }
  const facingAngle = Math.atan2(p.facing.y, p.facing.x);
  p.attackCd = weapon === 'spear' ? 0.46 : weapon === 'axe' ? 0.54 : 0.5;
  p.attackAnim = 0.2;
  p.selected = weapon === 'fists' ? p.selected : weapon;
  state.audio?.play('swing');
  spawnSlash(state, p.x + p.facing.x * 16, p.y - 8 + p.facing.y * 10, facingAngle, range, weapon === 'spear' ? '#ffe6c0' : '#d8c39a');

  let hitAny = false;
  const survivors = [];
  for (const wolf of state.wolves) {
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const d = Math.hypot(dx, dy);
    const inArc = Math.abs(angleDelta(Math.atan2(dy, dx), facingAngle)) < arc * 0.5;
    if (d < range + wolf.r && inArc) {
      hitAny = true;
      wolf.health -= damage;
      wolf.hit = 0.16;
      const push = 24;
      wolf.x += (dx / Math.max(1, d)) * push;
      wolf.y += (dy / Math.max(1, d)) * push;
      spawnBurst(state, wolf.x, wolf.y - 8, 8, { color: '#a23a32', kind: 'dust', speed: 70, life: 0.45, gravity: 30 });
      if (wolf.health <= 0) {
        state.stats.kills += 1;
        p.inventory.pelt = (p.inventory.pelt ?? 0) + 1;
        spawnBurst(state, wolf.x, wolf.y - 10, 16, { color: '#5a4a3a', kind: 'dust', speed: 85, life: 0.8 });
        spawnText(state, '+1 wolf pelt', wolf.x, wolf.y - 34, '#ffd27a');
      } else {
        spawnText(state, `-${damage}`, wolf.x, wolf.y - 34, '#ffe2b0', 0.82);
        survivors.push(wolf);
      }
    } else {
      survivors.push(wolf);
    }
  }
  state.wolves = survivors;
  if (hitAny) {
    state.camera.shake = Math.max(state.camera.shake, 4.5);
    state.audio?.play('hit');
  }
  return hitAny;
}

/** Put a wolf in the scene for a staged screenshot, bypassing the spawn clock. */
export function stageWolf(state, x, y, seed) {
  const wolf = createWolf(x, y, () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), state.dayNight.day);
  wolf.angle = Math.atan2(state.player.y - y, state.player.x - x);
  state.wolves.push(wolf);
  return wolf;
}

/** A gentle accessor for the HUD: where is the nearest wolf? */
export function nearestWolfTo(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const wolf of state.wolves) {
    const d = Math.hypot(wolf.x - x, wolf.y - y);
    if (d < bestD) {
      bestD = d;
      best = wolf;
    }
  }
  return best;
}
