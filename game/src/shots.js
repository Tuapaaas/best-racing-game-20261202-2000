// Cinder Coast Grand Prix — shots.js
// The screenshot scenes behind ?shot=start|race|drift|finish&seed=N. Each
// one plays the real race forward from a fresh grid for a fixed number of
// steps, the player's car steered by the same autopilot the rivals use, so
// every frame is what a short race really looks like — and the same seed
// always stages the same frame. The scenes return the screen to draw.

import { playerAutopilot } from './rivals.js';
import { stepCar, rescueCar } from './car.js';

const STEP = 1 / 60;

/** Run the race forward for `seconds`, everyone driving, collisions on. */
function simulate(game, seconds, playerDrive) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    game.stepRace(STEP, playerDrive);
    if (game.screen === 'results') break;
  }
}

/** Drive the player with the autopilot, used by every scene. */
function autoDrive(game) {
  return playerAutopilot(game.player, game.track, STEP);
}

/**
 * Set the game to the named scene and return the screen to draw over it.
 * start: the grid just after GO, the field bunched on the beach straight.
 * race: mid-race, the player diving into the chicane with the pack.
 * drift: the player sliding through the hairpin, skid marks on the road.
 * finish: the race run to its end, the results screen up.
 */
export function stageShot(name, game, seed) {
  game.resetRace(seed);
  if (name === 'finish') {
    simulate(game, 400, autoDrive);
    game.screen = 'results';
    return;
  }
  if (name === 'drift') {
    // Race to the hairpin, then hold the handbrake through it.
    let guard = 0;
    while (guard < 60 * 120) {
      game.stepRace(STEP, autoDrive);
      guard += 1;
      const hairpin = game.track.hairpinIndex;
      const behind = (hairpin - game.player.sample + game.track.points.length) % game.track.points.length;
      if (behind < 26) break;
    }
    const slide = {
      throttle: 0.7,
      brake: 0,
      steer: 1,
      handbrake: true,
    };
    for (let i = 0; i < 55; i += 1) game.stepRace(STEP, () => slide);
    game.screen = 'race';
    return;
  }
  if (name === 'race') {
    simulate(game, 27, autoDrive);
    game.screen = 'race';
    return;
  }
  // start: GO, then two seconds of racing, the field still bunched.
  // The countdown itself takes three seconds, so simulate five in all.
  simulate(game, 5, autoDrive);
  game.screen = 'race';
}

/** Expose the rescue helper to main.js through the same module shape. */
export { rescueCar };
