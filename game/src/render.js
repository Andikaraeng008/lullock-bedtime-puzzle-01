// Lullock's painter: one canvas, all vector, no images. A night sky, a soft
// moon, a ring of glowing petals and the nests they drift home to, and the
// slow dimming that follows them. Everything stays low contrast so the scene
// stays readable as it darkens.
import { VIEW } from './config.js';
import {
  BREATHE_CYCLES,
  BREATHE_IN_SECONDS,
  BREATHE_OUT_SECONDS,
  NEST_RADIUS,
  PETALS,
  RING_RADIUS,
} from './config.js';
import { breathPhase, breathsDone, petalAngle, petalRadius } from './puzzle.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATHE = 'breathe';
export const SCREEN_GOODNIGHT = 'goodnight';

const TITLE_FONT = 'Georgia, "Times New Roman", serif';
const TEXT_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = { canvas, ctx, scale: 1, offsetX: 0, offsetY: 0 };
  resizeRenderer(renderer);
  window.addEventListener('resize', () => resizeRenderer(renderer));
  return renderer;
}

export function resizeRenderer(renderer) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.canvas.width = Math.round(width * dpr);
  renderer.canvas.height = Math.round(height * dpr);
  renderer.canvas.style.width = `${width}px`;
  renderer.canvas.style.height = `${height}px`;
  renderer.scale = Math.min(width / VIEW.width, height / VIEW.height) * dpr;
  renderer.offsetX = (width * dpr - VIEW.width * renderer.scale) / 2;
  renderer.offsetY = (height * dpr - VIEW.height * renderer.scale) / 2;
}

/** A soft teardrop petal, pointing outward from the ring. */
function petalPath(ctx, x, y, angle, length, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -length);
  ctx.bezierCurveTo(width, -length * 0.4, width * 0.85, length * 0.55, 0, length * 0.75);
  ctx.bezierCurveTo(-width * 0.85, length * 0.55, -width, -length * 0.4, 0, -length);
  ctx.closePath();
  ctx.restore();
}

/** The moon-phase mark a petal carries: new, crescent, quarter, gibbous, full. */
function drawGlyph(ctx, x, y, glyph, radius, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  if (glyph === 'full') {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  } else if (glyph === 'new') {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    if (glyph === 'gibbous') {
      ctx.beginPath();
      ctx.arc(radius * 0.45, 0, radius * 0.8, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
    } else if (glyph === 'crescent') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(radius * 0.55, 0, radius * 0.85, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
}

function drawPetal(ctx, world, petal, bright) {
  const angle = petalAngle(world, petal);
  const radius = petalRadius(world, petal);
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  const x = cx + Math.cos(angle) * radius;
  const y = cy + Math.sin(angle) * radius;
  const glow = petal.settled ? 0.9 : 0.75;
  const light = 62 * bright + 8;
  const grad = ctx.createRadialGradient(x, y - 8, 4, x, y, 44);
  grad.addColorStop(0, `hsla(${petal.hue}, 62%, ${light}%, ${0.95 * bright})`);
  grad.addColorStop(1, `hsla(${petal.hue}, 58%, ${light * 0.62}%, ${0.85 * bright})`);
  petalPath(ctx, x, y, angle, 34, 20);
  ctx.fillStyle = grad;
  ctx.shadowColor = `hsla(${petal.hue}, 70%, 70%, ${0.5 * glow * bright})`;
  ctx.shadowBlur = 22;
  ctx.fill();
  ctx.shadowBlur = 0;
  drawGlyph(ctx, x, y - 2, petal.glyph, 8, `hsla(${petal.hue}, 30%, 92%, ${0.9 * bright})`);
}

function drawNest(ctx, world, nest, index, bright) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  const angle = (index * Math.PI * 2) / PETALS;
  const x = cx + Math.cos(angle) * NEST_RADIUS;
  const y = cy + Math.sin(angle) * NEST_RADIUS;
  ctx.save();
  ctx.strokeStyle = `hsla(${nest.hue}, 45%, 72%, ${0.4 * bright})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 7]);
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawStars(ctx, world, time, bright) {
  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
    ctx.fillStyle = `rgba(235, 238, 255, ${(0.5 * twinkle * bright).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMoon(ctx, world, bright) {
  const x = 240;
  const y = 120;
  const glow = ctx.createRadialGradient(x, y, 10, x, y, 130);
  glow.addColorStop(0, `rgba(246, 220, 160, ${0.5 * bright})`);
  glow.addColorStop(1, 'rgba(246, 220, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 140, y - 140, 280, 280);
  const face = ctx.createRadialGradient(x - 12, y - 14, 4, x, y, 46);
  face.addColorStop(0, `rgba(250, 232, 190, ${0.98 * bright})`);
  face.addColorStop(1, `rgba(232, 200, 140, ${0.9 * bright})`);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(x, y, 44, 0, Math.PI * 2);
  ctx.fill();
}

function drawDots(ctx, world) {
  const cx = VIEW.width / 2;
  const y = VIEW.height - 28;
  for (let i = 0; i < PETALS; i += 1) {
    const x = cx + (i - (PETALS - 1) / 2) * 22;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    if (i < world.settled) {
      ctx.fillStyle = 'rgba(240, 226, 190, 0.85)';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(220, 224, 245, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
}

function drawHint(ctx, world, text) {
  ctx.font = `300 17px ${TEXT_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226, 230, 248, 0.62)';
  ctx.fillText(text, VIEW.width / 2, VIEW.height - 60);
}

function drawBreathe(ctx, world) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2 - 20;
  const phase = breathPhase(world);
  const size = phase.inhale ? lerp(96, 168, phase.at) : lerp(168, 96, phase.at);
  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, size + 70);
  glow.addColorStop(0, 'rgba(214, 206, 244, 0.5)');
  glow.addColorStop(0.6, 'rgba(190, 180, 230, 0.16)');
  glow.addColorStop(1, 'rgba(190, 180, 230, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size + 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 228, 252, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, size, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `300 34px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(238, 236, 250, 0.92)';
  ctx.fillText(phase.inhale ? 'breathe in' : 'breathe out', cx, cy + 12);
  const left = BREATHE_CYCLES - breathsDone(world);
  ctx.font = `300 16px ${TEXT_FONT}`;
  ctx.fillStyle = 'rgba(226, 230, 248, 0.55)';
  ctx.fillText(left > 1 ? `${left} slow breaths left` : 'one slow breath left', cx, VIEW.height - 32);
}

function drawTitle(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = `300 84px ${TITLE_FONT}`;
  ctx.fillStyle = 'rgba(244, 240, 224, 0.96)';
  ctx.fillText('Lullock', VIEW.width / 2, 300);
  ctx.font = `300 20px ${TEXT_FONT}`;
  ctx.fillStyle = 'rgba(226, 230, 248, 0.72)';
  ctx.fillText('turn the ring  ·  settle the petals  ·  breathe', VIEW.width / 2, 344);
  const pulse = 0.55 + 0.25 * Math.sin(world.time * 0.7);
  ctx.font = `300 17px ${TEXT_FONT}`;
  ctx.fillStyle = `rgba(226, 230, 248, ${pulse.toFixed(3)})`;
  ctx.fillText('click or press space to begin', VIEW.width / 2, VIEW.height - 32);
}

function drawGoodnight(ctx, world) {
  const alpha = clamp(world.goodnightTime / 2.5, 0, 1);
  ctx.textAlign = 'center';
  ctx.font = `300 64px ${TITLE_FONT}`;
  ctx.fillStyle = `rgba(244, 240, 224, ${alpha.toFixed(3)})`;
  ctx.fillText('goodnight', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = `300 18px ${TEXT_FONT}`;
  ctx.fillStyle = `rgba(226, 230, 248, ${(alpha * 0.7).toFixed(3)})`;
  ctx.fillText('the petals are home, and so are you', VIEW.width / 2, VIEW.height / 2 + 34);
  if (alpha >= 1) {
    ctx.font = `300 17px ${TEXT_FONT}`;
    ctx.fillStyle = 'rgba(226, 230, 248, 0.6)';
    ctx.fillText('click or press space for once more', VIEW.width / 2, VIEW.height - 32);
  }
}

/** Paint the whole scene: sky, moon, ring, nests, petals, dimming, then the screen. */
export function draw(renderer, world, screen, muted) {
  const { ctx } = renderer;
  const bright = 1 - world.dim * 0.55;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#10142a';
  ctx.fillRect(0, 0, renderer.canvas.width, renderer.canvas.height);
  ctx.setTransform(renderer.scale, 0, 0, renderer.scale, renderer.offsetX, renderer.offsetY);

  // The night sky, cooling as the scene dims.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  const top = Math.round(lerp(38, 14, world.dim));
  const mid = Math.round(lerp(48, 20, world.dim));
  sky.addColorStop(0, `rgb(${top}, ${top + 6}, ${mid + 14})`);
  sky.addColorStop(1, `rgb(16, 18, 38)`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  drawStars(ctx, world, world.time, bright);
  drawMoon(ctx, world, bright);

  // The two rings: the turning ring of petals, the still ring of nests.
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  ctx.strokeStyle = `rgba(210, 216, 240, ${0.16 * bright})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, RING_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, NEST_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < PETALS; i += 1) drawNest(ctx, world, world.nests[i], i, bright);
  for (const petal of world.petals) drawPetal(ctx, world, petal, bright);

  // The dimming itself: a slow veil over everything, plus a soft vignette.
  if (world.dim > 0.001) {
    ctx.fillStyle = `rgba(5, 7, 18, ${(world.dim * 0.5).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const vig = ctx.createRadialGradient(cx, cy, 240, cx, cy, 720);
    vig.addColorStop(0, 'rgba(5, 7, 18, 0)');
    vig.addColorStop(1, `rgba(5, 7, 18, ${(world.dim * 0.35).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  if (screen === SCREEN_PLAY) {
    drawDots(ctx, world);
    drawHint(ctx, world, world.settled === 0 ? 'drag the ring, or use the arrow keys' : 'softly does it — the petals find their own homes');
  } else if (screen === SCREEN_BREATHE) {
    drawBreathe(ctx, world);
  } else if (screen === SCREEN_GOODNIGHT) {
    drawGoodnight(ctx, world);
  } else {
    drawTitle(ctx, world);
  }

  // The sound toggle, bottom right, quiet by design.
  ctx.font = `300 14px ${TEXT_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(226, 230, 248, 0.4)';
  ctx.fillText(muted ? 'sound off  ·  M' : 'sound on  ·  M', VIEW.width - 24, VIEW.height - 24);
}
