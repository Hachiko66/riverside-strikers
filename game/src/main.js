// Riverside Strikers — boot and the game loop. The loop runs the world on a
// fixed 60 Hz step with an accumulator, so the match plays the same on any
// display; rendering scales the fixed 1280x720 field to the window.
// `?shot=start|play|goal|end&seed=N` stages one screenshot scene instead of
// playing, and `window.__game` exposes the version and state for playtests.

import { FIELD, STEP } from './config.js';
import { createInput } from './input.js';
import { renderWorld } from './render.js';
import { createSound } from './sound.js';
import { createWorld, startMatch, stepWorld, worldState } from './world.js';
import { stageShot } from './shots.js';

const VERSION = 'riverside-strikers 1.0.1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const world = createWorld(seed);
const input = createInput(canvas);
const sound = createSound();

// A staged screenshot scene sets the world up and the frame loop only draws
// it; a live match is stepped inside frame() instead.
if (shot) stageShot(shot, world);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}

function draw(time) {
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const offsetX = (canvas.width - FIELD.width * scale) / 2;
  const offsetY = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#101820';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  renderWorld(ctx, world, time);
}

function announce() {
  if (!status) return;
  const s = worldState(world);
  const mins = Math.floor(s.clock / 60);
  const secs = String(Math.floor(s.clock % 60)).padStart(2, '0');
  status.textContent = `Riverside ${s.scoreHome}, Harbour ${s.scoreAway}, ${mins}:${secs} left, ${s.phase}`;
}

let last = performance.now();
let accumulator = 0;
let lastAnnounced = '';

function kickoffPressed() {
  // A click anywhere, or Enter/Space, starts the match from the title or
  // full-time screen. takePressed consumes the key so one press starts
  // exactly one match.
  const click = input.takeClick();
  const enter = input.takePressed('Enter') || input.takePressed('Space');
  return click || enter;
}

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    accumulator -= STEP;
    if (!shot) {
      if (world.phase === 'title' || world.phase === 'over') {
        if (kickoffPressed()) {
          sound.unlock();
          startMatch(world);
        }
      } else {
        if (input.takePressed('KeyP')) world.paused = !world.paused;
        if (input.takePressed('KeyM')) sound.setMuted(!sound.isMuted());
        const sounds = stepWorld(world, input, false);
        for (const name of sounds) sound.play(name);
      }
    }
  }
  draw(now / 1000);
  const key = `${world.phase}|${world.teams.home.score}|${world.teams.away.score}|${Math.ceil(world.clock)}`;
  if (key !== lastAnnounced) {
    lastAnnounced = key;
    announce();
  }
  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);
// Switching tabs mid-match used to let the clock run on unseen: pause
// instead, and the player resumes with P when they come back.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && world.phase === 'play') world.paused = true;
});
canvas.focus();
draw(0);
announce();

window.__game = {
  version: VERSION,
  state: () => worldState(world),
  world,
  /** For playtests: start a match without a click. */
  kickoff: () => startMatch(world),
  /** For playtests: drive one fixed step with a scripted input. */
  step: (inputState) => stepWorld(world, inputState, false),
};

requestAnimationFrame(frame);
