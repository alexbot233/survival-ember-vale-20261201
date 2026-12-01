// screens.js — the title card and the run's end, both drawn over the live world.
// They explain the loop and the controls, and they carry the score out.

import { VIEW_W, VIEW_H, PALETTE } from './config.js';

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

export function startButton() {
  return { x: VIEW_W / 2 - 148, y: 574, w: 296, h: 52 };
}

export function restartButton() {
  return { x: VIEW_W / 2 - 168, y: 522, w: 336, h: 50 };
}

function spaced(ctx, text, x, y, spacing) {
  let cursor = x;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
}

function emberButton(ctx, rect, label, time, danger = false) {
  const pulse = 0.65 + Math.sin(time * 3.2) * 0.2;
  ctx.save();
  ctx.shadowColor = danger ? 'rgba(200,70,50,0.55)' : 'rgba(255,140,60,0.5)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = danger ? 'rgba(96,38,32,0.96)' : 'rgba(94,55,32,0.96)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = danger ? `rgba(224,112,94,${pulse})` : `rgba(255,190,110,${pulse})`;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,180,0.12)';
  ctx.lineWidth = 1;
  roundRect(ctx, rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8, 9);
  ctx.stroke();
  ctx.font = "700 18px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  const t = state.time;
  // darken the edges but leave the dusk world breathing through
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, 'rgba(7,9,14,0.78)');
  g.addColorStop(0.42, 'rgba(8,9,14,0.36)');
  g.addColorStop(0.72, 'rgba(8,8,12,0.5)');
  g.addColorStop(1, 'rgba(6,5,8,0.86)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pool = ctx.createRadialGradient(VIEW_W / 2, 300, 40, VIEW_W / 2, 300, 430);
  pool.addColorStop(0, 'rgba(255,122,50,0.12)');
  pool.addColorStop(1, 'rgba(255,122,50,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(214,190,150,0.82)';
  spaced(ctx, 'A SURVIVAL TALE OF ASH AND EMBER', VIEW_W / 2 - 148, 104, 4.5);

  // ember rule
  ctx.strokeStyle = 'rgba(200,150,100,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 210, 122);
  ctx.lineTo(VIEW_W / 2 - 34, 122);
  ctx.moveTo(VIEW_W / 2 + 34, 122);
  ctx.lineTo(VIEW_W / 2 + 210, 122);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 122, 3.2, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = 'rgba(255,90,30,0.5)';
  ctx.shadowBlur = 30;
  const grad = ctx.createLinearGradient(0, 140, 0, 292);
  grad.addColorStop(0, '#fff0c9');
  grad.addColorStop(0.45, '#ffc06b');
  grad.addColorStop(1, '#e85b28');
  ctx.fillStyle = grad;
  ctx.font = "700 88px Georgia, 'Times New Roman', serif";
  ctx.fillText('EMBER', VIEW_W / 2, 238);
  ctx.fillText('HOLLOW', VIEW_W / 2, 320);
  ctx.restore();

  ctx.font = "400 17px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = 'rgba(240,224,199,0.92)';
  ctx.fillText('Gather by day. Build by firelight. Survive the wolves of the night.', VIEW_W / 2, 360);

  // the loop, three small cards
  const cards = [
    ['DAY', 'Wood, stone, berries and caps.'],
    ['DUSK', 'Raise a fire and a lean-to.'],
    ['NIGHT', 'Wolves fear light and shelter.'],
  ];
  const cw = 212;
  const gap = 18;
  const cx0 = VIEW_W / 2 - (cw * 3 + gap * 2) / 2;
  for (let i = 0; i < cards.length; i++) {
    const x = cx0 + i * (cw + gap);
    const y = 382;
    ctx.fillStyle = 'rgba(22,16,13,0.78)';
    roundRect(ctx, x, y, cw, 60, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(138,90,60,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillStyle = i === 2 ? '#e0705e' : PALETTE.emberHot;
    ctx.fillText(cards[i][0], x + 16, y + 22);
    ctx.font = '400 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(216,196,168,0.82)';
    ctx.fillText(cards[i][1], x + 16, y + 42);
  }

  // controls
  const controls = [
    'WASD / Arrows  —  move',
    'E  —  gather (hold)',
    'SPACE  —  spear strike',
    'C  —  craft tools    B  —  build',
    '1–5  —  hotbar: equip / eat',
    'F  —  cook caps    G  —  feed fire',
    'Mouse  —  menus and placement',
    'M  —  mute',
  ];
  const panelX = VIEW_W / 2 - 310;
  const panelY = 456;
  ctx.fillStyle = 'rgba(18,13,11,0.72)';
  roundRect(ctx, panelX, panelY, 620, 96, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,90,60,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  for (let i = 0; i < controls.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(230,210,180,0.9)' : 'rgba(200,180,152,0.82)';
    ctx.fillText(controls[i], panelX + 24 + col * 300, panelY + 21 + row * 20);
  }

  emberButton(ctx, startButton(), 'BEGIN THE WATCH', t, false);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(214,190,150,0.6)';
  ctx.textAlign = 'center';
  ctx.fillText('click  ·  space', VIEW_W / 2, 640);

  ctx.font = "400 11px Georgia, serif";
  ctx.fillStyle = 'rgba(200,180,150,0.4)';
  ctx.fillText('Ember Hollow  ·  an original survival game', VIEW_W / 2, 694);
}

export function drawGameOver(ctx, state) {
  const t = state.time;
  ctx.fillStyle = 'rgba(7,4,6,0.76)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 60, VIEW_W / 2, VIEW_H / 2, 620);
  g.addColorStop(0, 'rgba(90,20,18,0.16)');
  g.addColorStop(1, 'rgba(60,8,10,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const w = 690;
  const h = 470;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 + 8;
  ctx.fillStyle = 'rgba(28,20,17,0.96)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,80,58,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230,170,120,0.1)';
  roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 13);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#c98a74';
  spaced(ctx, 'THE RUN IS OVER', VIEW_W / 2 - 64, y + 44, 4);
  ctx.font = "700 48px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = '#f0d7b6';
  ctx.fillText('The Hollow Claims You', VIEW_W / 2, y + 102);

  const cause = state.deathCause === 'starvation'
    ? 'Hunger took the last of your strength.'
    : state.deathCause === 'wolves'
      ? 'The wolves found you beyond the firelight.'
      : 'The hollow kept what it caught.';
  ctx.font = "400 15px Georgia, serif";
  ctx.fillStyle = 'rgba(220,196,164,0.84)';
  ctx.fillText(cause, VIEW_W / 2, y + 136);

  // score
  ctx.font = "700 74px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = PALETTE.emberHot;
  ctx.fillText(String(state.dayNight.day), VIEW_W / 2, y + 224);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(state.dayNight.day === 1 ? 'DAY SURVIVED' : 'DAYS SURVIVED', VIEW_W / 2, y + 248);

  const stats = [
    ['Gathered', state.stats.gathered],
    ['Wolves felled', state.stats.kills],
    ['Structures', state.stats.built],
    ['Tools', state.stats.crafted],
  ];
  const sw = 128;
  const sx0 = VIEW_W / 2 - (sw * stats.length) / 2;
  for (let i = 0; i < stats.length; i++) {
    const sx = sx0 + i * sw;
    ctx.fillStyle = 'rgba(18,13,11,0.7)';
    roundRect(ctx, sx + 6, y + 274, sw - 12, 66, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(138,90,60,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = "700 24px Georgia, serif";
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(String(stats[i][1]), sx + sw / 2, y + 308);
    ctx.font = '600 9px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(stats[i][0].toUpperCase(), sx + sw / 2, y + 328);
  }

  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,180,152,0.7)';
  ctx.fillText('Every death leaves a better map. Rest, then walk out again.', VIEW_W / 2, y + 372);

  emberButton(ctx, restartButton(), 'WAKE AT A NEW CLEARING', t, true);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(214,190,150,0.6)';
  ctx.fillText('click  ·  R  ·  space', VIEW_W / 2, y + 458);
}
