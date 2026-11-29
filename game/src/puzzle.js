// Lullock's world: one slow ring of petals, one ring of nests, and the long
// wind-down from a bright opening to the breathing cue. No score, no timer,
// no fail state: the only thing that changes is how many petals have settled,
// and the scene dims and quiets with each one.
import {
  BREATHE_CYCLES,
  BREATHE_IN_SECONDS,
  BREATHE_OUT_SECONDS,
  BREATHE_PAUSE_SECONDS,
  DIM_MAX,
  DIM_RATE,
  HUES,
  IDLE_DRIFT,
  KEY_TURN_SPEED,
  MAX_TURN_SPEED,
  NEST_RADIUS,
  PETALS,
  RING_RADIUS,
  SETTLE_SECONDS,
  SNAP_RADIANS,
  SOUND_OPEN,
  SOUND_SETTLED,
  TURN_EASE,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATHE = 'breathe';
export const SCREEN_GOODNIGHT = 'goodnight';

export const EVENT_SETTLE = 1;
export const EVENT_BREATHE = 2;
export const EVENT_GOODNIGHT = 4;

// The ring opens half a slot off every nest, so no petal starts home: each one
// needs at least a small turn before it can settle.
const INITIAL_ANGLE = Math.PI / PETALS;

/** The shortest signed distance between two angles, in (-PI, PI]. */
export function angleGap(from, to) {
  let gap = (to - from) % (Math.PI * 2);
  if (gap > Math.PI) gap -= Math.PI * 2;
  if (gap <= -Math.PI) gap += Math.PI * 2;
  return gap;
}

/** A fresh world: petals in hue order around the ring, nests shuffled around it. */
export function createWorld(random) {
  const nestOrder = random.shuffle(PETALS);
  const petals = [];
  for (let i = 0; i < PETALS; i += 1) {
    petals.push({
      hue: HUES[i].hue,
      glyph: HUES[i].glyph,
      nest: nestOrder[i],
      settled: false,
      settling: 0, // 0 = on the ring, (0, 1] = drifting out to its nest
      snapAngle: 0, // the angle it held when it found its nest, so it never spirals
    });
  }
  const nests = [];
  for (let i = 0; i < PETALS; i += 1) {
    nests.push({ hue: HUES[nestOrder.indexOf(i)].hue, glyph: HUES[nestOrder.indexOf(i)].glyph });
  }
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: random.range(0, 1280),
      y: random.range(0, 800),
      size: random.range(0.6, 1.9),
      phase: random.range(0, Math.PI * 2),
      speed: random.range(0.12, 0.4),
    });
  }
  return {
    screen: SCREEN_TITLE,
    angle: INITIAL_ANGLE,
    velocity: 0,
    petals,
    nests,
    stars,
    settled: 0,
    dim: 0,
    time: 0,
    breatheTime: 0,
    goodnightTime: 0,
    pauseTime: 0,
  };
}

/** Back to the opening: same petals and nests, nothing settled, light restored. */
export function resetWorld(world) {
  world.screen = SCREEN_TITLE;
  world.angle = INITIAL_ANGLE;
  world.velocity = 0;
  world.settled = 0;
  world.dim = 0;
  world.time = 0;
  world.breatheTime = 0;
  world.goodnightTime = 0;
  world.pauseTime = 0;
  for (const petal of world.petals) {
    petal.settled = false;
    petal.settling = 0;
  }
}

/** Where a petal sits right now: on the ring, drifting out, or home in its nest. */
export function petalAngle(world, petal) {
  if (petal.settling > 0 || petal.settled) return petal.snapAngle;
  const slot = world.petals.indexOf(petal);
  return world.angle + (slot * Math.PI * 2) / PETALS;
}

export function petalRadius(world, petal) {
  if (petal.settled) return NEST_RADIUS;
  if (petal.settling > 0) {
    const eased = 1 - (1 - petal.settling) * (1 - petal.settling);
    return RING_RADIUS + (NEST_RADIUS - RING_RADIUS) * eased;
  }
  return RING_RADIUS;
}

function nestAngle(world, petal) {
  return (petal.nest * Math.PI * 2) / PETALS;
}

/** How dark the scene should be for this many settled petals. */
export function dimTarget(world) {
  const share = world.settled / PETALS;
  return DIM_MAX * Math.pow(share, 1.15);
}

/** How loud the pad should be for this many settled petals. */
export function soundTarget(world) {
  const share = world.settled / PETALS;
  return SOUND_OPEN + (SOUND_SETTLED - SOUND_OPEN) * share;
}

/** The breathing circle's phase: 0..1 in, then 0..1 out, over one slow breath. */
export function breathPhase(world) {
  const cycle = BREATHE_IN_SECONDS + BREATHE_OUT_SECONDS;
  const t = world.breatheTime % cycle;
  if (t < BREATHE_IN_SECONDS) return { inhale: true, at: t / BREATHE_IN_SECONDS };
  return { inhale: false, at: (t - BREATHE_IN_SECONDS) / BREATHE_OUT_SECONDS };
}

export function breathsDone(world) {
  const cycle = BREATHE_IN_SECONDS + BREATHE_OUT_SECONDS;
  return Math.floor(world.breatheTime / cycle);
}

/**
 * Advance the world one fixed step. `turn` is the turn speed the hand asks for
 * (-1..1, scaled to radians per second); the ring eases toward it and never
 * hurries. Returns a bitmask of EVENT_SETTLE, EVENT_BREATHE, EVENT_GOODNIGHT.
 */
export function stepWorld(world, dt, turn) {
  let events = 0;
  world.time += dt;

  // The ring eases toward the hand's speed, capped so it always turns slowly.
  const wanted = Math.max(-MAX_TURN_SPEED, Math.min(MAX_TURN_SPEED, turn));
  world.velocity += (wanted - world.velocity) * Math.min(1, TURN_EASE * dt);
  world.angle += world.velocity * dt;

  // The dimming follows the settled petals, slowly, never in a jump.
  const target = dimTarget(world);
  world.dim += (target - world.dim) * Math.min(1, DIM_RATE * dt * 4);

  if (world.screen === SCREEN_TITLE) {
    world.angle += IDLE_DRIFT * dt;
    return events;
  }

  if (world.screen === SCREEN_PLAY) {
    // A petal drifting out finishes its journey and comes home.
    for (const petal of world.petals) {
      if (petal.settling > 0 && !petal.settled) {
        petal.settling = Math.min(1, petal.settling + dt / SETTLE_SECONDS);
        if (petal.settling >= 1) {
          petal.settled = true;
          petal.snapAngle = nestAngle(world, petal);
          world.settled += 1;
          events |= EVENT_SETTLE;
        }
      }
    }
    // One petal at a time finds its nest: the nearest unsettled match in reach.
    if (world.settled < PETALS) {
      let best = null;
      let bestGap = SNAP_RADIANS;
      for (const petal of world.petals) {
        if (petal.settled || petal.settling > 0) continue;
        const gap = Math.abs(angleGap(petalAngle(world, petal), nestAngle(world, petal)));
        if (gap < bestGap) {
          bestGap = gap;
          best = petal;
        }
      }
      if (best !== null) {
        best.snapAngle = petalAngle(world, best);
        best.settling = 0.0001;
      }
    }
    if (world.settled >= PETALS) {
      world.pauseTime += dt;
      if (world.pauseTime >= BREATHE_PAUSE_SECONDS) {
        world.screen = SCREEN_BREATHE;
        world.breatheTime = 0;
        events |= EVENT_BREATHE;
      }
    }
    return events;
  }

  if (world.screen === SCREEN_BREATHE) {
    world.breatheTime += dt;
    if (breathsDone(world) >= BREATHE_CYCLES) {
      world.screen = SCREEN_GOODNIGHT;
      world.goodnightTime = 0;
      events |= EVENT_GOODNIGHT;
    }
    return events;
  }

  if (world.screen === SCREEN_GOODNIGHT) {
    world.goodnightTime += dt;
    return events;
  }
  return events;
}

/** The turn speed the arrow keys ask for: left, right, or still. */
export function keyTurn(left, right) {
  if (left && !right) return -KEY_TURN_SPEED;
  if (right && !left) return KEY_TURN_SPEED;
  return 0;
}
