// ROKET GRAVITASI — the yard: what the player builds, the rocket, the
// scoring, the particles, the camera. The physics engine does the pushing;
// this file decides what the game means.

import { makeBody, stepPhysics, wake } from './physics.js';
import {
  GRAVITY, THRUST, FUEL_BURN, FUEL_MAX, ROCKETS_PER_RUN,
  CRASH_SPEED, SOFT_LAND_SPEED, TARGET_ALT_PX, PX_PER_M,
  PLAY_W, GROUND_SCREEN_Y,
} from './config.js';
import { makeRng, range } from './rng.js';

export const TOOLS = [
  { id: 'grab', label: 'GRAB', key: '1' },
  { id: 'crate', label: 'CRATE', key: '2' },
  { id: 'plank', label: 'PLANK', key: '3' },
  { id: 'balloon', label: 'BALLOON', key: '4' },
  { id: 'bomb', label: 'BOMB', key: '5' },
  { id: 'pad', label: 'PAD', key: '6' },
  { id: 'erase', label: 'ERASE', key: '7' },
];

export function createWorld(seed = 7) {
  const rng = makeRng(seed);
  const w = {
    seed, rng,
    bodies: [],
    particles: [],
    trails: [], // rocket trajectory points {x, y}
    rocket: null,
    tool: 'grab',
    plankVertical: false,
    gravityMul: 1,
    wind: 0, // -1..1
    timeScale: 1,
    paused: false,
    slowMo: false,
    fuel: FUEL_MAX,
    rocketsLeft: ROCKETS_PER_RUN,
    score: 0,
    bestAltM: 0,
    landings: 0,
    launched: false,
    flying: false,
    banner: null, // {text, sub, color, t}
    bannerT: 0,
    shake: 0,
    camY: 0,
    solverMs: 0,
    contacts: 0,
    kineticJ: 0,
    fps: 60,
    grabBody: null,
    grabOffset: { x: 0, y: 0 },
    launchPadX: PLAY_W / 2,
    stats: { spawned: 0, exploded: 0 },
  };

  // Launch pad (static) + ground handled by the engine at y=0.
  const pad = makeBody('static', {
    x: w.launchPadX, y: 7, hw: 70, hh: 7, tag: 'pad', color: '#0e7490',
  });
  w.bodies.push(pad);
  w.launchPad = pad;

  spawnRocket(w);
  buildStarterYard(w);
  return w;
}

function buildStarterYard(w) {
  // A small pre-built yard so the first frame already shows a scene:
  // a crate tower right of the pad, a plank ramp, two balloons.
  const cx = w.launchPadX + 260;
  for (let i = 0; i < 3; i++) {
    w.bodies.push(makeBody('box', {
      x: cx, y: 22 + i * 45, hw: 22, hh: 22, mass: 1.2,
      tag: 'crate', color: '#b45309',
    }));
  }
  w.bodies.push(makeBody('box', {
    x: cx - 120, y: 30, hw: 55, hh: 6, mass: 0.8, angle: 0.28,
    tag: 'plank', color: '#d97706',
  }));
  for (const bx of [w.launchPadX - 380, w.launchPadX - 450]) {
    w.bodies.push(makeBody('circle', {
      x: bx, y: 200, r: 18, mass: 0.4, tag: 'balloon', color: '#f472b6',
      data: { lift: 0.86, drag: 0.35 },
    }));
  }
  w.stats.spawned = 6;
}

export function spawnRocket(w) {
  const r = makeBody('circle', {
    x: w.launchPadX, y: 34, r: 16, mass: 1, tag: 'rocket',
    color: '#22d3ee', restitution: 0.1, friction: 0.3,
    data: { drag: 0.08 },
  });
  r.angle = 0;
  w.rocket = r;
  w.bodies.push(r);
  w.fuel = FUEL_MAX;
  w.flying = false;
  w.launched = false;
  w.trails.length = 0;
}

export function explode(w, x, y, radius = 150, power = 900) {
  w.stats.exploded++;
  w.shake = Math.max(w.shake, 14);
  for (let i = 0; i < 26; i++) {
    const a = w.rng() * Math.PI * 2;
    const sp = range(w.rng, 120, 520);
    w.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: range(w.rng, 0.4, 0.9), maxLife: 0.9, size: range(w.rng, 2, 5),
      color: ['#fb923c', '#fbbf24', '#f87171', '#fef3c7'][i % 4], kind: 'spark',
    });
  }
  for (const b of w.bodies) {
    if (b.dead || b.kind === 'static') continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d < radius && d > 1) {
      const f = (1 - d / radius) * power;
      b.vx += (dx / d) * f * b.invMass;
      b.vy += (dy / d) * f * b.invMass;
      b.angVel += (w.rng() - 0.5) * 6;
      wake(b);
    }
  }
  // Bombs chain.
  for (const b of w.bodies) {
    if (b.dead || b.tag !== 'bomb') continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < radius * 0.8) {
      b.dead = true;
      explode(w, b.x, b.y, 130, 750);
    }
  }
}

function showBanner(w, text, sub, color) {
  w.banner = { text, sub, color };
  w.bannerT = 180; // 3 s at 60 fps
}

export function loseRocket(w, reason) {
  const r = w.rocket;
  if (!r) return;
  explode(w, r.x, r.y, 170, 800);
  r.dead = true;
  w.rocket = null;
  w.rocketsLeft--;
  w.flying = false;
  w.launched = false;
  w.autoThrust = false;
  if (w.rocketsLeft > 0) {
    showBanner(w, 'ROCKET LOST', `${reason} — ${w.rocketsLeft} ROCKET${w.rocketsLeft > 1 ? 'S' : ''} LEFT — PRESS R`, '#f87171');
    setTimeout(() => { if (!w.rocket && w.rocketsLeft > 0) spawnRocket(w); }, 900);
  } else {
    showBanner(w, 'OUT OF ROCKETS', 'PRESS R TO TRY AGAIN — BEST ' + Math.round(w.bestAltM) + ' m', '#f87171');
  }
}

function softLand(w, pad) {
  w.fuel = FUEL_MAX;
  w.landings++;
  w.score += 50;
  w.flying = false;
  w.launched = false;
  w.autoThrust = false;
  showBanner(w, 'SOFT LANDING', `REFUELLED +50 — LANDINGS ${w.landings}`, '#4ade80');
}

export function updateWorld(w, input, dt, audio) {
  const r = w.rocket;
  const g = GRAVITY * w.gravityMul;

  // Tool hotkeys.
  for (const t of TOOLS) {
    if (input.wasPressed('Digit' + t.key)) { w.tool = t.id; audio.click(); }
  }
  if (input.wasPressed('KeyM')) audio.toggleMute();
  if (input.wasPressed('KeyS')) { w.slowMo = !w.slowMo; audio.click(); }
  if (input.wasPressed('KeyR')) { resetRun(w); audio.click(); }
  if (input.wasPressed('KeyV')) { w.plankVertical = !w.plankVertical; }

  if (w.paused) {
    audio.setThrust(0);
    return;
  }

  const scale = (w.slowMo ? 0.25 : 1) * w.timeScale;
  const step = dt * scale;

  // --- Build interaction (mouse in world coords) ---
  const camY = w.camY;
  const wx = input.mouse.x;
  const wy = GROUND_SCREEN_Y - input.mouse.y + camY;
  const inPlay = input.mouse.x < PLAY_W && input.mouse.y > 56 && input.mouse.y < 720 - 62;

  if (input.mouse.clicked && inPlay && !w.banner) {
    handleClick(w, wx, wy, audio);
  }
  if (input.mouse.down && w.tool === 'grab' && inPlay) {
    handleGrab(w, input, wx, wy);
  } else if (!input.mouse.down) {
    w.grabBody = null;
  }

  // --- Rocket flight ---
  let thrusting = false;
  if (r && !r.dead) {
    const thrustKey = input.down('Space') || input.down('ArrowUp') || !!w.autoThrust;
    if (thrustKey && w.fuel > 0) {
      thrusting = true;
      const tilt = (input.down('KeyD') || input.down('ArrowRight') ? 1 : 0)
        - (input.down('KeyA') || input.down('ArrowLeft') ? 1 : 0);
      r.data.tilt = (r.data.tilt || 0) + (tilt * 0.5 - (r.data.tilt || 0)) * 0.08;
      const ax = Math.sin(r.data.tilt) * THRUST;
      const ay = Math.cos(r.data.tilt) * THRUST;
      r.vx += ax * step;
      r.vy += ay * step;
      w.fuel = Math.max(0, w.fuel - FUEL_BURN * step);
      w.launched = true;
      w.flying = true;
      if (w.trails.length === 0 || Math.hypot(r.x - w.trails[w.trails.length - 1].x, r.y - w.trails[w.trails.length - 1].y) > 14) {
        w.trails.push({ x: r.x, y: r.y });
        if (w.trails.length > 90) w.trails.shift();
      }
      // Flame particles.
      for (let i = 0; i < 2; i++) {
        w.particles.push({
          x: r.x + (w.rng() - 0.5) * 10, y: r.y - 18,
          vx: (w.rng() - 0.5) * 40, vy: -range(w.rng, 60, 160),
          life: 0.35, maxLife: 0.35, size: range(w.rng, 2, 4.5),
          color: i % 2 ? '#fb923c' : '#fbbf24', kind: 'flame',
        });
      }
    } else {
      r.data.tilt = (r.data.tilt || 0) * 0.92;
    }
    if (w.fuel <= 0) w.autoThrust = false;
    // Balloon lift + wind on balloons.
    for (const b of w.bodies) {
      if (b.dead) continue;
      if (b.tag === 'balloon') {
        b.vy += g * (b.data.lift ?? 0.86) * step;
        b.vx += w.wind * 60 * step;
        if (b.y > 700) { b.vy = Math.min(b.vy, 0); }
      }
    }
    // Altitude + score (altitude measured from the pad top, y = 34).
    const altM = Math.max(0, (r.y - 34) / PX_PER_M);
    if (altM > w.bestAltM) {
      w.bestAltM = altM;
      w.score = Math.max(w.score, Math.round(altM) + w.landings * 50);
    }
    if (altM >= TARGET_ALT_PX / PX_PER_M && !w.data?.won) {
      w.data = w.data || {};
      w.data.won = true;
      showBanner(w, 'TARGET REACHED', '300 m — GRAVITY CONQUERED — SCORE ' + w.score, '#4ade80');
      audio.win();
      for (let i = 0; i < 40; i++) {
        w.particles.push({
          x: r.x + (w.rng() - 0.5) * 200, y: r.y + (w.rng() - 0.5) * 120,
          vx: (w.rng() - 0.5) * 120, vy: range(w.rng, -40, 120),
          life: range(w.rng, 0.8, 1.6), maxLife: 1.6, size: range(w.rng, 2, 5),
          color: ['#22d3ee', '#fbbf24', '#4ade80', '#f472b6'][i % 4], kind: 'spark',
        });
      }
    }
    // Camera follows the rocket.
    const targetCam = Math.max(0, r.y - 380);
    w.camY += (targetCam - w.camY) * 0.06;
  }
  audio.setThrust(thrusting ? 0.8 : 0);

  // --- Physics step (fixed 1/60 substeps) ---
  const t0 = performance.now();
  const sub = 2;
  const sdt = step / sub;
  let contacts = 0, maxImpact = 0;
  for (let i = 0; i < sub; i++) {
    const res = stepPhysics(w.bodies, sdt, g, w.wind * 90);
    contacts += res.contacts;
    if (res.maxImpact > maxImpact) maxImpact = res.maxImpact;
  }
  w.solverMs = performance.now() - t0;
  w.contacts = contacts;

  // --- Impacts: crashes, landings, bomb triggers, balloon pops ---
  if (r && !r.dead) {
    const groundHit = r.y - r.r <= 0.5 && r.vy < 0;
    if (groundHit || (r.data.lastImpact || 0) > 60) {
      const impact = Math.max(-r.vy, r.data.lastImpact || 0);
      const onPad = Math.abs(r.x - w.launchPadX) < 75 && r.y < 60;
      const upright = Math.abs(r.data.tilt || 0) < 0.3;
      if (impact > CRASH_SPEED) {
        loseRocket(w, impact > 600 ? 'HARD IMPACT' : 'CRASHED');
        audio.crash();
      } else if (impact > SOFT_LAND_SPEED && w.flying && onPad && upright) {
        softLand(w);
        audio.beep();
      } else if (impact > SOFT_LAND_SPEED && w.flying) {
        // Hard-ish touchdown off-pad: bounce, no refuel.
        r.vy = Math.abs(r.vy) * 0.3;
      }
      r.data.lastImpact = 0;
    }
    // Rocket resting on the pad at start: keep it still.
    if (!w.launched && r.y < 40 && Math.abs(r.vy) < 30) {
      r.vy = 0; r.vx *= 0.8;
    }
  }
  for (const b of w.bodies) {
    if (b.dead) continue;
    if (b.tag === 'bomb' && (b.data.lastImpact || 0) > 300) {
      b.dead = true;
      explode(w, b.x, b.y, 150, 900);
      audio.crash();
    }
    if (b.tag === 'balloon' && (b.data.lastImpact || 0) > 260) {
      b.dead = true;
      audio.pop();
      for (let i = 0; i < 10; i++) {
        w.particles.push({
          x: b.x, y: b.y, vx: (w.rng() - 0.5) * 200, vy: (w.rng() - 0.5) * 200,
          life: 0.4, maxLife: 0.4, size: 3, color: '#f472b6', kind: 'spark',
        });
      }
    }
    b.data.lastImpact = 0;
  }
  w.bodies = w.bodies.filter((b) => !b.dead);

  // Particles.
  for (const p of w.particles) {
    p.life -= step;
    p.x += p.vx * step;
    p.y += p.vy * step;
    p.vy -= 300 * step * (p.kind === 'flame' ? -0.4 : 1);
  }
  w.particles = w.particles.filter((p) => p.life > 0);

  // Kinetic energy readout.
  let ke = 0;
  for (const b of w.bodies) {
    if (b.kind === 'static' || b.dead) continue;
    ke += 0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy);
  }
  w.kineticJ = ke;

  if (w.bannerT > 0) w.bannerT--;
  if (w.shake > 0) w.shake *= 0.88;
}

function handleClick(w, wx, wy, audio) {
  const gy = Math.max(20, Math.round(wy / 10) * 10);
  const gx = Math.max(30, Math.min(PLAY_W - 30, Math.round(wx / 10) * 10));
  if (w.tool === 'erase') {
    let best = null, bestD = 40;
    for (const b of w.bodies) {
      if (b.kind === 'static' || b.tag === 'rocket') continue;
      const d = Math.hypot(b.x - gx, b.y - gy);
      if (d < bestD) { bestD = d; best = b; }
    }
    if (best) { best.dead = true; audio.click(); }
    return;
  }
  if (w.tool === 'grab') return; // drag handled in update
  if (w.tool === 'bomb') {
    // Clicking a live bomb detonates it.
    for (const b of w.bodies) {
      if (b.tag === 'bomb' && Math.hypot(b.x - gx, b.y - gy) < 55) {
        b.dead = true;
        explode(w, b.x, b.y, 150, 900);
        audio.crash();
        return;
      }
    }
  }
  const defs = {
    crate: () => makeBody('box', { x: gx, y: gy, hw: 22, hh: 22, mass: 1.2, tag: 'crate', color: '#b45309' }),
    plank: () => makeBody('box', {
      x: gx, y: gy, hw: w.plankVertical ? 6 : 55, hh: w.plankVertical ? 55 : 6,
      mass: 0.8, tag: 'plank', color: '#d97706',
    }),
    balloon: () => makeBody('circle', {
      x: gx, y: gy, r: 18, mass: 0.4, tag: 'balloon', color: '#f472b6',
      data: { lift: 0.86, drag: 0.35 },
    }),
    bomb: () => makeBody('circle', {
      x: gx, y: gy, r: 14, mass: 1.5, tag: 'bomb', color: '#1f2937',
      data: { drag: 0.05 },
    }),
    pad: () => makeBody('static', {
      x: gx, y: 7, hw: 60, hh: 7, tag: 'pad', color: '#0e7490',
    }),
  };
  const make = defs[w.tool];
  if (!make) return;
  if (w.bodies.filter((b) => b.kind !== 'static').length >= 60) return;
  const b = make();
  w.bodies.push(b);
  w.stats.spawned++;
  audio.click();
}

function handleGrab(w, input, wx, wy) {
  if (!w.grabBody) {
    let best = null, bestD = 46;
    for (const b of w.bodies) {
      if (b.dead || b.kind === 'static' || b.tag === 'rocket') continue;
      const d = Math.hypot(b.x - wx, b.y - wy);
      if (d < bestD) { bestD = d; best = b; }
    }
    if (best) {
      w.grabBody = best;
      w.grabOffset = { x: best.x - wx, y: best.y - wy };
      wake(best);
    }
  }
  const g = w.grabBody;
  if (g) {
    const tx = wx + w.grabOffset.x, ty = wy + w.grabOffset.y;
    g.vx += (tx - g.x) * 14 * 0.016;
    g.vy += (ty - g.y) * 14 * 0.016;
    g.vx *= 0.86; g.vy *= 0.86;
    g.angVel *= 0.9;
    if (input && input.mouse.wheel !== 0) {
      g.angle += (input.mouse.wheel > 0 ? 1 : -1) * 0.12;
    }
  }
}

export function resetRun(w) {
  const keepPad = w.bodies.filter((b) => b.kind === 'static');
  w.bodies = [...keepPad];
  w.particles.length = 0;
  w.trails.length = 0;
  w.score = 0;
  w.bestAltM = 0;
  w.landings = 0;
  w.rocketsLeft = ROCKETS_PER_RUN;
  w.fuel = FUEL_MAX;
  w.camY = 0;
  w.banner = null;
  w.bannerT = 0;
  w.data = {};
  spawnRocket(w);
  buildStarterYard(w);
}
