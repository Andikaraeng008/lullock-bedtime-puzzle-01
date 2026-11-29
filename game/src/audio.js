// Lullock's sound: one soft pad that never stops, only quiets, and one quiet
// chime when a petal comes home. Everything is synthesized in code (no audio
// files, no network); it starts only after the player's first gesture, as
// browsers require, and a mute toggle silences it entirely.
import { SOUND_OPEN } from './config.js';

export function createAudio() {
  return {
    context: null,
    padGain: null,
    muted: false,
    level: SOUND_OPEN,
  };
}

/** Build the pad on first gesture; safe to call again, and safe with no audio. */
export function ensureAudio(audio) {
  if (audio.context !== null) {
    if (audio.context.state === 'suspended') audio.context.resume().catch(() => {});
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const context = new Ctx();
    const padGain = context.createGain();
    padGain.gain.value = 0;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.connect(padGain);
    padGain.connect(context.destination);
    // Two low sines, slightly apart, through the filter: a warm hum, not a note.
    for (const [freq, detune] of [[110, -4], [164.81, 3]]) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start();
    }
    // A breath-slow swell on the pad's level, so it never sits flat.
    const lfo = context.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.05;
    const lfoGain = context.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();
    audio.context = context;
    audio.padGain = padGain;
    setAudioLevel(audio, audio.level);
  } catch {
    // No audio on this machine: the game stays silent and keeps working.
    audio.context = null;
  }
}

/** Ease the pad toward its level for how far the night has wound down. */
export function setAudioLevel(audio, level) {
  audio.level = level;
  if (audio.context === null || audio.padGain === null) return;
  try {
    const target = audio.muted ? 0 : level;
    audio.padGain.gain.setTargetAtTime(target, audio.context.currentTime, 0.8);
  } catch {
    // The context went away: silence is fine.
  }
}

/** One soft chime when a petal settles: two high sines that fade, never ring. */
export function playChime(audio) {
  if (audio.context === null || audio.muted) return;
  try {
    const now = audio.context.currentTime;
    for (const [freq, when] of [[523.25, 0], [783.99, 0.08]]) {
      const osc = audio.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = audio.context.createGain();
      gain.gain.setValueAtTime(0, now + when);
      gain.gain.linearRampToValueAtTime(0.09, now + when + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + when + 1.6);
      osc.connect(gain);
      gain.connect(audio.context.destination);
      osc.start(now + when);
      osc.stop(now + when + 1.7);
    }
  } catch {
    // A chime that fails to play is no reason to stop the game.
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  setAudioLevel(audio, audio.level);
  return audio.muted;
}
