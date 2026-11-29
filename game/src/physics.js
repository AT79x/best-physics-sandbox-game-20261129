// ROKET GRAVITASI — a small 2D rigid-body engine, written for this game.
// Circles and oriented boxes, gravity, SAT collision, impulses with torque
// and friction, sleep for stable towers. No libraries, no network.

import { GRAVITY, RESTITUTION } from './config.js';

let NEXT_ID = 1;

export function makeBody(kind, o) {
  const b = {
    id: NEXT_ID++,
    kind, // 'circle' | 'box' | 'static'
    x: o.x, y: o.y,
    vx: 0, vy: 0,
    angle: o.angle || 0, angVel: 0,
    mass: o.mass ?? 1,
    restitution: o.restitution ?? RESTITUTION,
    friction: o.friction ?? 0.4,
    // circle
    r: o.r || 0,
    // box (half extents)
    hw: o.hw || 0, hh: o.hh || 0,
    // gameplay tags
    tag: o.tag || '', // 'rocket' | 'crate' | 'plank' | 'balloon' | 'bomb' | 'pad' | 'ground'
    color: o.color || '#94a3b8',
    sleeping: false, sleepTimer: 0,
    dead: false,
    data: o.data || {},
  };
  b.invMass = b.mass > 0 && kind !== 'static' ? 1 / b.mass : 0;
  // Moment of inertia: circle (1/2 m r^2), box (m/12 (w^2+h^2)).
  if (kind === 'circle') b.inertia = 0.5 * b.mass * b.r * b.r;
  else if (kind === 'box') b.inertia = (b.mass * ((2 * b.hw) ** 2 + (2 * b.hh) ** 2)) / 12;
  else b.inertia = 0;
  b.invInertia = b.inertia > 0 ? 1 / b.inertia : 0;
  return b;
}

function boxVertices(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const pts = [];
  for (const [lx, ly] of [[-b.hw, -b.hh], [b.hw, -b.hh], [b.hw, b.hh], [-b.hw, b.hh]]) {
    pts.push({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c });
  }
  return pts;
}

function boxAxes(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function project(pts, ax) {
  let lo = Infinity, hi = -Infinity;
  for (const p of pts) {
    const d = p.x * ax.x + p.y * ax.y;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  return { lo, hi };
}

// SAT for two boxes. Returns {nx, ny, depth, px, py} or null.
function collideBoxBox(a, b) {
  const va = boxVertices(a), vb = boxVertices(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let minOverlap = Infinity, minAxis = null;
  for (const ax of axes) {
    const pa = project(va, ax), pb = project(vb, ax);
    const overlap = Math.min(pa.hi, pb.hi) - Math.max(pa.lo, pb.lo);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) { minOverlap = overlap; minAxis = ax; }
  }
  // Normal points from a to b.
  let nx = minAxis.x, ny = minAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: average of the deepest vertices of b inside a.
  let px = 0, py = 0, n = 0;
  for (const p of vb) {
    // inside a? transform into a's local frame
    const c = Math.cos(-a.angle), s = Math.sin(-a.angle);
    const lx = (p.x - a.x) * c - (p.y - a.y) * s;
    const ly = (p.x - a.x) * s + (p.y - a.y) * c;
    if (Math.abs(lx) <= a.hw + 1 && Math.abs(ly) <= a.hh + 1) { px += p.x; py += p.y; n++; }
  }
  if (n === 0) { px = (a.x + b.x) / 2; py = (a.y + b.y) / 2; }
  else { px /= n; py /= n; }
  return { nx, ny, depth: minOverlap, px, py };
}

// Circle vs oriented box. Normal points from box to circle.
function collideCircleBox(c, b) {
  const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle);
  const dx = c.x - b.x, dy = c.y - b.y;
  const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  const cx = Math.max(-b.hw, Math.min(b.hw, lx));
  const cy = Math.max(-b.hh, Math.min(b.hh, ly));
  const ddx = lx - cx, ddy = ly - cy;
  const d2 = ddx * ddx + ddy * ddy;
  if (d2 > c.r * c.r) return null;
  let nx, ny, depth;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    const wnx = ddx / d, wny = ddy / d;
    // back to world frame
    const c2 = Math.cos(b.angle), s2 = Math.sin(b.angle);
    nx = wnx * c2 - wny * s2;
    ny = wnx * s2 + wny * c2;
    depth = c.r - d;
  } else {
    // centre inside the box: push out along the smallest penetration axis
    const px = b.hw - Math.abs(lx), py = b.hh - Math.abs(ly);
    const c2 = Math.cos(b.angle), s2 = Math.sin(b.angle);
    if (px < py) { const sgn = lx >= 0 ? 1 : -1; nx = sgn * c2; ny = sgn * s2; depth = px + c.r; }
    else { const sgn = ly >= 0 ? 1 : -1; nx = -sgn * s2; ny = sgn * c2; depth = py + c.r; }
  }
  const px = c.x - nx * (c.r - depth / 2);
  const py = c.y - ny * (c.r - depth / 2);
  return { nx, ny, depth, px, py };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const r = a.r + b.r;
  if (d2 >= r * r || d2 < 1e-9) return null;
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, depth: r - d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r };
}

function applyImpulse(a, b, m) {
  const { nx, ny, px, py } = m;
  const rax = px - a.x, ray = py - a.y;
  const rbx = px - b.x, rby = py - b.y;
  const avx = a.vx - a.angVel * ray, avy = a.vy + a.angVel * rax;
  const bvx = b.vx - b.angVel * rby, bvy = b.vy + b.angVel * rbx;
  const rvx = bvx - avx, rvy = bvy - avy;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return 0; // separating
  const e = Math.min(a.restitution, b.restitution);
  const raCn = rax * ny - ray * nx;
  const rbCn = rbx * ny - rby * nx;
  const kn = a.invMass + b.invMass + raCn * raCn * a.invInertia + rbCn * rbCn * b.invInertia;
  if (kn === 0) return 0;
  const jn = (-(1 + e) * vn) / kn;
  const ix = jn * nx, iy = jn * ny;
  a.vx -= ix * a.invMass; a.vy -= iy * a.invMass;
  a.angVel -= a.invInertia * (rax * iy - ray * ix);
  b.vx += ix * b.invMass; b.vy += iy * b.invMass;
  b.angVel += b.invInertia * (rbx * iy - rby * ix);
  // Friction.
  const tx = -ny, ty = nx;
  const rvt = (bvx - avx) * tx + (bvy - avy) * ty;
  const raCt = rax * ty - ray * tx;
  const rbCt = rbx * ty - rby * tx;
  const kt = a.invMass + b.invMass + raCt * raCt * a.invInertia + rbCt * rbCt * b.invInertia;
  if (kt > 0) {
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = (-rvt) / kt;
    jt = Math.max(-jn * mu, Math.min(jn * mu, jt));
    a.vx -= jt * tx * a.invMass; a.vy -= jt * ty * a.invMass;
    a.angVel -= a.invInertia * (rax * jt * ty - ray * jt * tx);
    b.vx += jt * tx * b.invMass; b.vy += jt * ty * b.invMass;
    b.angVel += b.invInertia * (rbx * jt * ty - rby * jt * tx);
  }
  return -vn; // impact speed along the normal
}

function positional(a, b, m) {
  const total = a.invMass + b.invMass;
  if (total === 0) return;
  const corr = Math.max(m.depth - 0.5, 0) * 0.8;
  const ax = (m.nx * corr * a.invMass) / total;
  const ay = (m.ny * corr * a.invMass) / total;
  const bx = (m.nx * corr * b.invMass) / total;
  const by = (m.ny * corr * b.invMass) / total;
  a.x -= ax; a.y -= ay;
  b.x += bx; b.y += by;
}

export function collidePair(a, b) {
  let m = null;
  if (a.kind === 'circle' && b.kind === 'circle') m = collideCircleCircle(a, b);
  else if (a.kind === 'box' && b.kind === 'box') m = collideBoxBox(a, b);
  else if (a.kind === 'circle' && b.kind === 'box') {
    m = collideCircleBox(a, b);
    if (m) { m.nx = -m.nx; m.ny = -m.ny; } // normal must point a -> b
  } else if (a.kind === 'box' && b.kind === 'circle') m = collideCircleBox(b, a);
  if (!m) return 0;
  const impact = applyImpulse(a, b, m);
  positional(a, b, m);
  return impact;
}

// Ground is the plane y = 0 (world coords, y up). Bodies rest on it.
export function collideGround(b, groundY = 0) {
  let impact = 0;
  if (b.kind === 'circle') {
    if (b.y - b.r < groundY) {
      const vn = -b.vy;
      b.y = groundY + b.r;
      if (b.vy < 0) {
        impact = -b.vy;
        b.vy = -b.vy * b.restitution;
        b.vx *= (1 - b.friction * 0.2);
      }
      if (Math.abs(b.vy) < 12) b.vy = 0;
      return impact;
    }
    return 0;
  }
  // Box: lowest vertex.
  const vs = boxVertices(b);
  let lowest = Infinity;
  for (const v of vs) if (v.y < lowest) lowest = v.y;
  if (lowest < groundY) {
    const push = groundY - lowest;
    b.y += push;
    if (b.vy < 0) {
      impact = -b.vy;
      b.vy = -b.vy * b.restitution;
      b.vx *= (1 - b.friction * 0.2);
      b.angVel *= 0.7;
    }
    if (Math.abs(b.vy) < 12) b.vy = 0;
    if (Math.abs(b.angVel) < 0.05) b.angVel = 0;
  }
  return impact;
}

export function stepPhysics(bodies, dt, gravity, wind) {
  let contacts = 0;
  let maxImpact = 0;
  for (const b of bodies) {
    if (b.dead || b.kind === 'static') continue;
    if (b.sleeping) continue;
    // Gravity + wind + drag.
    b.vy -= gravity * dt;
    b.vx += wind * dt;
    const dragK = 1 - Math.min(0.5, (b.data.drag ?? 0.1) * dt);
    b.vx *= dragK;
    b.vy *= dragK;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
    b.angVel *= 1 - Math.min(0.5, 0.4 * dt);
    // Sleep check.
    const sp = Math.abs(b.vx) + Math.abs(b.vy);
    if (sp < 10 && Math.abs(b.angVel) < 0.06 && b.y < 400) {
      b.sleepTimer += dt;
      if (b.sleepTimer > 1.2) { b.sleeping = true; b.vx = 0; b.vy = 0; b.angVel = 0; }
    } else b.sleepTimer = 0;
  }
  // Ground.
  for (const b of bodies) {
    if (b.dead || b.kind === 'static') continue;
    const imp = collideGround(b);
    if (imp > 0) {
      contacts++;
      if (imp > maxImpact) maxImpact = imp;
      // Record the hit on the body so the game can tell a soft landing
      // from a crash in the same frame.
      b.data.lastImpact = Math.max(b.data.lastImpact || 0, imp);
    }
  }
  // Pairs.
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.dead) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      if (b.dead) continue;
      if (a.kind === 'static' && b.kind === 'static') continue;
      if (a.sleeping && b.sleeping) continue;
      // Broad phase: bounding circles.
      const ra = a.kind === 'circle' ? a.r : Math.hypot(a.hw, a.hh);
      const rb = b.kind === 'circle' ? b.r : Math.hypot(b.hw, b.hh);
      const dx = b.x - a.x, dy = b.y - a.y;
      if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
      const imp = collidePair(a, b);
      if (imp > 0) {
        contacts++;
        if (imp > maxImpact) maxImpact = imp;
        if (a.sleeping) { a.sleeping = false; a.sleepTimer = 0; }
        if (b.sleeping) { b.sleeping = false; b.sleepTimer = 0; }
        a.data.lastImpact = imp;
        b.data.lastImpact = imp;
      }
    }
  }
  return { contacts, maxImpact };
}

export function wake(b) {
  b.sleeping = false;
  b.sleepTimer = 0;
}
