// Cinder Coast Grand Prix — rivals.js
// The five AI drivers and the autopilot they share with the screenshot
// staging. Each driver follows the racing line with a different skill, a
// different line through the corners and a different top speed, and each one
// brakes earlier or later for the hairpin — so the field stays close for a
// whole race instead of spreading out. A little rubber-banding keeps a
// driver that fell behind in touch and reins in one that ran away.

import { createCar, wrapAngle } from './car.js';
import { pointAlong } from './track.js';

/** Seeded random, so a screenshot seed always stages the same race. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Five original drivers, each with a colour, a silhouette and a character.
const DRIVERS = [
  { name: 'MIRA SOL', color: '#a3e635', accent: '#1a2e05', body: 'dart', skill: 0.985, offset: -26, brakeEarly: 1.0 },
  { name: 'BRAM KADE', color: '#22d3ee', accent: '#083344', body: 'boxy', skill: 0.965, offset: 24, brakeEarly: 1.12 },
  { name: 'YUNA PARK', color: '#e879f9', accent: '#4a044e', body: 'coupe', skill: 0.945, offset: -12, brakeEarly: 1.25 },
  { name: 'THEO MARSH', color: '#facc15', accent: '#422006', body: 'long', skill: 0.925, offset: 30, brakeEarly: 1.35 },
  { name: 'INES DUARTE', color: '#60a5fa', accent: '#172554', body: 'wide', skill: 0.905, offset: 8, brakeEarly: 1.45 },
];

/** The five rivals on the grid, in front of the player. */
export function createRivals(track, seed) {
  const random = mulberry32(seed);
  return DRIVERS.map((driver, i) => {
    const slot = gridSlotFor(track, i);
    const car = createCar({
      name: driver.name,
      color: driver.color,
      accent: driver.accent,
      body: driver.body,
      number: i + 2,
      x: slot.x,
      y: slot.y,
      angle: slot.angle,
    });
    car.sample = track.points.length - 1; // hint: just behind the line
    return {
      car,
      skill: driver.skill * (0.97 + random() * 0.06),
      offset: driver.offset,
      brakeEarly: driver.brakeEarly,
    };
  });
}

/** Grid slots 0..4 for the rivals (the player takes slot 5, at the back). */
function gridSlotFor(track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const back = 55 + row * 62;
  const base = pointAlong(track, -back);
  return {
    x: base.x + base.nx * side * 34,
    y: base.y + base.ny * side * 34,
    angle: Math.atan2(base.ty, base.tx),
  };
}

/**
 * The drive input for a car chasing the racing line: steer toward a point
 * ahead on the line (shifted sideways by the driver's own line), and brake
 * when the corner ahead is tight enough to need it. `pace` scales the top
 * speed; `look` is how far ahead the driver aims, in samples.
 */
export function autopilotInput(car, track, pace, look) {
  const n = track.points.length;
  const target = track.points[(car.sample + look) % n];
  const ahead = track.points[(car.sample + look + 14) % n];
  // The corner ahead: how much the line turns over the next stretch.
  const turnNow = Math.atan2(target.ty, target.tx);
  const turnAhead = Math.atan2(ahead.ty, ahead.tx);
  let corner = turnAhead - turnNow;
  while (corner > Math.PI) corner -= 2 * Math.PI;
  while (corner < -Math.PI) corner += 2 * Math.PI;
  const aimX = target.x + target.nx * (car.aimOffset || 0);
  const aimY = target.y + target.ny * (car.aimOffset || 0);
  const wanted = Math.atan2(aimY - car.y, aimX - car.x);
  const steer = Math.max(-1, Math.min(1, wrapAngle(wanted - car.angle) * 2.4));
  // Brake early for a tight corner: the faster the car, the sooner it lifts.
  const cornerSpeed = 560 - Math.min(360, Math.abs(corner) * 1500);
  const targetSpeed = Math.min(560 * pace, cornerSpeed);
  const drive = { throttle: 0, brake: 0, steer, handbrake: false };
  if (car.speed < targetSpeed) drive.throttle = 1;
  else drive.brake = 0.8;
  return drive;
}

/**
 * Step one rival: follow the line with its own skill and offset, and
 * rubber-band gently against the player's progress so the field never
 * spreads into a procession.
 */
export function stepRival(rival, track, playerAlong, dt) {
  const car = rival.car;
  car.aimOffset = rival.offset;
  let pace = rival.skill;
  const gap = playerAlong - car.along;
  if (gap > 500) pace *= 1.05; // behind the player: catch up a touch
  if (gap < -500) pace *= 0.965; // ahead: let the player close in
  const look = 10 + Math.floor(Math.min(22, car.speed / 24));
  const drive = autopilotInput(car, track, pace, look);
  return drive;
}

/** The player's own autopilot, used by the screenshot staging. */
export function playerAutopilot(car, track, dt) {
  car.aimOffset = 0;
  const look = 10 + Math.floor(Math.min(22, car.speed / 24));
  return autopilotInput(car, track, 0.99, look);
}
