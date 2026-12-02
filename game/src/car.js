// Cinder Coast Grand Prix — car.js
// One car's physics: an arcade model with a velocity vector, so a car can
// slide. The heading turns with the steering, the engine pushes along the
// heading, and the tyres drag the velocity back toward the heading — hard on
// asphalt, barely at all with the handbrake down, which is what makes the
// drift. Off the asphalt the car bogs down in the sand.

import { TRACK_HALF, advanceProgress, isOffTrack } from './track.js';

const ENGINE_ACCEL = 430; // px/s^2 at full throttle
const BRAKE_DECEL = 640; // px/s^2
const REVERSE_TOP = 110; // px/s backwards
const TOP_SPEED = 560; // px/s on asphalt
const SAND_TOP = 250; // px/s in the sand
const DRAG = 0.32; // 1/s, rolling + air drag on asphalt
const SAND_DRAG = 1.15; // 1/s extra in the sand
const GRIP = 9.0; // 1/s, how fast the tyres kill sideways slide
const DRIFT_GRIP = 2.4; // 1/s with the handbrake down
const STEER_RATE = 2.7; // rad/s at low speed
const CAR_RADIUS = 17; // collision circle

/** A car fresh on the grid: its body style tells rivals apart at a glance. */
export function createCar(options) {
  return {
    name: options.name,
    color: options.color,
    accent: options.accent,
    body: options.body, // 'sleek' | 'boxy' | 'long' | 'wide' | 'dart' | 'coupe'
    number: options.number,
    x: options.x,
    y: options.y,
    angle: options.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    offTrack: false,
    skidding: false,
    distanceToCentre: 0,
    sample: 0,
    along: 0,
    lap: 1,
    lapStart: 0,
    lastLapMs: null,
    bestLapMs: null,
    finished: false,
    finishMs: null,
    stuckMs: 0,
  };
}

/** Wrap an angle into (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}

/**
 * Step one car one frame. `drive` carries throttle (0..1), brake (0..1),
 * steer (-1..1) and handbrake. Returns nothing; the car is updated in place.
 */
export function stepCar(car, drive, dt, track) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  // Split the velocity into forward and sideways parts in the car's frame.
  let forward = car.vx * fx + car.vy * fy;
  let sideways = car.vx * rx + car.vy * ry;

  const prog = advanceProgress(track, car.sample, car.x, car.y);
  car.sample = prog.index;
  car.distanceToCentre = prog.distance;
  car.offTrack = isOffTrack(prog.distance);
  car.along += prog.delta;

  // Engine and brakes push along the heading.
  if (drive.throttle > 0) forward += ENGINE_ACCEL * drive.throttle * dt;
  if (drive.brake > 0) {
    if (forward > 20) forward -= BRAKE_DECEL * drive.brake * dt;
    else forward -= ENGINE_ACCEL * 0.55 * drive.brake * dt; // reverse
  }
  // Drag, heavier in the sand, and a lower top speed off the asphalt.
  const top = car.offTrack ? SAND_TOP : TOP_SPEED;
  forward -= forward * (DRAG + (car.offTrack ? SAND_DRAG : 0)) * dt;
  if (forward > top) forward = top;
  if (forward < -REVERSE_TOP) forward = -REVERSE_TOP;

  // Steering: sharper when slow, lazier at full speed; the handbrake adds yaw.
  const speedFactor = Math.min(1, Math.abs(forward) / 200);
  const steerAuthority = STEER_RATE * (0.45 + 0.55 * (1 - Math.min(1, Math.abs(forward) / TOP_SPEED)));
  car.angle += drive.steer * steerAuthority * speedFactor * Math.sign(forward || 1) * dt;
  if (drive.handbrake) {
    car.angle += drive.steer * 1.5 * speedFactor * dt;
  }

  // The tyres pull the velocity back toward the heading; the handbrake lets go.
  const grip = drive.handbrake ? DRIFT_GRIP : GRIP;
  sideways *= Math.exp(-grip * dt);
  car.skidding = Math.abs(sideways) > 55 && Math.abs(forward) > 140;

  // Recompose the velocity in the (possibly turned) car frame.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const nrx = -nfy;
  const nry = nfx;
  car.vx = nfx * forward + nrx * sideways;
  car.vy = nfy * forward + nry * sideways;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
}

/** Speed in km/h, for the HUD: 560 px/s reads as a 300 km/h grand tourer. */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * 0.55);
}

/**
 * Push two cars apart when their circles overlap: a gentle shove, never a
 * full stop, and each keeps most of its speed along its own heading.
 */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR_RADIUS * 2;
  if (dist >= min || dist === 0) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  // Trade a little speed along the line between them.
  const av = a.vx * nx + a.vy * ny;
  const bv = b.vx * nx + b.vy * ny;
  const exchange = (av - bv) * 0.35;
  a.vx -= nx * exchange;
  a.vy -= ny * exchange;
  b.vx += nx * exchange;
  b.vy += ny * exchange;
}

/**
 * A car that has spun into the sand and stopped gets put back on the
 * centreline, facing the racing line. Called after `stuckMs` of crawling.
 */
export function rescueCar(car, track) {
  const p = track.points[car.sample];
  car.x = p.x;
  car.y = p.y;
  car.angle = Math.atan2(p.ty, p.tx);
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.stuckMs = 0;
}
