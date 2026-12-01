// render.js — paints the hollow: terrain, resources, structures, people, wolves, light and weather.
// No game rules live here; it only reads state and draws it.

import {
  VIEW_W, VIEW_H, TILE, TILE_COLOURS,
  GRASS, MEADOW, DIRT, WATER, STONE, BUILD_RECIPES,
} from './config.js';
import { hash2, tileAt } from './world.js';
import { applyCamera, viewBounds, worldToScreen } from './camera.js';
import { lightAt, nightColour, warmAt, isNightAt } from './daynight.js';
import { campfireLightRadius } from './build.js';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function inView(state, x, y, margin = 90) {
  const b = viewBounds(state, margin);
  return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1;
}

// ---------------------------------------------------------------- terrain

function drawTerrain(ctx, state) {
  const b = viewBounds(state, 60);
  const x0 = Math.max(0, Math.floor(b.x0 / TILE));
  const y0 = Math.max(0, Math.floor(b.y0 / TILE));
  const x1 = Math.min(state.world.cols - 1, Math.ceil(b.x1 / TILE));
  const y1 = Math.min(state.world.rows - 1, Math.ceil(b.y1 / TILE));
  const world = state.world;
  const t = state.time;

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const tile = world.tiles[ty * world.cols + tx];
      const shades = TILE_COLOURS[tile] ?? TILE_COLOURS[GRASS];
      const v = Math.floor(hash2(tx, ty, world.seed) * shades.length);
      ctx.fillStyle = shades[v];
      ctx.fillRect(tx * TILE - 1, ty * TILE - 1, TILE + 2, TILE + 2);

      if (tile === WATER) {
        ctx.strokeStyle = `rgba(158,199,199,${0.08 + 0.04 * Math.sin(t * 1.2 + tx * 0.7 + ty * 0.4)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 2; i++) {
          const wy = ty * TILE + 14 + i * 18 + Math.sin(t * 1.1 + tx * 0.6 + i) * 3;
          ctx.moveTo(tx * TILE + 5, wy);
          ctx.quadraticCurveTo(tx * TILE + 20, wy - 3, tx * TILE + 42, wy);
        }
        ctx.stroke();
      } else {
        const h = hash2(tx, ty, world.seed + 4);
        if (tile === GRASS || tile === MEADOW) {
          const blades = tile === MEADOW ? 4 : 3;
          ctx.strokeStyle = tile === MEADOW ? 'rgba(122,150,86,0.5)' : 'rgba(92,124,80,0.42)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          for (let i = 0; i < blades; i++) {
            const gx = tx * TILE + 6 + ((h * (i + 3) * 37) % 1) * (TILE - 10);
            const gy = ty * TILE + 12 + ((h * (i + 1) * 53 + 0.13) % 1) * (TILE - 16);
            ctx.moveTo(gx, gy + 5);
            ctx.lineTo(gx + Math.sin(t * 0.7 + gx) * 1.6, gy - 4);
          }
          ctx.stroke();
          if (h > 0.965) {
            ctx.fillStyle = tile === MEADOW ? '#d7c46b' : '#e3dcb0';
            circle(ctx, tx * TILE + 18 + h * 12, ty * TILE + 20 + (h - 0.96) * 200, 1.8);
          }
        } else if (tile === DIRT) {
          if (h > 0.55) {
            ctx.fillStyle = 'rgba(150,124,92,0.35)';
            circle(ctx, tx * TILE + 10 + h * 24, ty * TILE + 12 + ((h * 31) % 1) * 26, 1.6);
          }
        } else if (tile === STONE) {
          if (h > 0.7) {
            ctx.strokeStyle = 'rgba(30,30,28,0.3)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(tx * TILE + 8 + h * 18, ty * TILE + 10);
            ctx.lineTo(tx * TILE + 16 + h * 20, ty * TILE + 36);
            ctx.stroke();
          }
        }
      }

      // A dark lip where land meets water.
      if (tile !== WATER) {
        ctx.fillStyle = 'rgba(12,20,20,0.16)';
        if (tileAt(world, tx * TILE + TILE / 2, ty * TILE - 4) === WATER) ctx.fillRect(tx * TILE, ty * TILE, TILE, 4);
        if (tileAt(world, tx * TILE + TILE / 2, ty * TILE + TILE + 4) === WATER) ctx.fillRect(tx * TILE, ty * TILE + TILE - 4, TILE, 4);
        if (tileAt(world, tx * TILE - 4, ty * TILE + TILE / 2) === WATER) ctx.fillRect(tx * TILE, ty * TILE, 4, TILE);
        if (tileAt(world, tx * TILE + TILE + 4, ty * TILE + TILE / 2) === WATER) ctx.fillRect(tx * TILE + TILE - 4, ty * TILE, 4, TILE);
      }
    }
  }
}

// ---------------------------------------------------------------- resources

function drawTree(ctx, node, state) {
  const sway = Math.sin(state.time * 0.85 + node.phase) * 1.9;
  ctx.fillStyle = 'rgba(8,12,10,0.30)';
  ctx.beginPath();
  ctx.ellipse(node.x + 7, node.y + 7, 30, 11, 0.12, 0, TAU);
  ctx.fill();
  if (node.depleted) {
    ctx.fillStyle = '#4b3527';
    roundRect(ctx, node.x - 9, node.y - 14, 18, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#6c4b32';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y - 14, 9, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#3a2a20';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(node.x + (i - 1) * 3, node.y - 14, 4 + i * 2, 0.2, 2.6);
      ctx.stroke();
    }
    return;
  }
  const trunkH = 34;
  ctx.fillStyle = '#523a2a';
  roundRect(ctx, node.x - 7, node.y - trunkH, 14, trunkH + 8, 4);
  ctx.fill();
  ctx.fillStyle = '#7f5b3b';
  roundRect(ctx, node.x - 5, node.y - trunkH, 4, trunkH + 4, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38,26,19,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(node.x + 1, node.y - 26);
  ctx.lineTo(node.x + 1, node.y - 4);
  ctx.stroke();

  const cx = node.x + sway;
  const cy = node.y - trunkH - 13 + sway * 0.4;
  if (node.variant === 2) {
    for (let i = 0; i < 3; i++) {
      const w = 34 - i * 8;
      const h = 26 - i * 3;
      ctx.fillStyle = i === 0 ? '#2f4a30' : i === 1 ? '#3a5936' : '#47693c';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 28 + i * 15);
      ctx.lineTo(cx - w, cy + h - 4 + i * 9);
      ctx.lineTo(cx + w, cy + h - 4 + i * 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(150,180,110,0.35)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 28);
    ctx.lineTo(cx - 14, cy + 2);
    ctx.lineTo(cx, cy - 2);
    ctx.closePath();
    ctx.fill();
  } else {
    const autumn = node.variant === 1;
    const blobs = [
      [0, 0, 32], [-23, 8, 22], [23, 8, 22], [-11, -18, 22], [13, -17, 20],
    ];
    for (const [ox, oy, r] of blobs) {
      ctx.fillStyle = autumn ? '#4b5731' : '#3b5533';
      circle(ctx, cx + ox, cy + oy, r);
    }
    for (const [ox, oy, r] of blobs) {
      ctx.fillStyle = autumn ? 'rgba(126,120,62,0.55)' : 'rgba(94,130,72,0.55)';
      circle(ctx, cx + ox - r * 0.22, cy + oy - r * 0.28, r * 0.62);
    }
    if (autumn) {
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#a96a32' : '#c58a44';
        circle(ctx, cx - 18 + i * 12, cy - 10 + (i % 2) * 13, 2.2);
      }
    }
  }
}

function drawRock(ctx, node) {
  ctx.fillStyle = 'rgba(8,10,10,0.28)';
  ctx.beginPath();
  ctx.ellipse(node.x + 4, node.y + 6, 24, 10, 0.1, 0, TAU);
  ctx.fill();
  if (node.depleted) {
    ctx.fillStyle = '#5b5b54';
    circle(ctx, node.x - 6, node.y - 2, 4);
    circle(ctx, node.x + 6, node.y, 3);
    return;
  }
  const pts = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = 16 + ((node.id * 13 + i * 7) % 9);
    pts.push([node.x + Math.cos(a) * r, node.y - 8 + Math.sin(a) * r * 0.72]);
  }
  ctx.fillStyle = '#62635c';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#85867c';
  ctx.beginPath();
  ctx.moveTo(pts[1][0] - 3, pts[1][1] + 2);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.lineTo(pts[3][0] - 4, pts[3][1] + 3);
  ctx.lineTo(node.x - 2, node.y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(74,94,56,0.6)';
  circle(ctx, node.x + 7, node.y - 4, 5);
  ctx.fillStyle = 'rgba(74,94,56,0.35)';
  circle(ctx, node.x - 10, node.y - 1, 3);
}

function drawBush(ctx, node, state) {
  ctx.fillStyle = 'rgba(8,12,9,0.24)';
  ctx.beginPath();
  ctx.ellipse(node.x + 3, node.y + 5, 19, 8, 0, 0, TAU);
  ctx.fill();
  if (node.depleted) {
    ctx.strokeStyle = '#5c4530';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(node.x - 8 + i * 8, node.y + 3);
      ctx.lineTo(node.x - 4 + i * 7, node.y - 12);
      ctx.stroke();
    }
    return;
  }
  const sway = Math.sin(state.time * 1.1 + node.phase) * 0.8;
  const blobs = [[-10, -2, 12], [10, -2, 12], [0, -10, 14]];
  for (const [ox, oy, r] of blobs) {
    ctx.fillStyle = '#3c5a35';
    circle(ctx, node.x + ox + sway, node.y + oy, r);
  }
  for (const [ox, oy, r] of blobs) {
    ctx.fillStyle = 'rgba(98,134,72,0.55)';
    circle(ctx, node.x + ox + sway - 3, node.y + oy - 4, r * 0.5);
  }
  if (!node.depleted) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + node.phase;
      ctx.fillStyle = i % 2 ? '#d24c46' : '#e06a52';
      circle(ctx, node.x + Math.cos(a) * 11 + sway, node.y - 7 + Math.sin(a) * 7, 2.4);
    }
  }
}

function drawMushroom(ctx, node, state) {
  ctx.fillStyle = 'rgba(8,12,9,0.22)';
  ctx.beginPath();
  ctx.ellipse(node.x, node.y + 3, 12, 5, 0, 0, TAU);
  ctx.fill();
  if (node.depleted) return;
  const sway = Math.sin(state.time * 0.8 + node.phase) * 0.6;
  const caps = [[-7, 0, 6], [7, -2, 5], [0, -8, 7]];
  for (const [ox, oy, r] of caps) {
    ctx.fillStyle = '#d8c9a4';
    ctx.fillRect(node.x + ox - 1.4 + sway, node.y + oy - 2, 2.8, 7);
    ctx.fillStyle = '#b4764b';
    ctx.beginPath();
    ctx.ellipse(node.x + ox + sway, node.y + oy - 2, r, r * 0.62, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = '#e4c99a';
    circle(ctx, node.x + ox - 2 + sway, node.y + oy - 4, 1.1);
  }
}

function drawNode(ctx, node, state) {
  if (!inView(state, node.x, node.y, 80)) return;
  const hit = node.hit ?? 0;
  if (hit > 0) {
    // A short squash-and-stretch pop so a gathered trunk or bush answers the swing.
    const k = 1 + Math.sin((1 - Math.min(1, hit / 0.18)) * Math.PI) * 0.09;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.scale(k, k);
    ctx.translate(-node.x, -node.y);
  }
  if (node.kind === 'tree') drawTree(ctx, node, state);
  else if (node.kind === 'rock') drawRock(ctx, node);
  else if (node.kind === 'bush') drawBush(ctx, node, state);
  else if (node.kind === 'mushroom') drawMushroom(ctx, node, state);
  if (hit > 0) ctx.restore();
}

// ---------------------------------------------------------------- structures

function flameShape(ctx, x, y, w, h, time, seed) {
  const flick = Math.sin(time * 9 + seed) * 3 + Math.sin(time * 15.4 + seed * 2) * 1.6;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w * 0.62, y - h * 0.55, x + flick * 0.4, y - h);
  ctx.quadraticCurveTo(x + w * 0.62, y - h * 0.5, x + w / 2, y);
  ctx.closePath();
}

function drawCampfire(ctx, s, state) {
  const night = isNightAt(state.dayNight.t);
  ctx.fillStyle = 'rgba(8,10,9,0.32)';
  ctx.beginPath();
  ctx.ellipse(s.x + 3, s.y + 5, 26, 10, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3b332b';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y, 22, 9, 0, 0, TAU);
  ctx.fill();
  // stone ring
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const sx = s.x + Math.cos(a) * 22;
    const sy = s.y + Math.sin(a) * 10;
    ctx.fillStyle = i % 2 ? '#6c6c63' : '#7d7d72';
    circle(ctx, sx, sy, 4 + (i % 3));
    ctx.fillStyle = 'rgba(30,30,28,0.35)';
    circle(ctx, sx + 1, sy + 1, 1.3);
  }
  // logs
  ctx.strokeStyle = '#4b3324';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - 11, s.y + 2);
  ctx.lineTo(s.x + 10, s.y - 3);
  ctx.moveTo(s.x - 8, s.y - 5);
  ctx.lineTo(s.x + 11, s.y + 4);
  ctx.stroke();
  ctx.lineCap = 'butt';
  if (s.lit && s.fuel > 0) {
    const strength = Math.min(1, s.fuel / s.maxFuel);
    const h = 20 + strength * 16 + Math.sin(state.time * 8.3 + s.seed) * 3;
    ctx.fillStyle = '#ff5f28';
    flameShape(ctx, s.x, s.y - 3, 19, h, state.time, s.seed);
    ctx.fill();
    ctx.fillStyle = '#ff9a3c';
    flameShape(ctx, s.x, s.y - 3, 12, h * 0.72, state.time + 1.2, s.seed + 3);
    ctx.fill();
    ctx.fillStyle = '#ffe6a8';
    flameShape(ctx, s.x, s.y - 3, 6, h * 0.42, state.time + 2.4, s.seed + 7);
    ctx.fill();
    if (!night) {
      ctx.strokeStyle = 'rgba(255,200,120,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - h - 4);
      ctx.quadraticCurveTo(s.x + 6, s.y - h - 16, s.x - 2, s.y - h - 26);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = 'rgba(150,150,140,0.3)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(s.x + 2, s.y - 6);
    ctx.quadraticCurveTo(s.x + 9, s.y - 22, s.x + 1, s.y - 34);
    ctx.stroke();
    ctx.fillStyle = '#464039';
    circle(ctx, s.x, s.y - 3, 5);
  }
}

function drawShelter(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = 'rgba(8,10,8,0.28)';
  ctx.beginPath();
  ctx.ellipse(4, 14, 62, 27, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4b3627';
  ctx.beginPath();
  ctx.ellipse(0, 8, 47, 24, 0, 0, TAU);
  ctx.fill();
  // thatched roof
  ctx.fillStyle = '#795a34';
  ctx.beginPath();
  ctx.moveTo(-60, -2);
  ctx.lineTo(-43, -60);
  ctx.lineTo(43, -60);
  ctx.lineTo(60, -2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,34,20,0.55)';
  ctx.lineWidth = 1.2;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 10, -58);
    ctx.lineTo(i * 13, -4);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(200,160,96,0.28)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 11 + 2, -56);
    ctx.lineTo(i * 14 + 2, -6);
    ctx.stroke();
  }
  ctx.fillStyle = '#8f6b3d';
  roundRect(ctx, -44, -60, 88, 7, 3);
  ctx.fill();
  // front posts and bedroll
  ctx.fillStyle = '#5b4028';
  ctx.fillRect(-56, -6, 7, 22);
  ctx.fillRect(49, -6, 7, 22);
  ctx.fillStyle = '#6e5334';
  ctx.fillRect(-49, 6, 98, 5);
  ctx.fillStyle = '#3a2a1f';
  roundRect(ctx, -24, 8, 48, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#2f6b63';
  roundRect(ctx, -20, 11, 40, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#c58a58';
  roundRect(ctx, -18, 16, 36, 4, 2);
  ctx.fill();
  ctx.restore();
}

function drawWorkbench(ctx, s) {
  ctx.fillStyle = 'rgba(8,10,8,0.28)';
  ctx.beginPath();
  ctx.ellipse(s.x + 3, s.y + 8, 34, 13, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4b3524';
  ctx.fillRect(s.x - 27, s.y + 2, 6, 18);
  ctx.fillRect(s.x + 21, s.y + 2, 6, 18);
  ctx.fillStyle = '#875f39';
  roundRect(ctx, s.x - 36, s.y - 16, 72, 24, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,38,22,0.6)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(s.x - 34, s.y - 10 + i * 4);
    ctx.lineTo(s.x + 34, s.y - 10 + i * 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#b9a483';
  roundRect(ctx, s.x - 26, s.y - 13, 22, 5, 2);
  ctx.fill();
  ctx.fillStyle = '#9a9a8e';
  ctx.beginPath();
  ctx.moveTo(s.x + 8, s.y - 14);
  ctx.lineTo(s.x + 24, s.y - 14);
  ctx.lineTo(s.x + 19, s.y - 8);
  ctx.lineTo(s.x + 12, s.y - 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x + 16, s.y - 14);
  ctx.lineTo(s.x + 12, s.y - 2);
  ctx.stroke();
  ctx.fillStyle = '#d8c39a';
  circle(ctx, s.x + 30, s.y - 6, 2.2);
}

function drawStructure(ctx, s, state) {
  if (!inView(state, s.x, s.y, 100)) return;
  if (s.kind === 'campfire') drawCampfire(ctx, s, state);
  else if (s.kind === 'shelter') drawShelter(ctx, s);
  else if (s.kind === 'workbench') drawWorkbench(ctx, s);
}

// ---------------------------------------------------------------- people and animals

function drawPlayer(ctx, p, state) {
  const angle = Math.atan2(p.facing.y, p.facing.x);
  const bob = p.moving ? Math.sin(p.walkT) * 1.8 : 0;
  const lunge = p.attackAnim > 0 ? Math.sin((1 - p.attackAnim / 0.2) * Math.PI) * 7 : 0;
  ctx.save();
  ctx.fillStyle = 'rgba(5,8,7,0.34)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 10, 15, 6.5, 0, 0, TAU);
  ctx.fill();
  ctx.translate(p.x + p.facing.x * lunge, p.y + p.facing.y * lunge);
  ctx.rotate(angle + Math.PI / 2);

  const hurt = p.hurt > 0;
  // legs
  ctx.fillStyle = '#2c211c';
  const leg = p.moving ? Math.sin(p.walkT) * 4 : 0;
  roundRect(ctx, -7, 6 + leg * 0.35, 5, 11, 2.4);
  ctx.fill();
  roundRect(ctx, 2, 6 - leg * 0.35, 5, 11, 2.4);
  ctx.fill();
  // cloak
  ctx.fillStyle = hurt ? '#d06a54' : '#a64b3b';
  ctx.beginPath();
  ctx.moveTo(0, -13 + bob);
  ctx.quadraticCurveTo(-15, -6, -13, 13);
  ctx.quadraticCurveTo(0, 19, 13, 13);
  ctx.quadraticCurveTo(15, -6, 0, -13 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6b2f25';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // backpack
  ctx.fillStyle = '#4f3a29';
  roundRect(ctx, -7, 7, 14, 10, 3);
  ctx.fill();
  ctx.fillStyle = '#7a5a3a';
  ctx.fillRect(-6, 9, 12, 2);
  // scarf
  ctx.fillStyle = '#2f6b63';
  roundRect(ctx, -12, -6, 24, 6, 3);
  ctx.fill();
  // hood and face
  ctx.fillStyle = hurt ? '#e2a088' : '#d3a17a';
  circle(ctx, 0, -16 + bob, 7);
  ctx.fillStyle = '#7c3327';
  ctx.beginPath();
  ctx.arc(0, -17 + bob, 9.5, Math.PI * 0.98, Math.PI * 2.02);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a241d';
  ctx.beginPath();
  ctx.ellipse(0, -11 + bob, 8, 3.2, 0, 0, TAU);
  ctx.fill();
  // hands
  ctx.fillStyle = '#d3a17a';
  circle(ctx, -13, 1, 3.3);
  circle(ctx, 13, 1, 3.3);
  if (p.selected === 'spear' && p.tools.spear) {
    ctx.strokeStyle = '#b98d5b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, 2);
    ctx.lineTo(14, -34 - lunge * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#d6d2c4';
    ctx.beginPath();
    ctx.moveTo(14, -46 - lunge);
    ctx.lineTo(10, -34 - lunge);
    ctx.lineTo(18, -34 - lunge);
    ctx.closePath();
    ctx.fill();
  } else if (p.selected === 'axe' && p.tools.axe) {
    ctx.strokeStyle = '#8a5a3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, 2);
    ctx.lineTo(14, -24);
    ctx.stroke();
    ctx.fillStyle = '#9fa096';
    ctx.beginPath();
    ctx.moveTo(14, -28);
    ctx.lineTo(25, -24);
    ctx.lineTo(22, -16);
    ctx.lineTo(14, -19);
    ctx.closePath();
    ctx.fill();
  }
  // gather arm
  if (p.gatherAnim > 0) {
    ctx.fillStyle = '#d3a17a';
    const reach = Math.sin((1 - p.gatherAnim / 0.26) * Math.PI) * 8;
    circle(ctx, 10 + reach, -12, 3.1);
  }
  ctx.restore();
}

function drawWolf(ctx, w, state) {
  const angle = w.angle;
  const run = w.state === 'charge' || w.state === 'flee' ? Math.sin(w.anim * 10) * 2.2 : Math.sin(w.anim * 3) * 0.8;
  ctx.save();
  ctx.globalAlpha = w.retreat ? Math.max(0, w.fade) : 1;
  ctx.fillStyle = 'rgba(5,8,8,0.34)';
  ctx.beginPath();
  ctx.ellipse(w.x + 3, w.y + 9, 17, 7, 0, 0, TAU);
  ctx.fill();
  ctx.translate(w.x, w.y);
  ctx.rotate(angle + Math.PI / 2);
  const flash = w.hit > 0;
  // legs
  ctx.fillStyle = '#2c3034';
  const legs = [-9, -3, 4, 10];
  for (let i = 0; i < 4; i++) {
    const sw = Math.sin(w.anim * 11 + i * 1.7) * 3.2;
    roundRect(ctx, (i < 2 ? -10 : 5), legs[i] + sw, 4, 9, 2);
    ctx.fill();
  }
  // tail
  ctx.strokeStyle = '#3b4147';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 19);
  ctx.quadraticCurveTo(Math.sin(w.anim * 6) * 9, 27, Math.sin(w.anim * 6) * 13, 31);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // body
  ctx.fillStyle = flash ? '#d8d2c8' : '#4a5057';
  ctx.beginPath();
  ctx.ellipse(0, 2 + run * 0.2, 13, 22, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = flash ? '#f0ebe2' : '#5d646c';
  ctx.beginPath();
  ctx.ellipse(-3, 4, 7, 15, 0.08, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6b4a34';
  ctx.beginPath();
  ctx.ellipse(6, -2, 3, 12, 0.1, 0, TAU);
  ctx.fill();
  // head
  ctx.fillStyle = flash ? '#efe9df' : '#484e55';
  circle(ctx, 0, -18 + run * 0.2, 10);
  ctx.fillStyle = '#34383d';
  ctx.beginPath();
  ctx.moveTo(-8, -23);
  ctx.lineTo(-5, -33);
  ctx.lineTo(-1, -24);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -23);
  ctx.lineTo(5, -33);
  ctx.lineTo(1, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5c6268';
  ctx.beginPath();
  ctx.ellipse(0, -26, 5.5, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#1c1e20';
  circle(ctx, 0, -30, 1.8);
  ctx.fillStyle = '#ffcc66';
  circle(ctx, -4.2, -21, 2.1);
  circle(ctx, 4.2, -21, 2.1);
  if (w.state === 'charge' || w.state === 'bite') {
    ctx.fillStyle = '#2a1410';
    ctx.beginPath();
    ctx.ellipse(0, -32, 3.4, 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e6ddc8';
    ctx.fillRect(-3, -34, 1.4, 3);
    ctx.fillRect(1.6, -34, 1.4, 3);
  }
  ctx.restore();
}

function drawRabbit(ctx, r, state) {
  const hop = Math.abs(Math.sin(r.hop)) * 5;
  ctx.save();
  ctx.fillStyle = 'rgba(6,9,7,0.22)';
  ctx.beginPath();
  ctx.ellipse(r.x + 2, r.y + 5, 9, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.translate(r.x, r.y - hop);
  ctx.rotate(r.angle + Math.PI / 2);
  ctx.fillStyle = '#b99b78';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.5, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c9b294';
  ctx.beginPath();
  ctx.ellipse(0, -3, 3.6, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a88764';
  circle(ctx, 0, -8, 4.4);
  ctx.fillStyle = '#c9a98c';
  ctx.beginPath();
  ctx.ellipse(-2.2, -14, 1.6, 5, -0.12, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2.2, -14, 1.6, 5, 0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2a1e18';
  circle(ctx, -1.6, -8.5, 0.8);
  circle(ctx, 1.6, -8.5, 0.8);
  ctx.restore();
}

// ---------------------------------------------------------------- particles

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    if (!inView(state, p.x, p.y, 100)) continue;
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    if (p.kind === 'slash') {
      ctx.strokeStyle = alpha(p.color, a * 0.55);
      ctx.lineWidth = 3 + a * 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.range * 0.55, p.angle - 0.72, p.angle + 0.72);
      ctx.stroke();
      continue;
    }
    if (p.kind === 'spark' || p.kind === 'ember') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = alpha(p.color, a * 0.85);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.max(0.7, p.size * a), Math.max(0.7, p.size * a), p.rot, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = alpha(p.color, a * 0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    if (p.kind === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = alpha(p.color, a * 0.9);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.8, p.size * 0.8, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (p.kind === 'smoke' || p.kind === 'dust') {
      const grow = 1 + (1 - a) * 1.7;
      ctx.fillStyle = alpha(p.color, a * 0.32);
      circle(ctx, p.x, p.y, p.size * grow);
      continue;
    }
    ctx.fillStyle = alpha(p.color, a * 0.8);
    circle(ctx, p.x, p.y, p.size);
  }
}

// ---------------------------------------------------------------- post passes

let darkCanvas = null;

function drawLighting(ctx, state) {
  const t = state.dayNight.t;
  const light = lightAt(t);
  const dark = 1 - light;
  const warm = warmAt(t);

  if (dark > 0.02) {
    if (!darkCanvas) {
      darkCanvas = document.createElement('canvas');
      darkCanvas.width = VIEW_W;
      darkCanvas.height = VIEW_H;
    }
    const dctx = darkCanvas.getContext('2d');
    const col = nightColour(t);
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.clearRect(0, 0, VIEW_W, VIEW_H);
    dctx.globalCompositeOperation = 'source-over';
    dctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${col.alpha})`;
    dctx.fillRect(0, 0, VIEW_W, VIEW_H);
    dctx.globalCompositeOperation = 'destination-out';

    const lights = [];
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      const radius = campfireLightRadius(s);
      if (radius > 0) {
        // Fires breathe a little so the edge of safety never looks like a painted disc.
        const flick = 1 + Math.sin(state.time * 6.7 + s.seed) * 0.035 + Math.sin(state.time * 13.1 + s.seed * 2) * 0.02;
        lights.push({ x: s.x, y: s.y, radius: radius * flick, seed: s.seed });
      }
    }
    for (const l of lights) {
      const screen = worldToScreen(state, l.x, l.y);
      const r = l.radius * state.camera.zoom;
      const g = dctx.createRadialGradient(screen.x, screen.y, r * 0.03, screen.x, screen.y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.34, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.68, 'rgba(0,0,0,0.66)');
      g.addColorStop(0.9, 'rgba(0,0,0,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.fillRect(screen.x - r, screen.y - r, r * 2, r * 2);
    }
    const ps = worldToScreen(state, state.player.x, state.player.y - 6);
    const pr = 108 * state.camera.zoom;
    const pg = dctx.createRadialGradient(ps.x, ps.y, 2, ps.x, ps.y, pr);
    pg.addColorStop(0, 'rgba(0,0,0,0.64)');
    pg.addColorStop(0.55, 'rgba(0,0,0,0.36)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = pg;
    dctx.fillRect(ps.x - pr, ps.y - pr, pr * 2, pr * 2);

    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(darkCanvas, 0, 0);

    // Warm additive spill from live fires, with a clear ember rim at the safe radius.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const screen = worldToScreen(state, l.x, l.y);
      const r = l.radius * state.camera.zoom;
      const g = ctx.createRadialGradient(screen.x, screen.y, 2, screen.x, screen.y, r);
      g.addColorStop(0, `rgba(255,176,92,${0.34 * dark})`);
      g.addColorStop(0.42, `rgba(255,132,54,${0.19 * dark})`);
      g.addColorStop(0.78, `rgba(255,102,38,${0.09 * dark})`);
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g;
      ctx.fillRect(screen.x - r, screen.y - r, r * 2, r * 2);
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.1 + l.seed);
      ctx.strokeStyle = `rgba(255,158,78,${(0.1 + pulse * 0.06) * dark})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, r * 0.94, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (warm > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, `rgba(255,126,70,${warm * 0.075})`);
    g.addColorStop(0.6, `rgba(255,150,80,${warm * 0.035})`);
    g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
  }
}

/**
 * Predators survive the darkness: a moonlit fur rim, hot eyes, and a red warning
 * ring under any wolf that is actively charging, all drawn after the light pass.
 */
function drawWolfThreat(ctx, state) {
  const light = lightAt(state.dayNight.t);
  if (light > 0.62) return;
  const dark = Math.max(0, Math.min(1, (0.62 - light) / 0.5 + 0.25));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const w of state.wolves) {
    if (w.retreat) continue;
    const body = worldToScreen(state, w.x, w.y - 2);
    if (body.x < -60 || body.x > VIEW_W + 60 || body.y < -60 || body.y > VIEW_H + 60) continue;
    const charging = w.state === 'charge' || w.state === 'bite';

    // Cold moonlight catching the silhouette so the shape reads before the eyes do.
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(w.angle + Math.PI / 2);
    const aura = ctx.createRadialGradient(0, 2, 3, 0, 2, 36);
    aura.addColorStop(0, `rgba(160,188,255,${0.17 * dark})`);
    aura.addColorStop(0.55, `rgba(118,148,222,${0.08 * dark})`);
    aura.addColorStop(1, 'rgba(90,120,200,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, 2, 23, 35, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Closing wolves get an unmissable pulse at their feet.
    if (charging) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 6.2 + w.anim * 2);
      ctx.strokeStyle = `rgba(255,104,84,${(0.2 + pulse * 0.18) * dark})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(body.x, body.y + 9, 25 + pulse * 4, 0, TAU);
      ctx.stroke();
    }

    // Eyes burn through the deepest blue.
    const eye = worldToScreen(state, w.x, w.y - 20);
    const g = ctx.createRadialGradient(eye.x, eye.y, 0.5, eye.x, eye.y, 18);
    g.addColorStop(0, `rgba(255,214,118,${0.64 * dark})`);
    g.addColorStop(0.4, `rgba(255,176,74,${0.22 * dark})`);
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(eye.x - 18, eye.y - 18, 36, 36);
    ctx.fillStyle = `rgba(255,228,152,${0.95 * dark})`;
    circle(ctx, eye.x - 3, eye.y, 1.7);
    circle(ctx, eye.x + 3, eye.y, 1.7);
  }
  ctx.restore();
}

function drawWeather(ctx, state) {
  const w = state.weather;
  const t = state.time;
  const intensity = w.intensity ?? 0.4;
  if (w.kind === 'rain') {
    const count = Math.floor(90 + intensity * 140);
    ctx.strokeStyle = `rgba(176,206,222,${0.1 + intensity * 0.18})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const speed = 620 + hash2(i, 4, 91) * 380;
      const x = ((hash2(i, 1, 71) * (VIEW_W + 220) + t * (70 + w.wind * 80) + speed * t * 0.16) % (VIEW_W + 220)) - 110;
      const y = ((hash2(i, 2, 73) * (VIEW_H + 120) + t * speed) % (VIEW_H + 120)) - 60;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5 - w.wind * 4, y + 16);
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(130,160,180,${0.035 + intensity * 0.03})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  } else if (w.kind === 'ash') {
    const count = Math.floor(45 + intensity * 70);
    for (let i = 0; i < count; i++) {
      const speed = 14 + hash2(i, 5, 97) * 30;
      const x = ((hash2(i, 3, 81) * (VIEW_W + 100) + t * (10 + w.wind * 22) + Math.sin(t * 0.4 + i) * 14) % (VIEW_W + 100)) - 50;
      const y = ((hash2(i, 6, 83) * (VIEW_H + 80) + t * speed) % (VIEW_H + 80)) - 40;
      const size = 1 + hash2(i, 7, 89) * 2.2;
      ctx.fillStyle = `rgba(224,218,200,${0.12 + intensity * 0.2})`;
      circle(ctx, x, y, size);
    }
  } else if (w.kind === 'mist') {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const x = ((hash2(i, 8, 61) * VIEW_W + t * (6 + i * 2) + Math.sin(t * 0.08 + i) * 80) % (VIEW_W + 600)) - 300;
      const y = VIEW_H * (0.34 + i * 0.16);
      const g = ctx.createRadialGradient(x, y, 20, x, y, 340);
      g.addColorStop(0, `rgba(178,196,190,${0.045 + intensity * 0.06})`);
      g.addColorStop(1, 'rgba(178,196,190,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 340, y - 340, 680, 680);
    }
    ctx.restore();
  } else {
    const count = 26;
    for (let i = 0; i < count; i++) {
      const x = (hash2(i, 9, 51) * VIEW_W + t * (4 + hash2(i, 3, 41) * 8) + Math.sin(t * 0.3 + i) * 18) % VIEW_W;
      const y = (hash2(i, 10, 57) * VIEW_H + t * (3 + hash2(i, 4, 43) * 5)) % VIEW_H;
      const a = 0.06 + Math.sin(t * 0.7 + i) * 0.04;
      ctx.fillStyle = `rgba(255,220,150,${Math.max(0.02, a)})`;
      circle(ctx, x, y, 1.2);
    }
  }
}

function drawVignette(ctx, state) {
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.34, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.86);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(6,5,9,0.52)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (state.damageFlash > 0.01) {
    const a = Math.min(0.55, state.damageFlash);
    const r = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.22, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.8);
    r.addColorStop(0, 'rgba(150,20,20,0)');
    r.addColorStop(1, `rgba(150,20,20,${a})`);
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (state.player.hunger < 18 && state.mode === 'play') {
    const a = 0.08 + (Math.sin(state.time * 3) * 0.5 + 0.5) * 0.09;
    ctx.fillStyle = `rgba(90,30,10,${a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawTexts(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const text of state.texts) {
    const s = worldToScreen(state, text.x, text.y);
    if (s.x < -100 || s.x > VIEW_W + 100 || s.y < -60 || s.y > VIEW_H + 60) continue;
    const a = Math.max(0, Math.min(1, text.life / text.maxLife));
    ctx.globalAlpha = a;
    let scale = text.scale ?? 1;
    if (text.pop) {
      // Overshoot then settle: a pickup should feel like it landed in the pack.
      const p = Math.min(1, (text.age ?? 0) / 0.18);
      scale *= 0.55 + p * 0.45 + Math.sin(p * Math.PI) * 0.2;
    }
    ctx.font = `600 ${Math.round(16 * scale)}px Georgia, 'Times New Roman', serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20,12,8,0.75)';
    ctx.strokeText(text.text, s.x, s.y);
    ctx.fillStyle = text.color;
    ctx.fillText(text.text, s.x, s.y);
  }
  ctx.restore();
}

function drawGhost(ctx, state) {
  if (!state.placing) return;
  const pos = state.ghost;
  if (!pos) return;
  const recipe = BUILD_RECIPES.find((r) => r.id === state.placing);
  if (!recipe) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  const fake = { kind: state.placing, x: pos.x, y: pos.y, r: recipe.radius, lit: true, fuel: 100, maxFuel: 140, seed: 1, angle: 0 };
  drawStructure(ctx, fake, state);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = state.placeValid ? 'rgba(180,220,130,0.9)' : 'rgba(220,100,80,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, recipe.radius + 10, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// ---------------------------------------------------------------- entry

export function render(ctx, state) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0c1210';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  applyCamera(ctx, state);
  drawTerrain(ctx, state);

  const drawables = [];
  for (const node of state.world.nodes) {
    if (inView(state, node.x, node.y, 90)) drawables.push({ y: node.y, draw: () => drawNode(ctx, node, state) });
  }
  for (const s of state.structures) {
    if (inView(state, s.x, s.y, 100)) drawables.push({ y: s.y + (s.kind === 'shelter' ? -20 : 2), draw: () => drawStructure(ctx, s, state) });
  }
  for (const r of state.rabbits) {
    if (inView(state, r.x, r.y, 40)) drawables.push({ y: r.y, draw: () => drawRabbit(ctx, r, state) });
  }
  for (const w of state.wolves) {
    if (inView(state, w.x, w.y, 60)) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, state) });
  }
  const p = state.player;
  if (p.alive) drawables.push({ y: p.y, draw: () => drawPlayer(ctx, p, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawParticles(ctx, state);
  drawGhost(ctx, state);
  ctx.restore();

  drawLighting(ctx, state);
  drawWolfThreat(ctx, state);
  drawWeather(ctx, state);
  drawVignette(ctx, state);
  drawTexts(ctx, state);
}
