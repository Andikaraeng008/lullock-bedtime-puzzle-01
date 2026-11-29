// Lullock tuning: every number that shapes how slow, dim and quiet the session feels.
// Nothing here is a score, a timer or a fail state: the game only winds down.
export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;

// The ring the player turns, and the nests its petals settle into.
export const PETALS = 8;
export const RING_RADIUS = 218;
export const NEST_RADIUS = 300;
export const SNAP_RADIANS = 0.1;

// Gentle on purpose: the ring never spins fast, and it eases to a stop.
export const MAX_TURN_SPEED = 0.9; // radians per second, drag
export const KEY_TURN_SPEED = 0.45; // radians per second, arrow keys
export const IDLE_DRIFT = 0.05; // radians per second on the title screen
export const TURN_EASE = 6.0; // how fast the ring's speed follows the hand

// A petal that finds its nest drifts out and settles over this long.
export const SETTLE_SECONDS = 0.9;

// How dark and quiet the scene gets as petals settle (0 = opening, 1 = all settled).
export const DIM_MAX = 0.5;
export const DIM_RATE = 0.25; // per second, so the dimming never jumps
export const SOUND_OPEN = 0.35;
export const SOUND_SETTLED = 0.05;

// The closing breathing cue: slow breaths in and out, then goodnight.
export const BREATHE_IN_SECONDS = 4;
export const BREATHE_OUT_SECONDS = 6;
export const BREATHE_CYCLES = 3;
export const BREATHE_PAUSE_SECONDS = 1.4; // quiet beat after the last petal settles

// The eight petal hues (muted, low contrast) and the moon-phase mark each one carries.
export const HUES = [
  { hue: 42, glyph: 'new' },
  { hue: 18, glyph: 'crescent' },
  { hue: 168, glyph: 'quarter' },
  { hue: 198, glyph: 'gibbous' },
  { hue: 262, glyph: 'full' },
  { hue: 318, glyph: 'gibbous' },
  { hue: 92, glyph: 'quarter' },
  { hue: 138, glyph: 'crescent' },
];
