// hud.js — vitals, day dial, inventory, prompts and the field-notes menu.
// The panels are cut from the same bark-and-ember palette as the world.

import {
  VIEW_W, VIEW_H, PALETTE, HOTBAR, ITEM_NAMES, CRAFT_RECIPES, BUILD_RECIPES,
} from './config.js';
import { clockString, phaseAt, secondsTo, isNight } from './daynight.js';
import { canCraft, workbenchNear } from './craft.js';
import { canAfford } from './build.js';
import { worldToScreen } from './camera.js';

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

/** Faint bark lines shared by every HUD panel, bar and hotbar socket. */
function woodGrain(ctx, x, y, w, h, seed = 1.7, alpha = 0.055) {
  ctx.save();
  roundRect(ctx, x, y, w, h, Math.min(10, h / 2.5));
  ctx.clip();
  ctx.strokeStyle = `rgba(220,172,120,${alpha})`;
  ctx.lineWidth = 1;
  const lines = Math.max(2, Math.floor(h / 9));
  for (let i = 0; i < lines; i++) {
    const gy = y + 4 + (i * Math.max(1, h - 8)) / lines + Math.sin(seed + i * 1.3) * 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 2, gy);
    ctx.bezierCurveTo(x + w * 0.28, gy - 2.5, x + w * 0.68, gy + 2.5, x + w - 2, gy - 1);
    ctx.stroke();
  }
  const kx = x + w * (0.18 + ((seed * 0.37) % 1) * 0.64);
  ctx.strokeStyle = `rgba(220,172,120,${alpha * 0.9})`;
  ctx.beginPath();
  ctx.ellipse(kx, y + h * 0.52, 3.2, 1.8, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function panel(ctx, x, y, w, h, opts = {}) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = opts.glow ?? 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = opts.fill ?? 'rgba(32,23,19,0.94)';
  roundRect(ctx, x, y, w, h, opts.r ?? 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = opts.stroke ?? 'rgba(138,90,60,0.85)';
  ctx.lineWidth = opts.lineWidth ?? 1.6;
  ctx.stroke();
  if (opts.grain !== false) {
    ctx.save();
    roundRect(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(2, (opts.r ?? 12) - 3));
    ctx.clip();
    woodGrain(ctx, x, y, w, h, opts.grainSeed ?? 1.7, opts.grainAlpha ?? 0.05);
    ctx.restore();
  }
  // inner highlight
  ctx.strokeStyle = 'rgba(230,190,140,0.09)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(2, (opts.r ?? 12) - 3));
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- item icons


export function drawItemIcon(ctx, id, x, y, size = 30) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  const s = size / 32;
  ctx.scale(s, s);
  if (id === 'axe') {
    ctx.strokeStyle = '#a97a4d';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.lineTo(5, -10);
    ctx.stroke();
    ctx.fillStyle = '#b8b9ae';
    ctx.beginPath();
    ctx.moveTo(2, -14);
    ctx.lineTo(15, -9);
    ctx.lineTo(13, 0);
    ctx.lineTo(2, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6e7068';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (id === 'spear') {
    ctx.strokeStyle = '#b98d5b';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-11, 14);
    ctx.lineTo(8, -10);
    ctx.stroke();
    ctx.fillStyle = '#d6d2c4';
    ctx.beginPath();
    ctx.moveTo(8, -15);
    ctx.lineTo(16, -6);
    ctx.lineTo(7, -6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8f8f84';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (id === 'berry') {
    ctx.fillStyle = '#3f6338';
    ctx.beginPath();
    ctx.ellipse(3, -10, 7, 3.4, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c8483f';
    for (const [ox, oy] of [[-6, 1], [5, 2], [0, 8], [-3, -3]]) {
      ctx.beginPath();
      ctx.arc(ox, oy, 5.4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,160,130,0.7)';
    ctx.beginPath();
    ctx.arc(-7, -1, 1.6, 0, TAU);
    ctx.fill();
  } else if (id === 'mushroom' || id === 'roasted') {
    ctx.fillStyle = '#dfcfaa';
    roundRect(ctx, -4, -2, 8, 15, 3);
    ctx.fill();
    ctx.fillStyle = id === 'roasted' ? '#a8653d' : '#b4764b';
    ctx.beginPath();
    ctx.ellipse(0, -3, 13, 8, 0, Math.PI, TAU);
    ctx.fill();
    ctx.fillStyle = id === 'roasted' ? '#d8b276' : '#e4c99a';
    ctx.beginPath();
    ctx.arc(-5, -6, 1.8, 0, TAU);
    ctx.arc(4, -8, 1.4, 0, TAU);
    ctx.arc(6, -3, 1.2, 0, TAU);
    ctx.fill();
  } else if (id === 'wood') {
    ctx.fillStyle = '#6b4a2e';
    roundRect(ctx, -13, -5, 26, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#8a6038';
    roundRect(ctx, -10, 4, 22, 8, 4);
    ctx.fill();
    ctx.strokeStyle = '#4a3120';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-9, 0, 3, 0, TAU);
    ctx.stroke();
  } else if (id === 'stone') {
    ctx.fillStyle = '#77786e';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-8, -8);
    ctx.lineTo(5, -11);
    ctx.lineTo(13, 0);
    ctx.lineTo(7, 10);
    ctx.lineTo(-6, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9a9b8e';
    ctx.beginPath();
    ctx.moveTo(-7, -6);
    ctx.lineTo(4, -8);
    ctx.lineTo(8, -1);
    ctx.lineTo(-2, 3);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'pelt') {
    ctx.fillStyle = '#6b5a48';
    ctx.beginPath();
    ctx.moveTo(-13, -4);
    ctx.quadraticCurveTo(-4, -15, 7, -11);
    ctx.quadraticCurveTo(16, -8, 12, 3);
    ctx.quadraticCurveTo(9, 13, -2, 12);
    ctx.quadraticCurveTo(-13, 10, -13, -4);
    ctx.fill();
    ctx.fillStyle = '#8b7761';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 5, 3.6, 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#cdbda3';
    ctx.beginPath();
    ctx.arc(8, 10, 2, 0, TAU);
    ctx.fill();
  } else if (id === 'campfire') {
    ctx.fillStyle = '#5a4029';
    ctx.fillRect(-12, 5, 24, 4);
    ctx.fillRect(-9, -1, 18, 4);
    ctx.fillStyle = '#ff6b2c';
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.quadraticCurveTo(-9, -8, 0, -14);
    ctx.quadraticCurveTo(9, -7, 8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.moveTo(-3, 4);
    ctx.quadraticCurveTo(-3, -3, 1, -7);
    ctx.quadraticCurveTo(4, -2, 4, 4);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'shelter') {
    ctx.fillStyle = '#795a34';
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(-6, -12);
    ctx.lineTo(9, -12);
    ctx.lineTo(14, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4f3922';
    ctx.lineWidth = 1;
    for (let i = -1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-6 + i * 5, -10);
      ctx.lineTo(-10 + i * 7, 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#2f6b63';
    ctx.fillRect(-5, 6, 10, 3);
  } else if (id === 'workbench') {
    ctx.fillStyle = '#875f39';
    roundRect(ctx, -14, -5, 28, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#4b3524';
    ctx.fillRect(-11, 3, 4, 11);
    ctx.fillRect(7, 3, 4, 11);
    ctx.fillStyle = '#b9a483';
    ctx.fillRect(-9, -8, 9, 3);
    ctx.fillStyle = '#9a9a8e';
    ctx.fillRect(3, -9, 8, 3);
  }
  ctx.restore();
}

function heartIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.34);
  ctx.bezierCurveTo(-size * 0.62, -size * 0.12, -size * 0.32, -size * 0.56, 0, -size * 0.24);
  ctx.bezierCurveTo(size * 0.32, -size * 0.56, size * 0.62, -size * 0.12, 0, size * 0.34);
  ctx.fill();
  ctx.restore();
}

function grainIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.4);
  ctx.lineTo(0, -size * 0.3);
  ctx.stroke();
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(i * size * 0.16, -size * (0.22 + Math.abs(i) * 0.05), size * 0.13, size * 0.22, i * 0.55, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, value, max, color, dark, low = false, time = 0) {
  const f = Math.max(0, Math.min(1, value / max));
  ctx.save();
  // Carved bark frame around a hollowed trough.
  ctx.fillStyle = 'rgba(18,12,9,0.94)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 7);
  ctx.fill();
  ctx.strokeStyle = low ? 'rgba(224,112,94,0.85)' : 'rgba(138,90,60,0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(7,5,4,0.92)';
  roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 4);
  ctx.fill();
  if (f > 0.01) {
    const fw = Math.max(2, (w - 6) * f);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, color);
    g.addColorStop(0.55, dark);
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    roundRect(ctx, x + 3, y + 3, fw, h - 6, 3);
    ctx.fill();
    ctx.save();
    roundRect(ctx, x + 3, y + 3, fw, h - 6, 3);
    ctx.clip();
    ctx.strokeStyle = 'rgba(24,12,7,0.22)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const yy = y + 3 + ((h - 6) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(x + 3, yy);
      ctx.lineTo(x + 3 + fw, yy + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,238,200,0.22)';
    roundRect(ctx, x + 5, y + 4, Math.max(2, fw - 4), 2.4, 2);
    ctx.fill();
    ctx.restore();
  }
  // Notch marks, like a measure cut into a stick.
  ctx.strokeStyle = 'rgba(240,210,170,0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const tx = x + (w * i) / 5;
    ctx.beginPath();
    ctx.moveTo(tx, y + 4);
    ctx.lineTo(tx, y + h - 4);
    ctx.stroke();
  }
  if (low) {
    ctx.globalAlpha = 0.3 + (0.5 + 0.5 * Math.sin(time * 5.5)) * 0.3;
    ctx.strokeStyle = '#ff8a6a';
    ctx.lineWidth = 2;
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.font = "700 12px Georgia, serif";
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.ceil(value)}`, x + w - 9, y + h / 2 + 1);
  ctx.restore();
}

function medallion(ctx, x, y, r, tint) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,13,10,0.95)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,90,60,0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r - 3.5, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- top-left dial

function drawDayPanel(ctx, state) {
  const x = 22;
  const y = 20;
  panel(ctx, x, y, 262, 82, { r: 14 });
  const cx = x + 45;
  const cy = y + 41;
  const t = state.dayNight.t;
  ctx.strokeStyle = 'rgba(200,160,110,0.18)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, -Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = isNight(state) ? '#8fa2d8' : PALETTE.hunger;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, -Math.PI / 2, -Math.PI / 2 + t * TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(14,10,9,0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, TAU);
  ctx.fill();
  if (isNight(state)) {
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(cx + 2, cy - 2, 9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1a1714';
    ctx.beginPath();
    ctx.arc(cx + 6, cy - 5, 8, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.hunger;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,120,0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11);
      ctx.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.stroke();
    }
  }
  const phase = phaseAt(t);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = "700 20px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`Day ${state.dayNight.day}`, x + 84, y + 34);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`${phase.name}  ·  ${clockString(t)}`, x + 84, y + 54);
  const wolves = state.wolves.length;
  ctx.fillStyle = wolves > 0 ? '#e0705e' : isNight(state) ? '#9fb0dd' : '#9fc26b';
  ctx.beginPath();
  ctx.arc(x + 88, y + 68, 3, 0, TAU);
  ctx.fill();
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillText(wolves > 0 ? `${wolves} ${wolves === 1 ? 'WOLF' : 'WOLVES'} AWAKE` : isNight(state) ? 'THE HOLLOW IS DARK' : 'THE DAY IS YOURS', x + 96, y + 71);
}

// ---------------------------------------------------------------- resources

function drawResources(ctx, state) {
  const w = 250;
  const x = VIEW_W - 22 - w;
  const y = 20;
  panel(ctx, x, y, w, 56, { r: 14 });
  const items = [
    ['wood', state.player.inventory.wood],
    ['stone', state.player.inventory.stone],
    ['pelt', state.player.inventory.pelt],
  ];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < items.length; i++) {
    const [id, n] = items[i];
    const ix = x + 20 + i * 79;
    const pulse = state.pickPulse && state.pickPulse.id === id ? Math.max(0, Math.min(1, state.pickPulse.t / 0.32)) : 0;
    drawItemIcon(ctx, id, ix + 10, y + 28 - pulse * 2, 23 * (1 + pulse * 0.2));
    ctx.font = `700 ${Math.round(15 + pulse * 2)}px Georgia, serif`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(n ?? 0), ix + 26, y + 30 - pulse * 1.5);
  }
  ctx.font = '600 9px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(190,165,135,0.62)';
  ctx.textAlign = 'right';
  ctx.fillText('CAMP STORES', x + w - 14, y + 47);
}

// ---------------------------------------------------------------- vitals

function drawVitals(ctx, state) {
  const x = 22;
  const y = VIEW_H - 152;
  panel(ctx, x, y, 318, 128, { r: 14, grainSeed: 4.2 });
  medallion(ctx, x + 32, y + 34, 19, PALETTE.health);
  heartIcon(ctx, x + 32, y + 34, 22, PALETTE.health);
  bar(ctx, x + 58, y + 20, 230, 28, state.player.health, state.player.maxHealth, PALETTE.health, PALETTE.healthDark, state.player.health < 30, state.time);
  medallion(ctx, x + 32, y + 80, 19, PALETTE.hunger);
  grainIcon(ctx, x + 32, y + 80, 24, PALETTE.hunger);
  bar(ctx, x + 58, y + 66, 230, 28, state.player.hunger, state.player.maxHunger, PALETTE.hunger, PALETTE.hungerDark, state.player.hunger < 22, state.time);
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('VITALITY', x + 58, y + 12);
  const status = state.comfort === 'sheltered' ? 'SHELTERED' : state.comfort === 'warm' ? 'WARMED BY FIRE' : state.player.hunger < 20 ? 'STARVING' : 'EXPOSED';
  ctx.fillStyle = state.comfort ? '#9fc26b' : state.player.hunger < 20 ? '#e0705e' : PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText(status, x + 300, y + 12);
  if (state.player.hurt > 0.1) {
    ctx.strokeStyle = `rgba(224,112,94,${state.player.hurt * 0.9})`;
    ctx.lineWidth = 2;
    roundRect(ctx, x - 2, y - 2, 322, 132, 15);
    ctx.stroke();
  }
  if (state.hitPulse > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.hitPulse * 1.6);
    ctx.strokeStyle = '#ffb09a';
    ctx.lineWidth = 3;
    roundRect(ctx, x - 4, y - 4, 326, 136, 17);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- hotbar

function drawHotbar(ctx, state) {
  const slots = HOTBAR.length;
  const size = 58;
  const gap = 8;
  const total = slots * size + (slots - 1) * gap;
  const x = VIEW_W / 2 - total / 2;
  const y = VIEW_H - 92;
  const p = state.player;
  const pick = state.pickPulse;
  for (let i = 0; i < slots; i++) {
    const item = HOTBAR[i];
    const sx = x + i * (size + gap);
    const owned = item.kind === 'tool' ? !!p.tools[item.id] : (p.inventory[item.id] ?? 0) > 0;
    const selected = p.selected === item.id;
    const pulse = pick && pick.id === item.id ? Math.max(0, Math.min(1, pick.t / 0.32)) : 0;
    ctx.save();
    if (pulse > 0) ctx.translate(0, -pulse * 3);
    ctx.shadowColor = selected ? 'rgba(255,160,70,0.45)' : 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = selected ? 16 : 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = selected ? 'rgba(70,45,30,0.98)' : 'rgba(30,22,18,0.92)';
    roundRect(ctx, sx, y, size, size, 10);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    // Carve bark grain into the socket so the hotbar belongs to the same world.
    ctx.save();
    roundRect(ctx, sx + 2, y + 2, size - 4, size - 4, 8);
    ctx.clip();
    woodGrain(ctx, sx, y, size, size, i * 2.3 + 1.1, selected ? 0.09 : 0.065);
    ctx.restore();
    ctx.fillStyle = 'rgba(205,150,96,0.45)';
    for (const [rx, ry] of [[7, 7], [size - 7, 7], [7, size - 7], [size - 7, size - 7]]) {
      ctx.beginPath();
      ctx.arc(sx + rx, y + ry, 1.2, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = selected ? PALETTE.ember : pulse > 0 ? 'rgba(255,196,120,0.85)' : 'rgba(138,90,60,0.6)';
    ctx.lineWidth = selected ? 2.2 : 1.2;
    ctx.stroke();
    ctx.globalAlpha = owned ? 1 : 0.36;
    drawItemIcon(ctx, item.id, sx + size / 2, y + size / 2 - 2, 32 * (1 + pulse * 0.12));
    ctx.globalAlpha = 1;
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillStyle = selected ? PALETTE.emberHot : PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(String(i + 1), sx + 6, y + 5);
    const count = item.kind === 'tool' ? null : p.inventory[item.id] ?? 0;
    if (count !== null) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.font = "700 13px Georgia, serif";
      ctx.fillStyle = count > 0 ? PALETTE.text : 'rgba(185,164,137,0.5)';
      ctx.fillText(String(count), sx + size - 6, y + size - 4);
    }
    if (selected) {
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.moveTo(sx + size / 2 - 5, y - 1);
      ctx.lineTo(sx + size / 2 + 5, y - 1);
      ctx.lineTo(sx + size / 2, y + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(185,164,137,0.7)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('1–2 equip  ·  3–5 eat  ·  C craft  ·  B build  ·  E gather  ·  SPACE strike', VIEW_W / 2, y + size + 6);
}

// ---------------------------------------------------------------- prompts and markers

function drawPrompt(ctx, state) {
  if (!state.prompt) return;
  const s = worldToScreen(state, state.player.x, state.player.y - 40);
  ctx.font = '600 13px system-ui, sans-serif';
  const w = ctx.measureText(state.prompt).width + 26;
  const h = 28;
  const x = Math.max(8, Math.min(VIEW_W - w - 8, s.x - w / 2));
  const y = Math.max(8, s.y - h - 8);
  ctx.fillStyle = 'rgba(18,13,10,0.86)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,150,100,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.prompt, x + w / 2, y + h / 2 + 0.5);
}

function drawThreatBanner(ctx, state) {
  const wolves = state.wolves.length;
  const night = isNight(state);
  let text = '';
  let color = '#e0705e';
  if (wolves > 0) {
    text = `NIGHTFALL  ·  ${wolves} ${wolves === 1 ? 'WOLF' : 'WOLVES'} ON THE HUNT`;
  } else if (night) {
    text = 'THE WOLVES ARE QUIET — FOR NOW';
    color = '#9fb0dd';
  } else {
    const toNight = secondsTo(state, 0.6);
    if (toNight < 70) {
      text = `NIGHTFALL IN ${Math.floor(toNight / 60)}:${String(Math.floor(toNight % 60)).padStart(2, '0')}  ·  RAISE A FIRE`;
      color = toNight < 30 ? '#e0705e' : PALETTE.hunger;
    }
  }
  if (!text) return;
  ctx.font = '700 12px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 34;
  const x = VIEW_W / 2 - w / 2;
  const y = 20;
  const pulse = 0.72 + Math.sin(state.time * 4) * 0.18;
  ctx.fillStyle = 'rgba(24,14,12,0.82)';
  roundRect(ctx, x, y, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW_W / 2, y + 15.5);
}

function drawWolfMarkers(ctx, state) {
  for (const w of state.wolves) {
    const s = worldToScreen(state, w.x, w.y);
    if (s.x > 24 && s.x < VIEW_W - 24 && s.y > 24 && s.y < VIEW_H - 24) continue;
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    const a = Math.atan2(s.y - cy, s.x - cx);
    const mx = Math.max(46, Math.min(VIEW_W - 46, cx + Math.cos(a) * (cx - 70)));
    const my = Math.max(56, Math.min(VIEW_H - 76, cy + Math.sin(a) * (cy - 70)));
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(224,112,94,0.8)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function currentObjective(state) {
  const hasBench = state.structures.some((s) => s.kind === 'workbench');
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const hasShelter = state.structures.some((s) => s.kind === 'shelter');
  if (state.wolves.length > 0) return 'Stay in the firelight or under the shelter — wolves fear both';
  if (!hasBench) return 'Build a workbench  [B]';
  if (!state.player.tools.axe && !state.player.tools.spear) return 'Craft an axe or spear at the bench  [C]';
  if (!hasFire) return 'Raise a campfire before dusk  [B]';
  if (!hasShelter) return 'Build a lean-to shelter  [B]';
  if (isNight(state)) return 'Feed the fire with wood  [G]  ·  cook caps  [F]';
  return 'Gather wood and stone for the next night';
}

function drawObjective(ctx, state) {
  const text = currentObjective(state);
  const x = 22;
  const y = 112;
  const w = 340;
  ctx.fillStyle = 'rgba(24,17,14,0.72)';
  roundRect(ctx, x, y, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,90,60,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 9);
  ctx.lineTo(x + 24, y + 15);
  ctx.lineTo(x + 16, y + 21);
  ctx.closePath();
  ctx.fill();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let shown = text;
  const maxW = w - 48;
  while (ctx.measureText(shown).width > maxW && shown.length > 8) shown = `${shown.slice(0, -2)}…`;
  ctx.fillText(shown, x + 34, y + 15.5);
}

function drawWeatherChip(ctx, state) {
  const names = { clear: 'Still air', mist: 'Low mist', rain: 'Cold rain', ash: 'Drifting ash' };
  const label = names[state.weather.kind] ?? 'Still air';
  const w = 168;
  const x = VIEW_W - 22 - w;
  const y = VIEW_H - 52;
  ctx.fillStyle = 'rgba(24,17,14,0.72)';
  roundRect(ctx, x, y, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,90,60,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(label, x + 16, y + 15.5);
  ctx.fillStyle = state.audio?.muted ? '#b96a5a' : PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.fillText(state.audio?.muted ? 'MUTED  M' : 'SOUND  M', x + w - 14, y + 15.5);
}

// ---------------------------------------------------------------- field notes menu

export function layoutMenu(state) {
  const box = { x: 232, y: 88, w: 816, h: 544 };
  const tabs = {
    craft: { x: box.x + 36, y: box.y + 58, w: 142, h: 38 },
    build: { x: box.x + 188, y: box.y + 58, w: 142, h: 38 },
  };
  const rows = state.menu?.tab === 'build' ? BUILD_RECIPES : CRAFT_RECIPES;
  const cards = [];
  const cardW = 356;
  const cardH = 150;
  const gapX = 24;
  const gapY = 18;
  for (let i = 0; i < rows.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    cards.push({
      id: rows[i].id,
      x: box.x + 40 + col * (cardW + gapX),
      y: box.y + 118 + row * (cardH + gapY),
      w: cardW,
      h: cardH,
    });
  }
  const tip = cards.length >= 3
    ? { x: box.x + 40 + cardW + gapX, y: box.y + 118 + cardH + gapY, w: cardW, h: cardH }
    : { x: box.x + 40, y: box.y + 118 + cardH + gapY, w: box.w - 80, h: cardH };
  return {
    panel: box,
    tabs,
    cards,
    close: { x: box.x + box.w - 52, y: box.y + 20, w: 30, h: 30 },
    tip,
  };
}

function costText(recipe) {
  return Object.entries(recipe.cost).map(([k, v]) => `${v} ${ITEM_NAMES[k] ?? k}`).join('  ·  ');
}

function wrap(ctx, text, maxW, lineH, x, y, color, font, maxLines = 3) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const words = text.split(' ');
  let line = '';
  let lineNo = 0;
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxW && line !== '') {
      ctx.fillText(line, x, y + lineNo * lineH);
      line = word;
      lineNo++;
      if (lineNo >= maxLines) return;
    } else {
      line = test;
    }
  }
  if (lineNo < maxLines && line !== '') ctx.fillText(line, x, y + lineNo * lineH);
}

function drawCard(ctx, state, recipe, rect, status, kind) {
  const hover = state.menu?.hover === recipe.id;
  const can = status.ok;
  ctx.save();
  ctx.fillStyle = hover ? 'rgba(63,44,32,0.98)' : 'rgba(34,25,20,0.92)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = hover ? PALETTE.ember : can ? 'rgba(150,110,70,0.6)' : 'rgba(110,80,60,0.4)';
  ctx.lineWidth = hover ? 2 : 1.2;
  ctx.stroke();
  ctx.globalAlpha = can ? 1 : 0.55;
  drawItemIcon(ctx, recipe.id, rect.x + 46, rect.y + 50, 46);
  ctx.globalAlpha = 1;
  ctx.font = "700 19px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = can ? PALETTE.text : 'rgba(243,228,204,0.7)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(recipe.name, rect.x + 84, rect.y + 16);
  wrap(ctx, recipe.blurb, rect.w - 104, 16, rect.x + 84, rect.y + 44, 'rgba(214,193,164,0.9)', '400 11px system-ui, sans-serif', 2);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(costText(recipe), rect.x + 16, rect.y + rect.h - 44);
  const tag = can ? (kind === 'craft' ? 'CLICK TO CRAFT' : 'CLICK TO PLACE') : status.reason.toUpperCase();
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillStyle = can ? PALETTE.emberHot : '#d08a78';
  ctx.fillText(tag, rect.x + 16, rect.y + rect.h - 22);
  if (kind === 'craft' && !workbenchNear(state)) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(185,164,137,0.55)';
    ctx.fillText('NEEDS BENCH', rect.x + rect.w - 16, rect.y + 16);
  }
  ctx.restore();
}

export function drawMenu(ctx, state) {
  if (!state.menu) return;
  const L = layoutMenu(state);
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,8,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, L.panel.x, L.panel.y, L.panel.w, L.panel.h, { r: 16, glow: 24 });
  // wood grain
  ctx.save();
  roundRect(ctx, L.panel.x + 5, L.panel.y + 5, L.panel.w - 10, L.panel.h - 10, 13);
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,100,64,0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.moveTo(L.panel.x - 20, L.panel.y + 20 + i * 31);
    ctx.bezierCurveTo(L.panel.x + 200, L.panel.y + 12 + i * 33, L.panel.x + 540, L.panel.y + 40 + i * 29, L.panel.x + L.panel.w + 20, L.panel.y + 18 + i * 32);
    ctx.stroke();
  }
  ctx.restore();

  ctx.font = "700 30px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Field Notes', L.panel.x + 40, L.panel.y + 42);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('THE CAMP WORKBENCH', L.panel.x + 220, L.panel.y + 41);

  // resources in the header
  const wood = state.player.inventory.wood ?? 0;
  const stone = state.player.inventory.stone ?? 0;
  ctx.textAlign = 'right';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`WOOD ${wood}    STONE ${stone}`, L.panel.x + L.panel.w - 70, L.panel.y + 42);

  // tabs
  for (const tab of ['craft', 'build']) {
    const r = L.tabs[tab];
    const active = state.menu.tab === tab;
    const hover = state.menu.tabHover === tab;
    ctx.fillStyle = active ? 'rgba(110,67,40,0.9)' : hover ? 'rgba(58,42,31,0.9)' : 'rgba(36,27,21,0.8)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.ember : 'rgba(138,90,60,0.45)';
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = active ? PALETTE.emberHot : PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tab === 'craft' ? 'CRAFT TOOLS' : 'BUILD STRUCTURES', r.x + r.w / 2, r.y + r.h / 2 + 0.5);
  }

  // close
  ctx.strokeStyle = 'rgba(185,164,137,0.55)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, L.close.x, L.close.y, L.close.w, L.close.h, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L.close.x + 10, L.close.y + 10);
  ctx.lineTo(L.close.x + 20, L.close.y + 20);
  ctx.moveTo(L.close.x + 20, L.close.y + 10);
  ctx.lineTo(L.close.x + 10, L.close.y + 20);
  ctx.stroke();

  const rows = state.menu.tab === 'build' ? BUILD_RECIPES : CRAFT_RECIPES;
  for (let i = 0; i < rows.length; i++) {
    const recipe = rows[i];
    const rect = L.cards[i];
    let status = { ok: true, reason: '' };
    if (state.menu.tab === 'craft') status = canCraft(state, recipe.id);
    else if (!canAfford(state.player.inventory, recipe.cost)) status = { ok: false, reason: 'Need more materials' };
    else if (!state.structures.some((s) => s.kind === 'workbench') && recipe.id === 'shelter') status = { ok: true, reason: '' };
    drawCard(ctx, state, recipe, rect, status, state.menu.tab);
  }

  // tip box fills the empty second slot
  const tip = L.tip;
  ctx.fillStyle = 'rgba(26,19,16,0.7)';
  roundRect(ctx, tip.x, tip.y, tip.w, tip.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,90,60,0.35)';
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = "700 14px Georgia, serif";
  ctx.fillStyle = PALETTE.emberHot;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('THE LOOP', tip.x + 18, tip.y + 16);
  const tips = state.menu.tab === 'craft'
    ? 'Gather wood and stone, raise a workbench, then turn branches and flint into tools. A spear is the difference between a night and a grave.'
    : 'A campfire burns down. Feed it wood with G. Cook ashcaps at the flame with F. A shelter keeps wolves from finding your scent.';
  wrap(ctx, tips, tip.w - 36, 17, tip.x + 18, tip.y + 42, 'rgba(214,193,164,0.85)', '400 12px system-ui, sans-serif', 4);
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText(state.menu.tab === 'craft' ? 'Click a recipe to craft it.' : 'Click a structure, then click the ground to place it.', tip.x + 18, tip.y + tip.h - 26);

  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(185,164,137,0.65)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('C craft  ·  B build  ·  ESC close', L.panel.x + L.panel.w / 2, L.panel.y + L.panel.h - 18);
  ctx.restore();
}

export function menuHit(state, mx, my) {
  const L = layoutMenu(state);
  for (const tab of ['craft', 'build']) {
    const r = L.tabs[tab];
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) return { type: 'tab', id: tab };
  }
  const c = L.close;
  if (mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h) return { type: 'close' };
  for (let i = 0; i < L.cards.length; i++) {
    const r = L.cards[i];
    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
      return { type: 'card', index: i, id: L.cards[i].id };
    }
  }
  return { type: 'none' };
}

// ---------------------------------------------------------------- entry

export function drawHud(ctx, state, cameraOk = true) {
  drawDayPanel(ctx, state);
  drawResources(ctx, state);
  drawThreatBanner(ctx, state);
  drawObjective(ctx, state);
  drawVitals(ctx, state);
  drawHotbar(ctx, state);
  drawWeatherChip(ctx, state);
  if (cameraOk) {
    drawPrompt(ctx, state);
    drawWolfMarkers(ctx, state);
  }
  if (state.placing) {
    const recipe = BUILD_RECIPES.find((r) => r.id === state.placing);
    const label = recipe ? `Place ${recipe.name}  ·  Click ground  ·  Right-click cancel` : 'Click ground  ·  Right-click cancel';
    ctx.font = '700 12px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 30;
    const x = VIEW_W / 2 - w / 2;
    const y = VIEW_H - 158;
    ctx.fillStyle = state.placeValid ? 'rgba(40,58,30,0.9)' : 'rgba(64,32,26,0.9)';
    roundRect(ctx, x, y, w, 30, 15);
    ctx.fill();
    ctx.strokeStyle = state.placeValid ? '#9fc26b' : '#d08a78';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, VIEW_W / 2, y + 15.5);
  }
}
