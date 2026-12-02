// Cinder Coast Grand Prix — main.js
// The game loop, the states and the input. One fixed step (1/60 s) drives
// the whole race — the live game and the screenshot staging both call
// stepRace, so a staged frame is a frame a real race really reaches. The
// screens are title, countdown, race, paused and results; the player drives
// with the keyboard and clicks the menus with the mouse.

import { buildTrack, TOTAL_LAPS, pointAlong, nearestSample } from './track.js';
import { createCar, stepCar, collideCars, rescueCar, speedKmh } from './car.js';
import { createRivals, stepRival, playerAutopilot } from './rivals.js';
import { createAudio } from './audio.js';
import { buildScenery, drawGround, drawTrack, drawScenery, drawMarks, drawCar, drawSpeedLines } from './render.js';
import {
  VIEW_W, VIEW_H, drawTopBar, drawMinimap, drawCountdown, drawBanner,
  drawTitle, drawPause, drawResults, titleButtons, resultsButtons,
  PLAYER_COLORS, hitButton, formatTime,
} from './hud.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/** The whole game in one object, so the HUD and the renderer read one state. */
const game = {
  track: buildTrack(),
  scenery: null,
  cars: [],
  rivals: [],
  player: null,
  screen: 'title',
  raceMs: 0,
  countdownMs: 3000,
  finishDelayMs: 0,
  position: 6,
  banner: '',
  bannerMs: 0,
  playerColorIndex: 0,
  camera: { x: 0, y: 0, w: VIEW_W, h: VIEW_H },
  marks: [],
  particles: [],
  audio: createAudio(),
  keys: {},
  mouse: { x: 0, y: 0 },
  seed: 1,
};
game.scenery = buildScenery(game.track, 20261202);

/** Put every car on the grid and reset the clocks. */
game.resetRace = function resetRace(seed) {
  const track = game.track;
  game.raceMs = 0;
  game.countdownMs = 3000;
  game.finishDelayMs = 0;
  game.screen = 'countdown';
  game.banner = '';
  game.bannerMs = 0;
  game.marks = [];
  game.particles = [];
  game.rivals = createRivals(track, seed);
  const choice = PLAYER_COLORS[game.playerColorIndex];
  const slot = pointAlong(track, -(55 + 2 * 62));
  const base = track.points[0];
  game.player = createCar({
    name: 'YOU',
    color: choice.color,
    accent: choice.accent,
    body: 'sleek',
    number: 1,
    x: slot.x + slot.nx * 34,
    y: slot.y + slot.ny * 34,
    angle: Math.atan2(base.ty, base.tx),
  });
  // The player takes the back row, slot 5; the rivals fill slots 0..4.
  game.cars = [...game.rivals.map((r) => r.car), game.player];
  for (const car of game.cars) {
    // Wide window here: the back-row grid slots sit ~20 samples behind the line.
    const near = nearestSample(track, car.x, car.y, track.points.length - 1, 48);
    car.sample = near.index;
    // Progress is measured from the start line, so a slot behind it counts
    // negative: its along is near the loop's length, and counting that as a
    // lap already driven would end lap 1 the moment the car crosses the line.
    const along = track.points[near.index].along;
    car.along = along > track.length / 2 ? along - track.length : along;
    car.lap = 1;
    car.lapStart = 0;
    car.lastLapMs = null;
    car.bestLapMs = null;
    car.finished = false;
    car.finishMs = null;
    car.stuckMs = 0;
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
    car.prevRear = null;
  }
  updatePositions();
  updateCamera();
};

/** Rank the field by progress (or finish time) and read the player's place. */
function updatePositions() {
  const rank = (car) => (car.finished ? 1e12 - (car.finishMs || 0) : car.along);
  const ordered = [...game.cars].sort((a, b) => rank(b) - rank(a));
  game.position = ordered.indexOf(game.player) + 1;
}

/** Keep the camera on the player, clamped inside the world. */
function updateCamera() {
  const cam = game.camera;
  cam.x = Math.max(0, Math.min(2600 - VIEW_W, game.player.x - VIEW_W / 2));
  cam.y = Math.max(0, Math.min(1800 - VIEW_H, game.player.y - VIEW_H / 2));
}

/** A lap line crossed: time the lap, flash the banner, chime. */
function crossLapLine(car, nowMs) {
  const lapTime = nowMs - car.lapStart;
  car.lastLapMs = lapTime;
  if (car.bestLapMs === null || lapTime < car.bestLapMs) car.bestLapMs = lapTime;
  car.lapStart = nowMs;
  car.lap += 1;
  if (car === game.player) {
    if (car.lap > TOTAL_LAPS) {
      car.finished = true;
      car.finishMs = nowMs;
      // Let the field finish too: the results screen waits a few seconds
      // while the rivals cross the line behind the player.
      game.finishDelayMs = 6000;
      game.banner = 'FINISHED!';
      game.bannerMs = 3000;
      game.audio.chime(true);
    } else {
      game.banner = car.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${car.lap}/${TOTAL_LAPS}`;
      game.bannerMs = 1800;
      game.audio.chime(false);
    }
  } else if (car.lap > TOTAL_LAPS && !car.finished) {
    car.finished = true;
    car.finishMs = nowMs;
  }
}

/** Leave skid marks and smoke behind a sliding car. */
function leaveMarks(car, dt) {
  const rearX = car.x - Math.cos(car.angle) * 16;
  const rearY = car.y - Math.sin(car.angle) * 16;
  const prev = car.prevRear;
  if (car.skidding && prev) {
    const spread = 9;
    const nx = -Math.sin(car.angle);
    const ny = Math.cos(car.angle);
    for (const side of [-1, 1]) {
      game.marks.push({
        x1: prev.x + nx * side * spread,
        y1: prev.y + ny * side * spread,
        x2: rearX + nx * side * spread,
        y2: rearY + ny * side * spread,
        alpha: 0.5,
      });
    }
    if (game.marks.length > 700) game.marks.splice(0, game.marks.length - 700);
    if (Math.random() < 0.5) {
      game.particles.push({
        kind: 'smoke',
        x: rearX + (Math.random() - 0.5) * 12,
        y: rearY + (Math.random() - 0.5) * 12,
        r: 5 + Math.random() * 6,
        alpha: 0.35,
        life: 0.7,
      });
    }
    if (Math.random() < 0.12) {
      game.particles.push({
        kind: 'spark',
        x: rearX + (Math.random() - 0.5) * 20,
        y: rearY + (Math.random() - 0.5) * 20,
        r: 2,
        alpha: 0.9,
        life: 0.25,
      });
    }
  }
  car.prevRear = { x: rearX, y: rearY };
  void dt;
}

/** The keyboard's drive input for the player. */
function keyboardDrive() {
  const k = game.keys;
  const steer = (k.ArrowLeft || k.a ? -1 : 0) + (k.ArrowRight || k.d ? 1 : 0);
  return {
    throttle: k.ArrowUp || k.w ? 1 : 0,
    brake: k.ArrowDown || k.s ? 1 : 0,
    steer,
    handbrake: !!k[' '],
  };
}

/**
 * One fixed race step. `driveFn`, when given, drives the player (the
 * screenshot staging passes the autopilot); otherwise the keyboard does.
 * During the countdown the lights tick and nobody moves.
 */
game.stepRace = function stepRace(dt, driveFn) {
  if (game.screen === 'countdown') {
    game.countdownMs -= dt * 1000;
    if (game.countdownMs <= 0) {
      game.countdownMs = 0;
      game.screen = 'race';
      game.banner = 'GO!';
      game.bannerMs = 900;
    }
    return;
  }
  if (game.screen !== 'race') return;
  game.raceMs += dt * 1000;
  const drive = driveFn ? driveFn(game) : keyboardDrive();
  stepCar(game.player, drive, dt, game.track);
  for (const rival of game.rivals) {
    const rivalDrive = stepRival(rival, game.track, game.player.along, dt);
    stepCar(rival.car, rivalDrive, dt, game.track);
  }
  for (let i = 0; i < game.cars.length; i += 1) {
    for (let j = i + 1; j < game.cars.length; j += 1) {
      collideCars(game.cars[i], game.cars[j]);
    }
  }
  for (const car of game.cars) {
    // Lap lines: each whole loop length crossed is one lap.
    const lapsDone = Math.floor(car.along / game.track.length);
    if (car.lap === 1 && lapsDone >= 1) crossLapLine(car, game.raceMs);
    else if (car.lap === 2 && lapsDone >= 2) crossLapLine(car, game.raceMs);
    else if (car.lap === 3 && lapsDone >= 3) crossLapLine(car, game.raceMs);
    leaveMarks(car, dt);
    if (!car.finished && car.speed < 25 && car.offTrack) {
      car.stuckMs += dt * 1000;
      if (car.stuckMs > 2000) rescueCar(car, game.track);
    } else {
      car.stuckMs = 0;
    }
  }
  for (let i = game.particles.length - 1; i >= 0; i -= 1) {
    const p = game.particles[i];
    p.life -= dt;
    p.alpha = Math.max(0, p.life * 0.5);
    p.r += dt * 8;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
  if (game.bannerMs > 0) game.bannerMs -= dt * 1000;
  if (game.player.finished && game.screen === 'race') {
    game.finishDelayMs -= dt * 1000;
    if (game.finishDelayMs <= 0) game.screen = 'results';
  }
  updatePositions();
  updateCamera();
  const racing = game.screen === 'race';
  game.audio.update(Math.min(1, game.player.speed / 560), game.player.skidding, racing);
};

/** Draw one frame for the current screen. */
function draw() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  const cam = game.camera;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, cam, game.scenery);
  drawTrack(ctx, game.track, cam);
  drawScenery(ctx, game.scenery);
  drawMarks(ctx, game.marks, game.particles);
  for (const car of game.cars) drawCar(ctx, car);
  ctx.restore();
  drawSpeedLines(ctx, Math.min(1, game.player.speed / 560), VIEW_W, VIEW_H, Math.random);
  drawTopBar(ctx, game);
  drawMinimap(ctx, game);
  drawBanner(ctx, game);
  if (game.screen === 'countdown') drawCountdown(ctx, game);
  if (game.screen === 'paused') drawPause(ctx);
  if (game.screen === 'results') drawResults(ctx, game);
}

/** The live loop: fixed steps, then one draw. */
let lastTime = 0;
let accumulator = 0;
function frame(time) {
  requestAnimationFrame(frame);
  if (lastTime === 0) lastTime = time;
  let elapsed = (time - lastTime) / 1000;
  lastTime = time;
  if (elapsed > 0.25) elapsed = 0.25;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    game.stepRace(STEP, null);
    accumulator -= STEP;
  }
  draw();
}

// ---- input ----

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
}

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  game.audio.ensure();
  game.keys[event.key.length === 1 ? event.key.toLowerCase() : event.key] = true;
  if (event.key === 'Enter' && game.screen === 'title') game.resetRace(game.seed);
  if ((event.key === 'p' || event.key === 'P' || event.key === 'Escape') && (game.screen === 'race' || game.screen === 'paused' || game.screen === 'countdown')) {
    game.screen = game.screen === 'paused' ? 'race' : 'paused';
  }
  if ((event.key === 'r' || event.key === 'R') && game.screen !== 'title') game.resetRace(game.seed);
  if (event.key === 'm' || event.key === 'M') game.audio.toggleMute();
});

window.addEventListener('keyup', (event) => {
  game.keys[event.key.length === 1 ? event.key.toLowerCase() : event.key] = false;
});

canvas.addEventListener('click', (event) => {
  game.audio.ensure();
  const point = canvasPoint(event);
  if (game.screen === 'title') {
    const buttons = titleButtons();
    for (let i = 0; i < buttons.colors.length; i += 1) {
      if (hitButton(point, buttons.colors[i])) {
        game.playerColorIndex = i;
        return;
      }
    }
    if (hitButton(point, buttons.start)) game.resetRace(game.seed);
  } else if (game.screen === 'results') {
    if (hitButton(point, resultsButtons().again)) game.resetRace(game.seed);
  }
});

// ---- boot ----

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '1', 10);
game.seed = Number.isFinite(seedParam) ? seedParam : 1;

if (shot) {
  // Screenshot mode: stage the scene deterministically and draw one frame.
  stageShot(shot, game, game.seed);
  draw();
} else {
  game.resetRace(game.seed);
  game.screen = 'title';
  requestAnimationFrame(frame);
}
