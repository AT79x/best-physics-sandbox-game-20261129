// ROKET GRAVITASI — everything the eye sees: the dark lab, the yard, the
// rocket, the telemetry panels, the toolbar and the screens. All art is
// drawn in canvas code; no image is loaded.

import {
  VIEW, PLAY_W, PANEL_X, TOP_H, TOOL_H, GROUND_SCREEN_Y,
  PX_PER_M, TARGET_ALT_M, FUEL_MAX, COLORS,
} from './config.js';
import { TOOLS } from './world.js';

const PANEL = {
  sliderX: PANEL_X + 20, sliderW: 160, sliderH: 14,
  gravityY: 132, windY: 196, timeY: 260,
};

function line(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function text(ctx, s, x, y, font, color, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

const MONO = (px, bold = false) => `${bold ? 'bold ' : ''}${px}px "Courier New", monospace`;
const SANS = (px, bold = false) => `${bold ? 'bold ' : ''}${px}px "Segoe UI", sans-serif`;

// World -> screen: y up, ground at GROUND_SCREEN_Y when camY = 0.
export function w2s(w, wx, wy) {
  return { x: wx, y: GROUND_SCREEN_Y - (wy - w.camY) };
}

function drawBackground(ctx, w) {
  rect(ctx, 0, 0, VIEW.w, VIEW.h, COLORS.bg);
  // Faint lab grid, scrolling with the camera.
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const step = 40;
  const yOff = (w.camY % step);
  ctx.beginPath();
  for (let x = 0; x <= PLAY_W; x += step) {
    ctx.moveTo(x, TOP_H);
    ctx.lineTo(x, VIEW.h - TOOL_H);
  }
  for (let y = TOP_H; y <= VIEW.h - TOOL_H; y += step) {
    const yy = y + yOff;
    ctx.moveTo(0, yy);
    ctx.lineTo(PLAY_W, yy);
  }
  ctx.stroke();
  // Soft cyan glow at the launch pad.
  const g = ctx.createRadialGradient(w.launchPadX, GROUND_SCREEN_Y - w.camY, 10, w.launchPadX, GROUND_SCREEN_Y - w.camY, 260);
  g.addColorStop(0, 'rgba(34,211,238,0.10)');
  g.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, TOP_H, PLAY_W, VIEW.h - TOP_H - TOOL_H);
}

function drawAltitudeMarkers(ctx, w) {
  ctx.save();
  ctx.setLineDash([8, 8]);
  for (const m of [100, 200, 300]) {
    const { y } = w2s(w, 0, m * PX_PER_M);
    if (y < TOP_H + 4 || y > VIEW.h - TOOL_H) continue;
    const isTarget = m === TARGET_ALT_M;
    ctx.strokeStyle = isTarget ? 'rgba(74,222,128,0.7)' : 'rgba(226,232,240,0.28)';
    ctx.lineWidth = isTarget ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(PLAY_W - 8, y);
    ctx.stroke();
    text(ctx, isTarget ? `TARGET ${m} m` : `${m} m`, 16, y - 6, MONO(13, true), isTarget ? '#4ade80' : COLORS.dim);
  }
  ctx.restore();
}

function drawGround(ctx, w) {
  const { y } = w2s(w, 0, 0);
  if (y < TOP_H || y > VIEW.h - TOOL_H + 40) return;
  rect(ctx, 0, y, PLAY_W, VIEW.h - TOOL_H - y + 2, '#0d1526');
  line(ctx, 0, y, PLAY_W, y, 2, COLORS.cyanDim);
  // Hazard chevrons along the ground line.
  for (let x = 0; x < PLAY_W; x += 28) {
    line(ctx, x, y + 8, x + 14, y + 20, 3, 'rgba(251,191,36,0.25)');
  }
}

function drawPad(ctx, w, b) {
  const { x, y } = w2s(w, b.x, b.y);
  const hw = b.hw;
  rect(ctx, x - hw, y - 7, hw * 2, 14, '#123043');
  rect(ctx, x - hw, y - 7, hw * 2, 3, COLORS.cyan);
  // Pad lights.
  for (let i = -2; i <= 2; i++) {
    disc(ctx, x + i * 26, y - 10, 3, '#4ade80');
  }
  text(ctx, 'LAUNCH PAD', x, y - 14, MONO(11, true), COLORS.cyanDim, 'center');
}

function drawCrate(ctx, w, b) {
  const { x, y } = w2s(w, b.x, b.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-b.angle);
  rect(ctx, -b.hw, -b.hh, b.hw * 2, b.hh * 2, '#92400e');
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2;
  ctx.strokeRect(-b.hw + 1, -b.hh + 1, b.hw * 2 - 2, b.hh * 2 - 2);
  line(ctx, -b.hw, -b.hh, b.hw, b.hh, 2, '#451a03');
  line(ctx, b.hw, -b.hh, -b.hw, b.hh, 2, '#451a03');
  ctx.restore();
}

function drawPlank(ctx, w, b) {
  const { x, y } = w2s(w, b.x, b.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-b.angle);
  rect(ctx, -b.hw, -b.hh, b.hw * 2, b.hh * 2, '#d97706');
  rect(ctx, -b.hw, -b.hh, b.hw * 2, 3, '#fbbf24');
  ctx.restore();
}

function drawBalloon(ctx, w, b, t) {
  const { x, y } = w2s(w, b.x, b.y);
  const bob = Math.sin(t / 30 + b.id) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  // Envelope.
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.ellipse(0, 0, b.r, b.r * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-6, -7, 5, 8, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // String.
  line(ctx, 0, b.r, 0, b.r + 14, 1, '#94a3b8');
  ctx.restore();
}

function drawBomb(ctx, w, b) {
  const { x, y } = w2s(w, b.x, b.y);
  disc(ctx, x, y, b.r, '#1f2937');
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, b.r, 0, Math.PI * 2);
  ctx.stroke();
  disc(ctx, x - 4, y - 5, 3, '#94a3b8');
  line(ctx, x + 6, y - b.r, x + 12, y - b.r - 8, 2, '#fbbf24');
  disc(ctx, x + 13, y - b.r - 9, 2.5, '#fb923c');
}

function drawRocket(ctx, w, b, t, thrusting) {
  const { x, y } = w2s(w, b.x, b.y);
  const tilt = b.data.tilt || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-tilt);
  // Flame.
  if (thrusting) {
    const fl = 26 + Math.sin(t / 2) * 8 + Math.random() * 6;
    const grad = ctx.createLinearGradient(0, 14, 0, 14 + fl);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.5, '#fb923c');
    grad.addColorStop(1, 'rgba(248,113,113,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-8, 14);
    ctx.lineTo(0, 14 + fl);
    ctx.lineTo(8, 14);
    ctx.closePath();
    ctx.fill();
  }
  // Fins.
  ctx.fillStyle = '#f87171';
  ctx.beginPath();
  ctx.moveTo(-10, 6); ctx.lineTo(-18, 16); ctx.lineTo(-10, 14); ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, 6); ctx.lineTo(18, 16); ctx.lineTo(10, 14); ctx.closePath();
  ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(-10, 0, 10, 0);
  grad.addColorStop(0, '#e2e8f0');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(-10, 10);
  ctx.lineTo(0, 16);
  ctx.lineTo(10, 10);
  ctx.lineTo(10, -14);
  ctx.closePath();
  ctx.fill();
  // Nose cone.
  ctx.fillStyle = '#f87171';
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.quadraticCurveTo(0, -30, 10, -14);
  ctx.closePath();
  ctx.fill();
  // Window.
  disc(ctx, 0, -2, 5, '#0ea5e9');
  disc(ctx, -1.5, -3.5, 1.8, '#bae6fd');
  // Cyan ring.
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawTrail(ctx, w) {
  if (w.trails.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(34,211,238,0.65)';
  ctx.lineWidth = 2;
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  w.trails.forEach((p, i) => {
    const s = w2s(w, p.x, p.y);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, w) {
  for (const p of w.particles) {
    const s = w2s(w, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    disc(ctx, s.x, s.y, p.size, p.color);
  }
  ctx.globalAlpha = 1;
}

function drawBody(ctx, w, b, t, thrusting) {
  if (b.kind === 'static') {
    if (b.tag === 'pad') drawPad(ctx, w, b);
    return;
  }
  if (b.tag === 'rocket') { drawRocket(ctx, w, b, t, thrusting); return; }
  if (b.tag === 'crate') { drawCrate(ctx, w, b); return; }
  if (b.tag === 'plank') { drawPlank(ctx, w, b); return; }
  if (b.tag === 'balloon') { drawBalloon(ctx, w, b, t); return; }
  if (b.tag === 'bomb') { drawBomb(ctx, w, b); return; }
  // Fallback: circle.
  const s = w2s(w, b.x, b.y);
  disc(ctx, s.x, s.y, b.r, b.color);
}

function drawGhost(ctx, w, input) {
  if (!input.mouse.down && w.tool !== 'grab' && w.tool !== 'erase') {
    const m = input.mouse;
    if (m.x < PLAY_W && m.y > TOP_H && m.y < VIEW.h - TOOL_H) {
      const gx = Math.max(30, Math.min(PLAY_W - 30, Math.round(m.x / 10) * 10));
      const gy = Math.max(20, Math.round((GROUND_SCREEN_Y - m.y + w.camY) / 10) * 10);
      const s = w2s(w, gx, gy);
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = COLORS.cyan;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      if (w.tool === 'crate') ctx.strokeRect(s.x - 22, s.y - 22, 44, 44);
      else if (w.tool === 'plank') {
        if (w.plankVertical) ctx.strokeRect(s.x - 6, s.y - 55, 12, 110);
        else ctx.strokeRect(s.x - 55, s.y - 6, 110, 12);
      } else if (w.tool === 'balloon') { ctx.beginPath(); ctx.arc(s.x, s.y, 18, 0, Math.PI * 2); ctx.stroke(); }
      else if (w.tool === 'bomb') { ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, Math.PI * 2); ctx.stroke(); }
      else if (w.tool === 'pad') ctx.strokeRect(s.x - 60, s.y - 7, 120, 14);
      ctx.restore();
    }
  }
}

// ---- HUD ----

function drawTopBar(ctx, w, fps) {
  rect(ctx, 0, 0, VIEW.w, TOP_H, COLORS.panel);
  line(ctx, 0, TOP_H, VIEW.w, TOP_H, 1, COLORS.panelEdge);
  text(ctx, 'ROKET GRAVITASI', 16, 24, MONO(17, true), COLORS.cyan);
  text(ctx, 'PHYSICS SANDBOX // LAB-07', 16, 44, MONO(10), COLORS.dim);

  const r = w.rocket;
  const altM = r ? Math.max(0, (r.y - 34) / PX_PER_M) : 0;
  const vy = r ? -r.vy / PX_PER_M : 0; // m/s up positive
  const tele = (label, value, x, color = COLORS.ink) => {
    text(ctx, label, x, 20, MONO(10), COLORS.dim);
    text(ctx, value, x, 42, MONO(17, true), color);
  };
  tele('ALTITUDE', `${Math.round(altM)} m`, 330);
  tele('VERT VEL', `${vy >= 0 ? '+' : ''}${vy.toFixed(1)} m/s`, 470, vy > 0 ? '#4ade80' : COLORS.ink);
  tele('BEST', `${Math.round(w.bestAltM)} m`, 610, '#fbbf24');
  tele('SCORE', `${w.score}`, 720);
  // Fuel bar.
  text(ctx, 'FUEL', 830, 20, MONO(10), COLORS.dim);
  rect(ctx, 830, 26, 120, 14, '#1e293b');
  rect(ctx, 830, 26, 120 * (w.fuel / FUEL_MAX), 14, w.fuel > 25 ? COLORS.cyan : COLORS.red);
  text(ctx, `${Math.round(w.fuel)}%`, 956, 38, MONO(11, true), COLORS.ink);
  // Rockets left.
  text(ctx, 'ROCKETS', 1000, 20, MONO(10), COLORS.dim);
  for (let i = 0; i < 3; i++) {
    const on = i < w.rocketsLeft;
    ctx.fillStyle = on ? COLORS.cyan : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(1000 + i * 22 + 6, 28);
    ctx.lineTo(1000 + i * 22 + 11, 40);
    ctx.lineTo(1000 + i * 22 + 1, 40);
    ctx.closePath();
    ctx.fill();
  }
  text(ctx, `${fps} FPS`, 1180, 42, MONO(13, true), '#4ade80', 'left');
}

// ---- Right panel ----

function slider(ctx, w, input, label, y, value, min, max, format, onChange) {
  const { sliderX, sliderW, sliderH } = PANEL;
  text(ctx, label, sliderX, y - 8, MONO(10), COLORS.dim);
  const frac = (value - min) / (max - min);
  rect(ctx, sliderX, y, sliderW, sliderH, '#1e293b');
  rect(ctx, sliderX, y, sliderW * frac, sliderH, COLORS.cyan);
  disc(ctx, sliderX + sliderW * frac, y + sliderH / 2, 8, '#e2e8f0');
  text(ctx, format(value), VIEW.w - 8, y + 12, MONO(11, true), COLORS.ink, 'right');
  const m = input.mouse;
  if (m.down && m.x >= sliderX - 8 && m.x <= sliderX + sliderW + 8 && m.y >= y - 6 && m.y <= y + sliderH + 6) {
    const f = Math.max(0, Math.min(1, (m.x - sliderX) / sliderW));
    onChange(min + f * (max - min));
  }
}

function drawPanel(ctx, w, input, audio, screen, callbacks) {
  rect(ctx, PANEL_X, TOP_H, VIEW.w - PANEL_X, VIEW.h - TOP_H, COLORS.panel);
  line(ctx, PANEL_X, TOP_H, PANEL_X, VIEW.h, 1, COLORS.panelEdge);
  const x = PANEL_X + 20;
  text(ctx, 'SIMULATION', x, TOP_H + 28, MONO(13, true), COLORS.cyan);
  text(ctx, screen === 'pause' ? '// PAUSED' : '// LIVE', x + 108, TOP_H + 28, MONO(11, true), screen === 'pause' ? '#fbbf24' : '#4ade80');

  slider(ctx, w, input, 'GRAVITY', PANEL.gravityY, w.gravityMul, 0.25, 2, (v) => `${v.toFixed(2)} g`,
    (v) => { w.gravityMul = Math.round(v * 20) / 20; });
  slider(ctx, w, input, 'WIND', PANEL.windY, w.wind, -1, 1, (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`,
    (v) => { w.wind = Math.round(v * 10) / 10; });
  slider(ctx, w, input, 'TIME SCALE', PANEL.timeY, w.timeScale, 0.25, 2, (v) => `${v.toFixed(2)}x`,
    (v) => { w.timeScale = Math.round(v * 20) / 20; });

  // Telemetry.
  const ty = 320;
  text(ctx, 'TELEMETRY', x, ty, MONO(11, true), COLORS.dim);
  const bodies = w.bodies.filter((b) => !b.dead).length;
  const rows = [
    ['BODIES', `${bodies}`],
    ['CONTACTS', `${w.contacts}`],
    ['SOLVER', `${w.solverMs.toFixed(2)} ms`],
    ['KINETIC', `${Math.round(w.kineticJ).toLocaleString('en-US')} J`],
    ['LANDINGS', `${w.landings}`],
    ['PARTS BUILT', `${w.stats.spawned}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x, ty + 26 + i * 20, MONO(11), COLORS.dim);
    text(ctx, v, PANEL_X + 180, ty + 26 + i * 20, MONO(11, true), COLORS.ink, 'right');
  });

  // Buttons.
  const by = 440;
  const bw = 160, bh = 34;
  const btn = (label, yy, cb, color = COLORS.cyan) => {
    const hov = input.hover(x, yy, bw, bh);
    rect(ctx, x, yy, bw, bh, hov ? '#14324a' : '#0d1b2a');
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, yy, bw, bh);
    text(ctx, label, x + bw / 2, yy + 22, MONO(12, true), color, 'center');
    input.button(label, x, yy, bw, bh, cb);
  };
  btn(screen === 'pause' ? 'RESUME  [P]' : 'PAUSE  [P]', by, () => { callbacks.onPauseToggle(); audio.click(); });
  btn(w.slowMo ? 'SLOW-MO ON  [S]' : 'SLOW-MO  [S]', by + 44, () => { w.slowMo = !w.slowMo; audio.click(); }, '#fbbf24');
  btn('RESET RUN  [R]', by + 88, () => { callbacks.onReset(); audio.click(); }, '#f87171');
  btn(audio.muted ? 'SOUND OFF  [M]' : 'SOUND ON  [M]', by + 132, () => { audio.toggleMute(); }, '#4ade80');

  text(ctx, 'SPACE thrust · A/D tilt', x, by + 178, MONO(10), COLORS.dim);
  text(ctx, '1-7 tools · V plank', x, by + 194, MONO(10), COLORS.dim);
  text(ctx, 'P jeda · R ulang · M suara', x, by + 210, MONO(10), COLORS.dim);
}

// ---- Bottom toolbar ----

function drawToolbar(ctx, w, input, audio, onLaunch, onClear) {
  const y0 = VIEW.h - TOOL_H;
  rect(ctx, 0, y0, VIEW.w, TOOL_H, COLORS.panel);
  line(ctx, 0, y0, VIEW.w, y0, 1, COLORS.panelEdge);
  let x = 12;
  for (const t of TOOLS) {
    const bw = 86, bh = 40;
    const active = w.tool === t.id;
    const hov = input.hover(x, y0 + 11, bw, bh);
    rect(ctx, x, y0 + 11, bw, bh, active ? '#0e7490' : hov ? '#14324a' : '#0d1b2a');
    ctx.strokeStyle = active ? COLORS.cyan : '#1e3a4c';
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeRect(x, y0 + 11, bw, bh);
    text(ctx, t.label, x + bw / 2, y0 + 28, MONO(11, true), active ? '#ffffff' : COLORS.ink, 'center');
    text(ctx, `[${t.key}]`, x + bw / 2, y0 + 42, MONO(9), COLORS.dim, 'center');
    input.button('tool-' + t.id, x, y0 + 11, bw, bh, () => { w.tool = t.id; audio.click(); });
    x += bw + 6;
  }
  // Plank orientation toggle.
  const obx = x;
  rect(ctx, obx, y0 + 11, 60, 40, '#0d1b2a');
  ctx.strokeStyle = '#1e3a4c';
  ctx.strokeRect(obx, y0 + 11, 60, 40);
  text(ctx, w.plankVertical ? 'PLANK |' : 'PLANK —', obx + 30, y0 + 28, MONO(10, true), COLORS.ink, 'center');
  text(ctx, '[V]', obx + 30, y0 + 42, MONO(9), COLORS.dim, 'center');
  input.button('plank-orient', obx, y0 + 11, 60, 40, () => { w.plankVertical = !w.plankVertical; audio.click(); });
  x = obx + 66;

  // LAUNCH button.
  const lx = PLAY_W - 250;
  const lhov = input.hover(lx, y0 + 8, 120, 46);
  rect(ctx, lx, y0 + 8, 120, 46, lhov ? '#0891b2' : '#0e7490');
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.strokeRect(lx, y0 + 8, 120, 46);
  text(ctx, 'LAUNCH', lx + 60, y0 + 38, MONO(16, true), '#ffffff', 'center');
  input.button('launch', lx, y0 + 8, 120, 46, onLaunch);
  // CLEAR button.
  const cx = PLAY_W - 122;
  rect(ctx, cx, y0 + 8, 110, 46, '#0d1b2a');
  ctx.strokeStyle = '#f87171';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx, y0 + 8, 110, 46);
  text(ctx, 'CLEAR', cx + 55, y0 + 38, MONO(13, true), '#f87171', 'center');
  input.button('clear', cx, y0 + 8, 110, 46, onClear);
  void x;
}

// ---- Screens ----

function drawBanner(ctx, w) {
  if (!w.banner || w.bannerT <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, w.bannerT / 30);
  ctx.textAlign = 'center';
  ctx.font = SANS(52, true);
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#070a12';
  ctx.strokeText(w.banner.text, PLAY_W / 2, 240);
  ctx.fillStyle = w.banner.color;
  ctx.fillText(w.banner.text, PLAY_W / 2, 240);
  ctx.font = MONO(16, true);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(w.banner.sub, PLAY_W / 2, 276);
  ctx.restore();
}

export function drawTitle(ctx, w, input, t) {
  // Dimmed yard behind.
  drawBackground(ctx, w);
  drawAltitudeMarkers(ctx, w);
  drawGround(ctx, w);
  for (const b of w.bodies) drawBody(ctx, w, b, t, false);
  ctx.fillStyle = 'rgba(7,10,18,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  text(ctx, 'ROKET GRAVITASI', PLAY_W / 2, 150, MONO(56, true), COLORS.cyan, 'center');
  text(ctx, '— PHYSICS SANDBOX // LAB-07 —', PLAY_W / 2, 190, MONO(15), COLORS.dim, 'center');
  text(ctx, 'Build a launch yard. Light the rocket. Beat gravity.', PLAY_W / 2, 232, SANS(19), COLORS.ink, 'center');
  text(ctx, 'Reach 300 m to win. Land soft on a pad to refuel.', PLAY_W / 2, 262, SANS(19), COLORS.ink, 'center');
  text(ctx, 'A hard crash costs a rocket — you have 3.', PLAY_W / 2, 292, SANS(19), COLORS.ink, 'center');

  const blink = Math.sin(t / 14) > -0.2;
  if (blink) {
    text(ctx, 'ENTER atau klik — MULAI', PLAY_W / 2, 380, MONO(20, true), '#ffffff', 'center');
  }
  text(ctx, 'SPACE tahan — dorong roket · A / D miring', PLAY_W / 2, 440, MONO(14), COLORS.dim, 'center');
  text(ctx, 'Mouse: pilih alat, klik untuk membangun · seret untuk geser', PLAY_W / 2, 466, MONO(14), COLORS.dim, 'center');
  text(ctx, '1-7 alat · G gravitasi · angin · slow-mo · P jeda · R ulang · M suara', PLAY_W / 2, 492, MONO(14), COLORS.dim, 'center');
  text(ctx, 'Semua fisika, gambar dan suara dibuat segar untuk game ini — tanpa pustaka.', PLAY_W / 2, 540, MONO(12), '#4ade80', 'center');
  void input;
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(7,10,18,0.7)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'JEDA', PLAY_W / 2, 330, MONO(56, true), '#fbbf24', 'center');
  text(ctx, 'Tekan P untuk lanjut · R untuk mulai dari awal', PLAY_W / 2, 380, SANS(18), COLORS.ink, 'center');
}

export function drawFrame(ctx, w, screen, input, audio, t, fps, callbacks) {
  ctx.save();
  if (w.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);
  }
  const thrusting = !!(w.rocket && !w.rocket.dead && (input.down('Space') || input.down('ArrowUp')) && w.fuel > 0 && !w.paused)
    || !!(w.data && w.data.flame && w.rocket && !w.rocket.dead);
  if (screen === 'title') {
    ctx.restore();
    drawTitle(ctx, w, input, t);
    drawTopBar(ctx, w, fps);
    return;
  }
  drawBackground(ctx, w);
  drawAltitudeMarkers(ctx, w);
  drawGround(ctx, w);
  drawTrail(ctx, w);
  for (const b of w.bodies) drawBody(ctx, w, b, t, thrusting && b.tag === 'rocket');
  drawParticles(ctx, w);
  drawGhost(ctx, w, input);
  drawTopBar(ctx, w, fps);
  drawPanel(ctx, w, input, audio, screen, callbacks);
  drawToolbar(ctx, w, input, audio, callbacks.onLaunch, callbacks.onClear);
  drawBanner(ctx, w);
  if (screen === 'pause') drawPause(ctx);
  ctx.restore();
}
