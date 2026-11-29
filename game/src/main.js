// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, play, breathing cue, and goodnight.
//
// ?seed=N fixes the night's layout. ?shot=start|mid|dim|breathe (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createAudio, ensureAudio, playChime, setAudioLevel, toggleMute } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_RESTART, createInput, takeActions, turnRequest } from './input.js';
import { createRandom } from './random.js';
import {
  EVENT_BREATHE,
  EVENT_GOODNIGHT,
  EVENT_SETTLE,
  SCREEN_BREATHE,
  SCREEN_GOODNIGHT,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createWorld,
  keyTurn,
  resetWorld,
  soundTarget,
  stepWorld,
} from './puzzle.js';
import { createRenderer, draw } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Any script error reaches the page title, so a headless run can see it.
window.addEventListener('error', (event) => {
  document.title = `ERR: ${event.message}`;
});

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    draw(renderer, world, scene.screen, audio.muted);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    world.screen = SCREEN_PLAY;
    screen = SCREEN_PLAY;
    ensureAudio(audio);
    setAudioLevel(audio, soundTarget(world));
    announce('Playing. Turn the ring and settle the petals.');
  }

  function handleActions() {
    const actions = takeActions(input);
    if (actions & ACTION_MUTE) {
      const muted = toggleMute(audio);
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      ensureAudio(audio);
      if (screen === SCREEN_TITLE || screen === SCREEN_GOODNIGHT) startGame();
    }
    if (actions & ACTION_RESTART && screen === SCREEN_GOODNIGHT) startGame();
  }

  function step() {
    const turn = turnRequest(input, keyTurn);
    const events = stepWorld(world, STEP, screen === SCREEN_PLAY ? turn : 0);
    if (events & EVENT_SETTLE) {
      playChime(audio);
      setAudioLevel(audio, soundTarget(world));
      announce(`A petal came home. ${world.settled} of 8 settled.`);
    }
    if (events & EVENT_BREATHE) {
      screen = SCREEN_BREATHE;
      announce('Breathe in. Breathe out.');
    }
    if (events & EVENT_GOODNIGHT) {
      screen = SCREEN_GOODNIGHT;
      announce('Goodnight.');
    }
    // The drag's speed is spent each frame: a still hand asks for nothing.
    input.dragTurn = 0;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    draw(renderer, world, screen, audio.muted);
  }

  // Leaving the tab lets the night wait rather than turning unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) accumulator = 0;
  });

  announce('Lullock. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
