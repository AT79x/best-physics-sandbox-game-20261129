// ROKET GRAVITASI — the frame loop: screens, timing, the debug hook the
// play-tests read, and the staged screenshot states (?shot=...&seed=...).

import { createWorld, updateWorld, resetRun } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawFrame } from './render.js';
import { stageShot } from './shots.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shot = params.get('shot') || '';

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(seed);

let screen = 'title';
if (shot) {
  stageShot(shot, world, input);
  screen = shot === 'title' ? 'title' : 'play';
}

const status = document.getElementById('status');
let last = performance.now();
let fps = 60;
let frames = 0;
let fpsT = performance.now();

const callbacks = {
  onLaunch() {
    audio.unlock();
    if (screen === 'title') { screen = 'play'; return; }
    world.autoThrust = !world.autoThrust;
    audio.click();
  },
  onClear() {
    audio.unlock();
    world.bodies = world.bodies.filter((b) => b.kind === 'static' || b.tag === 'rocket');
    world.trails.length = 0;
    audio.click();
  },
  onReset() {
    resetRun(world);
  },
  onPauseToggle() {
    if (screen === 'play') screen = 'pause';
    else if (screen === 'pause') screen = 'play';
  },
};

function startGame() {
  if (screen === 'title') {
    screen = 'play';
    audio.unlock();
    audio.click();
  }
}

canvas.addEventListener('mousedown', () => {
  audio.unlock();
  if (screen === 'title') startGame();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && screen === 'title') startGame();
  if (e.code === 'KeyP' && screen === 'play') { screen = 'pause'; audio.click(); }
  else if (e.code === 'KeyP' && screen === 'pause') { screen = 'play'; audio.click(); }
});

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frames++;
  if (now - fpsT >= 500) {
    fps = Math.round((frames * 1000) / (now - fpsT));
    frames = 0;
    fpsT = now;
    world.fps = fps;
  }

  if (screen === 'play') {
    world.paused = false;
    updateWorld(world, input, dt, audio);
    if (status) {
      const r = world.rocket;
      status.textContent = r
        ? `Altitude ${Math.round(Math.max(0, (r.y - 34) / 2))} metres, fuel ${Math.round(world.fuel)} percent, ${world.rocketsLeft} rockets left, score ${world.score}.`
        : `No rocket. ${world.rocketsLeft} rockets left.`;
    }
  } else if (screen === 'pause') {
    world.paused = true;
  } else {
    world.paused = false;
  }

  drawFrame(ctx, world, screen, input, audio, now / 16, fps, callbacks);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// The play-tests read the live game through this hook.
window.__rocket = {
  get screen() { return screen; },
  set screen(s) { screen = s; },
  world,
  input,
  audio,
  startGame,
  reset() { resetRun(world); screen = 'play'; },
};
