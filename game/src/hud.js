// Cinder Coast Grand Prix — hud.js
// The interface that stays off the road: the top bar (lap, speed, position,
// time, best lap), the minimap, the start lights, and the title, pause and
// results screens. All of it is drawn on the canvas, so a screenshot shows
// exactly what a player sees. Buttons are rectangles the mouse can click;
// main.js asks this file where they are.

import { TOTAL_LAPS } from './track.js';
import { speedKmh } from './car.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const BAR_H = 64;
const CREAM = '#f5efdc';
const INK = '#1c1410';
const ORANGE = '#ea580c';
const LIME = '#a3e635';

/** Format a race time in milliseconds as M:SS.mmm. */
export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

/** The top bar: lap, speed, position, race time, best lap. */
export function drawTopBar(ctx, game) {
  ctx.fillStyle = 'rgba(24,16,10,0.88)';
  ctx.fillRect(0, 0, VIEW_W, BAR_H);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(0, BAR_H - 3, VIEW_W, 3);
  ctx.textBaseline = 'alphabetic';
  // Lap.
  drawStat(ctx, 28, 'LAP', `${Math.min(game.player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 150);
  // Speed.
  drawStat(ctx, 200, 'SPEED', `${speedKmh(game.player)}`, 120, 'km/h');
  // Position.
  drawStat(ctx, 350, 'POSITION', `${game.position}/6`, 110);
  // Race time.
  drawStat(ctx, 490, 'TIME', formatTime(game.raceMs), 170);
  // Best lap.
  drawStat(ctx, 680, 'BEST LAP', formatTime(game.player.bestLapMs), 170);
  // Track name, right side.
  ctx.textAlign = 'right';
  ctx.fillStyle = CREAM;
  ctx.font = '900 20px Arial, sans-serif';
  ctx.fillText('CINDER COAST', VIEW_W - 250, 30);
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillStyle = LIME;
  ctx.fillText('GRAND PRIX  •  3 LAPS', VIEW_W - 250, 52);
  ctx.textAlign = 'left';
}

function drawStat(ctx, x, label, value, width, unit) {
  ctx.fillStyle = 'rgba(245,239,220,0.55)';
  ctx.font = '700 11px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, 20);
  ctx.fillStyle = CREAM;
  ctx.font = '900 26px Arial, sans-serif';
  ctx.fillText(value, x, 50);
  if (unit) {
    // Measure while the value's font is still set, so the unit clears it.
    const valueWidth = ctx.measureText(value).width;
    ctx.fillStyle = 'rgba(245,239,220,0.55)';
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillText(unit, x + valueWidth + 8, 50);
  }
}

/** The minimap: the whole loop, small, with a dot per car. */
export function drawMinimap(ctx, game) {
  const w = 210;
  const h = 132;
  const x0 = VIEW_W - w - 16;
  const y0 = BAR_H + 12;
  ctx.fillStyle = 'rgba(24,16,10,0.72)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(245,239,220,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
  const scale = Math.min((w - 24) / 2600, (h - 24) / 1800);
  const ox = x0 + (w - 2600 * scale) / 2;
  const oy = y0 + (h - 1800 * scale) / 2;
  const pts = game.track.points;
  ctx.strokeStyle = '#f5efdc';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(ox + pts[0].x * scale, oy + pts[0].y * scale);
  for (let i = 1; i <= pts.length; i += 1) {
    ctx.lineTo(ox + pts[i % pts.length].x * scale, oy + pts[i % pts.length].y * scale);
  }
  ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car === game.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car === game.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(245,239,220,0.7)';
  ctx.font = '700 10px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CINDER COAST', x0 + 8, y0 + h - 8);
}

/** The 3-2-1-GO lights over the road at the start. */
export function drawCountdown(ctx, game) {
  const cx = VIEW_W / 2;
  const cy = 250;
  ctx.fillStyle = 'rgba(24,16,10,0.82)';
  const bw = 300;
  const bh = 92;
  ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
  const lit = game.countdownMs <= 0 ? 3 : Math.min(2, Math.floor((3000 - game.countdownMs) / 1000));
  for (let i = 0; i < 3; i += 1) {
    const lx = cx - 84 + i * 84;
    const on = game.countdownMs <= 0 ? true : i <= lit;
    ctx.fillStyle = on ? '#e11d2e' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(lx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = CREAM;
  ctx.font = '900 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.countdownMs <= 0 ? 'GO!' : 'GET READY', cx, cy + 84);
  ctx.textAlign = 'left';
}

/** A centred message flash (lap crossed, final lap, off-track warning). */
export function drawBanner(ctx, game) {
  if (!game.banner || game.bannerMs <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, game.bannerMs / 400);
  ctx.fillStyle = 'rgba(24,16,10,0.85)';
  ctx.font = '900 34px Arial, sans-serif';
  const w = ctx.measureText(game.banner).width + 60;
  ctx.fillRect((VIEW_W - w) / 2, 120, w, 58);
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 3;
  ctx.strokeRect((VIEW_W - w) / 2, 120, w, 58);
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'center';
  ctx.fillText(game.banner, VIEW_W / 2, 158);
  ctx.restore();
  ctx.textAlign = 'left';
}

// ---- screens ----

/** Title screen buttons, in canvas coordinates (main.js hit-tests them). */
export function titleButtons() {
  return {
    start: { x: VIEW_W / 2 - 150, y: 620, w: 300, h: 64 },
    colors: [0, 1, 2].map((i) => ({ x: VIEW_W / 2 - 96 + i * 68, y: 540, w: 56, h: 40 })),
  };
}

export const PLAYER_COLORS = [
  { color: '#ea580c', accent: '#451a03', name: 'EMBER' },
  { color: '#a3e635', accent: '#1a2e05', name: 'LIME' },
  { color: '#22d3ee', accent: '#083344', name: 'REEF' },
];

/** The title screen: the track map, the cars, the controls, the start button. */
export function drawTitle(ctx, game) {
  ctx.fillStyle = '#1c1410';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // The track, drawn large behind the text.
  const pts = game.track.points;
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.translate(VIEW_W / 2, 330);
  ctx.scale(0.26, 0.26);
  ctx.translate(-1300, -900);
  ctx.strokeStyle = '#f5efdc';
  ctx.lineWidth = 150;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= pts.length; i += 1) ctx.lineTo(pts[i % pts.length].x, pts[i % pts.length].y);
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = ORANGE;
  ctx.font = '900 64px Arial, sans-serif';
  ctx.fillText('CINDER COAST', VIEW_W / 2, 130);
  ctx.fillStyle = CREAM;
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 172);
  ctx.fillStyle = LIME;
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText('A 3-LAP COASTAL SPRINT  •  6 CARS  •  1 HAIRPIN, 1 CHICANE, 1 LONG STRAIGHT', VIEW_W / 2, 210);
  ctx.fillStyle = CREAM;
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillText('WASD / ARROWS — drive      SPACE — handbrake drift      R — restart      P — pause      M — mute', VIEW_W / 2, 470);
  ctx.fillText('Brake early for the hairpin. The sand will eat your speed. Beat five rivals over three laps.', VIEW_W / 2, 498);
  // Livery picker.
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillStyle = 'rgba(245,239,220,0.7)';
  ctx.fillText('PICK YOUR LIVERY', VIEW_W / 2, 532);
  const buttons = titleButtons();
  PLAYER_COLORS.forEach((choice, i) => {
    const b = buttons.colors[i];
    ctx.fillStyle = choice.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = game.playerColorIndex === i ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = game.playerColorIndex === i ? 4 : 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillText(choice.name, b.x + b.w / 2, b.y + b.h + 18);
  });
  // Start button.
  const s = buttons.start;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px Arial, sans-serif';
  ctx.fillText('START RACE', VIEW_W / 2, s.y + 42);
  ctx.fillStyle = 'rgba(245,239,220,0.6)';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText('or press ENTER', VIEW_W / 2, s.y + s.h + 24);
  ctx.textAlign = 'left';
}

/** The pause screen. */
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(20,12,8,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = CREAM;
  ctx.font = '900 52px Arial, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 330);
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(245,239,220,0.8)';
  ctx.fillText('P or ESC — resume      R — restart from the grid', VIEW_W / 2, 380);
  ctx.textAlign = 'left';
}

/** Results screen buttons. */
export function resultsButtons() {
  return {
    again: { x: VIEW_W / 2 - 150, y: 600, w: 300, h: 64 },
  };
}

/** The finish screen: position, total time, best lap, the field order. */
export function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(20,12,8,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Finishers first, quickest first; then the cars still out, furthest first.
  const ordered = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishMs || 0) - (b.finishMs || 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.along - a.along;
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = LIME;
  ctx.font = '900 54px Arial, sans-serif';
  ctx.fillText(game.position === 1 ? 'YOU WIN!' : `FINISHED ${game.position}${['st', 'nd', 'rd'][game.position - 1] || 'th'}`, VIEW_W / 2, 170);
  ctx.fillStyle = CREAM;
  ctx.font = '900 26px Arial, sans-serif';
  ctx.fillText(`TOTAL TIME  ${formatTime(game.player.finishMs)}      BEST LAP  ${formatTime(game.player.bestLapMs)}`, VIEW_W / 2, 220);
  // The field, in finishing order.
  ctx.font = '700 19px Arial, sans-serif';
  ordered.forEach((car, i) => {
    const y = 280 + i * 42;
    ctx.fillStyle = car === game.player ? ORANGE : 'rgba(245,239,220,0.85)';
    ctx.fillRect(VIEW_W / 2 - 260, y - 24, 520, 34);
    ctx.fillStyle = car === game.player ? '#ffffff' : INK;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.name}`, VIEW_W / 2 - 248, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishMs) : 'DNF', VIEW_W / 2 + 248, y);
  });
  ctx.textAlign = 'center';
  const b = resultsButtons().again;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px Arial, sans-serif';
  ctx.fillText('RACE AGAIN', VIEW_W / 2, b.y + 41);
  ctx.fillStyle = 'rgba(245,239,220,0.6)';
  ctx.font = '700 13px Arial, sans-serif';
  ctx.fillText('or press R', VIEW_W / 2, b.y + b.h + 24);
  ctx.textAlign = 'left';
}

/** True when a point in canvas coordinates falls inside a button rect. */
export function hitButton(point, button) {
  return point.x >= button.x && point.x <= button.x + button.w && point.y >= button.y && point.y <= button.y + button.h;
}
