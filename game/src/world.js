// world.js — the seeded tile map, its resource nodes and collision queries.
// Generation is deterministic: the same seed always grows the same hollow.

import {
  WORLD_COLS,
  WORLD_ROWS,
  WORLD_W,
  WORLD_H,
  TILE,
  GRASS,
  MEADOW,
  DIRT,
  WATER,
  STONE,
} from './config.js';

// ---------------------------------------------------------------- deterministic numbers

/** A small fast PRNG; every random choice in a run comes from one of these. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0..1 hash of two integers and a seed. */
export function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 362437);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** Bilinear value noise, 0..1. */
export function noise2(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  const top = a + (b - a) * xf;
  const bottom = c + (d - c) * xf;
  return top + (bottom - top) * yf;
}

/** Three octaves of value noise, 0..1. */
export function fbm(x, y, seed) {
  return (
    0.55 * noise2(x, y, seed) +
    0.3 * noise2(x * 2.13, y * 2.13, seed + 17) +
    0.15 * noise2(x * 4.37, y * 4.37, seed + 33)
  );
}

// ---------------------------------------------------------------- the map

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function tileIndex(world, x, y) {
  return y * world.cols + x;
}

export function tileAt(world, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= world.cols || ty >= world.rows) return WATER;
  return world.tiles[ty * world.cols + tx];
}

/** Whether a circle at (x, y) touches water or the world's edge. */
export function isWater(world, x, y) {
  return tileAt(world, x, y) === WATER;
}

function bucketKey(tx, ty) {
  return tx * 4096 + ty;
}

function bucketize(world, node) {
  const tx = Math.floor(node.x / TILE);
  const ty = Math.floor(node.y / TILE);
  const key = bucketKey(tx, ty);
  let list = world.buckets.get(key);
  if (!list) {
    list = [];
    world.buckets.set(key, list);
  }
  list.push(node);
}

const NODE_STATS = {
  tree: { amount: 5, trunk: 11, r: 20 },
  rock: { amount: 4, trunk: 15, r: 17 },
  bush: { amount: 4, trunk: 0, r: 14 },
  mushroom: { amount: 3, trunk: 0, r: 10 },
};

/** Add one resource node to a world (used by generation and by the staged screenshot scenes). */
export function addNode(world, kind, x, y, opts = {}) {
  const stats = NODE_STATS[kind] ?? NODE_STATS.tree;
  const node = {
    id: world.nodes.length + 1,
    kind,
    x,
    y,
    r: stats.r,
    trunkR: stats.trunk,
    maxAmount: opts.amount ?? stats.amount,
    amount: opts.amount ?? stats.amount,
    variant: opts.variant ?? Math.floor(hash2(Math.floor(x), Math.floor(y), world.seed + 5) * 3),
    phase: opts.phase ?? hash2(Math.floor(x / 3), Math.floor(y / 3), world.seed + 11) * Math.PI * 2,
    regrowAt: 0,
    depleted: false,
  };
  world.nodes.push(node);
  bucketize(world, node);
  return node;
}

/** Grow a fresh world from a numeric seed. */
export function createWorld(seed) {
  const rng = mulberry32(seed >>> 0);
  const world = {
    seed: seed >>> 0,
    cols: WORLD_COLS,
    rows: WORLD_ROWS,
    tile: TILE,
    width: WORLD_W,
    height: WORLD_H,
    tiles: new Uint8Array(WORLD_COLS * WORLD_ROWS),
    nodes: [],
    buckets: new Map(),
    spawn: { x: (WORLD_COLS / 2) * TILE, y: (WORLD_ROWS / 2) * TILE },
    rng,
  };
  const cx = WORLD_COLS / 2;
  const cy = WORLD_ROWS / 2;

  for (let y = 0; y < WORLD_ROWS; y++) {
    for (let x = 0; x < WORLD_COLS; x++) {
      const elev = fbm(x * 0.085, y * 0.085, world.seed);
      const moist = fbm(x * 0.15 + 13.7, y * 0.15 + 4.2, world.seed + 91);
      let tile = GRASS;
      if (elev < 0.345) tile = WATER;
      else if (elev > 0.635) tile = STONE;
      else if (moist < 0.39) tile = DIRT;
      else if (moist > 0.585) tile = MEADOW;
      const d = Math.hypot(x - cx, y - cy);
      if (d < 5.4 && tile !== WATER) tile = GRASS; // the starting clearing
      world.tiles[y * WORLD_COLS + x] = tile;
    }
  }

  // Resources: at most one per tile, with jitter, never inside the clearing.
  for (let y = 1; y < WORLD_ROWS - 1; y++) {
    for (let x = 1; x < WORLD_COLS - 1; x++) {
      const tile = world.tiles[y * WORLD_COLS + x];
      if (tile === WATER) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d < 7.2) continue;
      const roll = rng();
      let kind = null;
      if (tile === STONE) {
        if (roll < 0.19) kind = 'rock';
        else if (roll < 0.215) kind = 'tree';
      } else if (tile === MEADOW) {
        if (roll < 0.115) kind = 'tree';
        else if (roll < 0.2) kind = 'bush';
        else if (roll < 0.225) kind = 'mushroom';
      } else if (tile === DIRT) {
        if (roll < 0.03) kind = 'rock';
        else if (roll < 0.055) kind = 'bush';
      } else {
        if (roll < 0.075) kind = 'tree';
        else if (roll < 0.108) kind = 'bush';
        else if (roll < 0.13) kind = 'mushroom';
        else if (roll < 0.145) kind = 'rock';
      }
      if (kind === null) continue;
      const nx = x * TILE + TILE * 0.5 + (rng() - 0.5) * TILE * 0.6;
      const ny = y * TILE + TILE * 0.5 + (rng() - 0.5) * TILE * 0.6;
      addNode(world, kind, nx, ny, { amount: NODE_STATS[kind].amount });
    }
  }

  return world;
}

/** Regrow depleted nodes once their timer has passed. */
export function updateWorld(state, dt) {
  for (const node of state.world.nodes) {
    if (node.hit > 0) node.hit = Math.max(0, node.hit - dt);
    if (node.depleted && state.elapsed >= node.regrowAt) {
      node.depleted = false;
      node.amount = node.maxAmount;
    }
  }
}

/** The closest living node of a given kind within range, or null. */
export function nearestNode(world, x, y, maxDist, kind = null) {
  let best = null;
  let bestD = maxDist;
  for (const node of world.nodes) {
    if (node.depleted) continue;
    if (kind !== null && node.kind !== kind) continue;
    const d = Math.hypot(node.x - x, node.y - y) - node.r;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best === null ? null : { node: best, distance: Math.max(0, bestD) };
}

/** Whether a moving circle at (x, y) is blocked by water, the edge, a trunk or boulder. */
export function isBlockedCircle(world, x, y, r) {
  if (x - r < 0 || y - r < 0 || x + r > world.width || y + r > world.height) return true;
  if (tileAt(world, x, y) === WATER) return true;
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const list = world.buckets.get(bucketKey(tx + ox, ty + oy));
      if (!list) continue;
      for (const node of list) {
        if (node.depleted || node.trunkR <= 0) continue;
        if (Math.hypot(node.x - x, node.y - y) < node.trunkR + r) return true;
      }
    }
  }
  return false;
}

/** A point near a tile that is not water, for spawning creatures. */
export function findOpenPoint(world, nearX, nearY, minR, maxR, rng, steps = 40) {
  const base = rng() * Math.PI * 2;
  for (let i = 0; i < steps; i++) {
    const angle = base + (i / steps) * Math.PI * 2;
    const radius = minR + rng() * (maxR - minR);
    const x = clamp(nearX + Math.cos(angle) * radius, 60, world.width - 60);
    const y = clamp(nearY + Math.sin(angle) * radius, 60, world.height - 60);
    if (!isBlockedCircle(world, x, y, 18)) return { x, y };
  }
  return { x: nearX + minR, y: nearY };
}

export { clamp };
