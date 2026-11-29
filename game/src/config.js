// ROKET GRAVITASI — shared constants: one place for every number the
// physics, the world and the renderer agree on.

export const VIEW = { w: 1280, h: 720 };

// Play area: the world view. The right panel holds the lab telemetry.
export const PLAY_W = 1080;
export const PANEL_X = 1080;
export const TOP_H = 56; // top HUD bar
export const TOOL_H = 62; // bottom toolbar
export const GROUND_SCREEN_Y = 640; // ground line when the camera is at 0

// World scale: 2 px = 1 metre.
export const PX_PER_M = 2;
export const TARGET_ALT_M = 300; // win at 300 m
export const TARGET_ALT_PX = TARGET_ALT_M * PX_PER_M;

// Physics.
export const GRAVITY = 980; // px/s^2 at 1.00x
export const THRUST = 2600; // px/s^2 along the rocket axis
export const FUEL_BURN = 22; // fuel units per second of thrust
export const FUEL_MAX = 100;
export const ROCKETS_PER_RUN = 3;
export const CRASH_SPEED = 340; // px/s vertical impact that destroys a rocket
export const SOFT_LAND_SPEED = 150; // px/s or slower = soft landing
export const DRAG = 0.1; // 1/s linear drag on free bodies
export const RESTITUTION = 0.15;

export const COLORS = {
  bg: '#070a12',
  grid: 'rgba(56,189,248,0.07)',
  cyan: '#22d3ee',
  cyanDim: '#0e7490',
  teal: '#2dd4bf',
  orange: '#fb923c',
  amber: '#fbbf24',
  red: '#f87171',
  green: '#4ade80',
  ink: '#e2e8f0',
  dim: '#94a3b8',
  panel: '#0b1220',
  panelEdge: '#1e3a4c',
  wood: '#b45309',
  woodDark: '#78350f',
  steel: '#64748b',
  glass: 'rgba(103,232,249,0.75)',
};
