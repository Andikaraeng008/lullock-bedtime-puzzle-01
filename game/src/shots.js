// The screenshot scenes behind ?shot=start|mid|dim|breathe. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot that
// turns the ring toward the nearest petal still looking for its nest, so the
// frame is what slow play really looks like and the same seed always gives
// the same frame. Nothing here is a shortcut: the petals settle by the same
// snap rule the player's hand uses.
import { STEP } from './config.js';
import { BREATHE_IN_SECONDS, BREATHE_OUT_SECONDS } from './config.js';
import { SCREEN_BREATHE, SCREEN_GOODNIGHT, SCREEN_PLAY, SCREEN_TITLE, angleGap, petalAngle, resetWorld, stepWorld } from './puzzle.js';

const START_SECONDS = 3;
const STEP_SECONDS = STEP;

/** Turn speed that steers the nearest unsettled petal toward its nest. */
function autopilot(world) {
  let best = null;
  let bestGap = Infinity;
  for (const petal of world.petals) {
    if (petal.settled || petal.settling > 0) continue;
    const nestAngle = (petal.nest * Math.PI * 2) / world.petals.length;
    const gap = angleGap(petalAngle(world, petal), nestAngle);
    if (Math.abs(gap) < Math.abs(bestGap)) {
      bestGap = gap;
      best = petal;
    }
  }
  if (best === null) return 0;
  // Turn gently toward the nest, never faster than the keys allow.
  return Math.max(-0.45, Math.min(0.45, bestGap * 2));
}

/** Run the world forward until `count` petals have settled (or it stops moving). */
function playUntil(world, count) {
  const limit = 1200; // seconds of simulated play at most, far more than enough
  let steps = 0;
  while (world.settled < count && steps < limit / STEP_SECONDS) {
    stepWorld(world, STEP_SECONDS, autopilot(world));
    steps += 1;
  }
}

/**
 * Set `world` to the named scene (start, mid, dim or breathe; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'mid' && name !== 'dim' && name !== 'breathe' && name !== 'goodnight') {
    for (let i = 0; i < START_SECONDS / STEP_SECONDS; i += 1) stepWorld(world, STEP_SECONDS, 0);
    return { screen: SCREEN_TITLE };
  }
  world.screen = SCREEN_PLAY;
  if (name === 'mid') {
    playUntil(world, 4);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'dim') {
    playUntil(world, 7);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goodnight') {
    playUntil(world, 8);
    let guard = 0;
    while (world.screen !== SCREEN_GOODNIGHT && guard < 6000) {
      stepWorld(world, STEP_SECONDS, 0);
      guard += 1;
    }
    while (world.goodnightTime < 2.6 && guard < 9000) {
      stepWorld(world, STEP_SECONDS, 0);
      guard += 1;
    }
    return { screen: SCREEN_GOODNIGHT };
  }
  playUntil(world, 8);
  // Let the pause pass and the first slow breath begin, mid-inhale.
  let guard = 0;
  while (world.screen !== SCREEN_BREATHE && guard < 600) {
    stepWorld(world, STEP_SECONDS, 0);
    guard += 1;
  }
  const target = BREATHE_IN_SECONDS * 0.55;
  while (world.breatheTime < target && guard < 3000) {
    stepWorld(world, STEP_SECONDS, 0);
    guard += 1;
  }
  return { screen: SCREEN_BREATHE };
}
