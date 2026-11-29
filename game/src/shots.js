// ROKET GRAVITASI — staged states for the screenshots (?shot=...&seed=7).
// Each one builds a dramatic, deterministic frame of the real game: the
// same world, the same physics, frozen at the moment that reads best.

import { makeBody, wake } from './physics.js';
import { TARGET_ALT_PX } from './config.js';

export function stageShot(name, w, input) {
  if (name === 'title') {
    // The title screen draws over the starter yard; nothing to stage.
    return;
  }

  if (name === 'launch') {
    // Rocket mid-flight at ~120 m, flame on, trajectory behind it, a crate
    // tower toppling beside the pad.
    const r = w.rocket;
    r.x = w.launchPadX + 40;
    r.y = 240;
    r.vy = 420;
    r.vx = 30;
    w.launched = true;
    w.flying = true;
    w.fuel = 62;
    w.bestAltM = 103;
    w.score = 120;
    w.camY = 0;
    for (let i = 0; i < 40; i++) {
      w.trails.push({ x: r.x - i * 2, y: Math.max(34, r.y - i * 7) });
    }
    // Topple the starter tower: tip the crates and give them velocity.
    for (const b of w.bodies) {
      if (b.tag === 'crate') {
        b.angle = 0.5;
        b.angVel = 1.2;
        b.vx = 40;
        b.vy = 60;
        wake(b);
      }
      if (b.tag === 'plank') { b.angle = 0.9; b.angVel = 2; wake(b); }
    }
    // A bomb mid-blast near the tower.
    w.bodies.push(makeBody('circle', {
      x: w.launchPadX + 320, y: 120, r: 14, mass: 1.5, tag: 'bomb',
      color: '#1f2937', data: { drag: 0.05 },
    }));
    // Staged flame: the shot shows the rocket mid-thrust, so the flame
    // renders even though no key is held in the screenshot run.
    w.data = { ...(w.data || {}), flame: true };
    for (let i = 0; i < 18; i++) {
      w.particles.push({
        x: w.launchPadX + 320 + (w.rng() - 0.5) * 60,
        y: 120 + (w.rng() - 0.5) * 60,
        vx: (w.rng() - 0.5) * 300, vy: (w.rng() - 0.5) * 300,
        life: 0.7, maxLife: 0.7, size: 3, color: '#fb923c', kind: 'spark',
      });
    }
    return;
  }

  if (name === 'win') {
    // At the 300 m line, banner up, confetti in the air.
    const r = w.rocket;
    r.x = w.launchPadX;
    r.y = 634; // 300 m above the pad top (y = 34)
    r.vy = 120;
    w.launched = true;
    w.flying = true;
    w.fuel = 18;
    w.bestAltM = 300;
    w.score = 300;
    w.camY = 254; // rocket at 634, camera target 634 - 380
    w.banner = { text: 'TARGET REACHED', sub: '300 m — GRAVITY CONQUERED — SCORE 300', color: '#4ade80' };
    w.bannerT = 180;
    for (let i = 0; i < 60; i++) {
      w.trails.push({ x: r.x - i * 1.5, y: Math.max(34, r.y - i * 9) });
    }
    for (let i = 0; i < 36; i++) {
      w.particles.push({
        x: r.x + (w.rng() - 0.5) * 300, y: r.y + (w.rng() - 0.5) * 160,
        vx: (w.rng() - 0.5) * 120, vy: (w.rng() - 0.5) * 120,
        life: 1.4, maxLife: 1.4, size: 3,
        color: ['#22d3ee', '#fbbf24', '#4ade80', '#f472b6'][i % 4], kind: 'spark',
      });
    }
    return;
  }

  if (name === 'crash') {
    // A hard crash beside the pad: explosion, debris, ROCKET LOST banner.
    const r = w.rocket;
    r.x = w.launchPadX + 180;
    r.y = 30;
    r.dead = true;
    w.rocket = null;
    w.rocketsLeft = 2;
    w.fuel = 0;
    w.bestAltM = 86;
    w.score = 86;
    w.banner = { text: 'ROCKET LOST', sub: 'HARD IMPACT — 2 ROCKETS LEFT — PRESS R', color: '#f87171' };
    w.bannerT = 180;
    w.shake = 10;
    for (let i = 0; i < 30; i++) {
      const a = w.rng() * Math.PI * 2;
      const sp = 120 + w.rng() * 400;
      w.particles.push({
        x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.8, maxLife: 0.8, size: 3.5,
        color: ['#fb923c', '#fbbf24', '#f87171', '#fef3c7'][i % 4], kind: 'spark',
      });
    }
    // Debris crates flung from the blast.
    for (const b of w.bodies) {
      if (b.tag === 'crate') {
        b.angle = 0.8;
        b.angVel = 3;
        b.vx = 160;
        b.vy = 200;
        wake(b);
      }
    }
    return;
  }
}
