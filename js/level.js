// Level data: "Reunion Route 7" - one handcrafted side-scrolling stage.
// Coordinates: y grows downward. Ground top = 620. Level is 7400 x 800.

import { rect } from './physics.js';

export const LEVEL_W = 7400;
export const LEVEL_H = 800;
export const GROUND_Y = 620;

const G = (x, w, top = GROUND_Y) => rect(x, top, w, LEVEL_H - top, { type: 'ground' });
const PLAT = (x, y, w = 100) => rect(x, y, w, 18, { type: 'platform', oneWay: true });
const PLASMA = (x, w) => rect(x, 660, w, LEVEL_H - 660, { type: 'plasma' });
const SPIKES = (x, w) => rect(x, GROUND_Y - 22, w, 22, { type: 'spike' });
const LASER = (x, phase) => rect(x, 380, 10, GROUND_Y - 380, { type: 'laser', phase, period: 2.4, onTime: 1.1 });

/**
 * Build a fresh level (call again to restart a run - all state is reset).
 */
export function buildLevel() {
  const solids = [
    // -- start plaza --
    G(0, 1000),
    // -- section 1: sweeper + spikes --
    G(1160, 940),                       // 1160..2100
    // -- section 2: platform hops over plasma --
    G(2260, 240),                       // 2260..2500
    PLAT(2560, 540), PLAT(2760, 500), PLAT(2960, 540),
    // -- section 3: moving platforms --
    G(3100, 300),                       // 3100..3400
    rect(3480, 550, 100, 18, { type: 'moving', oneWay: true, moveY: { baseY: 550, amp: 70, speed: 1.2 } }),
    rect(3700, 540, 100, 18, { type: 'moving', oneWay: true, moveX: { baseX: 3700, amp: 100, speed: 1.0 } }),
    // -- section 4: laser yard --
    G(3900, 1000),                      // 3900..4900
    // -- section 5: stair climb + drone gauntlet --
    PLAT(5000, 560, 110), PLAT(5200, 500, 110), PLAT(5400, 440, 110),
    // -- final stretch: raised road then plaza --
    G(5600, 400),
    G(6000, 400, 540),                  // raised block 6000..6400 (top 540)
    G(6400, 1000),                      // 6400..7400
  ];

  const hazards = [
    PLASMA(1000, 160),
    PLASMA(2500, 600),
    PLASMA(3400, 500),
    PLASMA(4900, 700),
    SPIKES(1900, 100),
    LASER(4100, 0), LASER(4350, 1.2), LASER(4600, 0.6),
    LASER(6700, 0.3),
  ];

  const enemies = [
    { type: 'sweeper', x: 1500, y: GROUND_Y - 26, w: 36, h: 26, min: 1300, max: 1800, speed: 95 },
    { type: 'drone', x: 2810, y: 396, w: 32, h: 24, minX: 2740, maxX: 2940, amp: 14, speed: 1.4 },
    { type: 'sweeper', x: 4100, y: GROUND_Y - 26, w: 36, h: 26, min: 3950, max: 4300, speed: 110 },
    { type: 'drone', x: 5120, y: 424, w: 32, h: 24, minX: 5040, maxX: 5280, amp: 26, speed: 1.6 },
    { type: 'drone', x: 5450, y: 336, w: 32, h: 24, minX: 5350, maxX: 5580, amp: 16, speed: 1.2 },
    { type: 'sweeper', x: 6150, y: 540 - 26, w: 36, h: 26, min: 6050, max: 6350, speed: 100 },
  ].map((e) => ({ ...e, dir: 1, baseY: e.y, dead: false, deadTimer: 0 }));

  const embers = [
    // start plaza
    [350, 560], [520, 540], [700, 560],
    // over the spikes
    [1930, 520], [1960, 495], [1990, 520],
    // platform hops
    [2610, 495], [2810, 455], [3010, 495],
    // moving platforms
    [3530, 430], [3770, 470],
    // laser yard
    [4225, 555], [4475, 555],
    // stair climb
    [5055, 515], [5255, 455], [5455, 395],
    // final stretch
    [5700, 555], [5850, 555], [6100, 475], [6250, 475], [6600, 555], [6800, 555],
  ].map(([x, y]) => ({ x, y, taken: false, golden: false }));

  // hidden bonus - risky spot above the drone patrol
  embers.push({ x: 2860, y: 380, taken: false, golden: true });

  const checkpoints = [
    { x: 3200, groundY: GROUND_Y, active: false },
    { x: 6500, groundY: GROUND_Y, active: false },
  ];

  const signs = [
    { x: 250, y: 480, text: 'REUNION ROUTE 7 \u2192' },
    { x: 640, y: 505, text: 'SMOOTH RUNS ONLY' },
    { x: 4450, y: 470, text: 'LASER YARD - TIME IT' },
    { x: 6780, y: 500, text: 'BLUNTBORG THIS WAY \u2192' },
  ];

  return {
    width: LEVEL_W,
    height: LEVEL_H,
    solids,
    hazards,
    enemies,
    embers,
    checkpoints,
    signs,
    spawn: { x: 120, y: GROUND_Y - 60 },
    respawnPoint: { x: 120, y: GROUND_Y - 60 },
    bluntborg: { x: 7172, y: GROUND_Y - 12 - 76, w: 56, h: 76, facing: -1, dance: 0, wave: true },
    pedestal: { x: 7200, groundY: GROUND_Y },
    arch: { x: 7000, groundY: GROUND_Y },
    goal: { x: 7100, y: 380, w: 280, h: 240 }, // touching this zone starts the reunion
    plazaTable: { x: 7160, y: GROUND_Y },
  };
}

/** Oscillate moving platforms; stores dx/dy for carrying riders. */
export function updateMovingSolids(level, t) {
  for (const s of level.solids) {
    if (s.type !== 'moving') continue;
    if (s.moveY) {
      const ny = s.moveY.baseY + Math.sin(t * s.moveY.speed) * s.moveY.amp;
      s.dy = ny - s.y;
      s.dx = 0;
      s.y = ny;
    } else if (s.moveX) {
      const nx = s.moveX.baseX + Math.sin(t * s.moveX.speed) * s.moveX.amp;
      s.dx = nx - s.x;
      s.dy = 0;
      s.x = nx;
    }
  }
}

/** Current on/off state of a laser hazard. */
export function isLaserOn(hz, t) {
  return ((t + (hz.phase || 0)) % hz.period) < hz.onTime;
}
