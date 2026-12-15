// Level data: three stages ending in the Overseer Prime arena.
// Coordinates: y grows downward. Ground top = 620. Levels are ~7-8k x 800.

import { rect, overlap } from './physics.js';
import { BOSS } from './config.js';

export const LEVEL_H = 800;
export const GROUND_Y = 620;

const G = (x, w, top = GROUND_Y) => rect(x, top, w, LEVEL_H - top, { type: 'ground' });
const PLAT = (x, y, w = 100) => rect(x, y, w, 18, { type: 'platform', oneWay: true });
const PLASMA = (x, w) => rect(x, 660, w, LEVEL_H - 660, { type: 'plasma' });
const SPIKES = (x, w) => rect(x, GROUND_Y - 22, w, 22, { type: 'spike' });
const LASER = (x, phase) => rect(x, 380, 10, GROUND_Y - 380, { type: 'laser', phase, period: 2.4, onTime: 1.1 });

const SENTRY = (x) => ({ type: 'sentry', x, y: GROUND_Y - 34, w: 30, h: 34, range: 520, fireCooldown: 1.7 });
const HOPBOT = (x) => ({ type: 'hopbot', x, y: GROUND_Y - 28, w: 30, h: 28, speed: 0 });
const SPIKER = (x, min, max, speed = 100) => ({ type: 'spiker', x, y: GROUND_Y - 26, w: 36, h: 26, min, max, speed, spiky: true });
// --- new sewer hazards & critters ---
/** Rotten slab: shakes off when stood on, crumbles away, reforms after a few seconds. */
const CRUMBLE = (x, y, w = 90) => rect(x, y, w, 18, { type: 'crumble', oneWay: true, state: 'idle', active: true, timer: 0 });
/** Slime geyser vent: erupts on a cycle, punting (and hurting) anything in the column. */
const GEYSER = (x, phase = 0, topY = GROUND_Y) => rect(x - 14, topY - 200, 28, 200, { type: 'geyser', period: 3.2, phase, onTime: 1.15 });
/** Laser on a floor track: the beam sweeps back and forth while it cycles on/off. */
const SWEEPLASER = (x, amp, speed, phase = 0) => rect(x, 380, 10, GROUND_Y - 380, { type: 'laser', phase, period: 2.4, onTime: 1.1, moveX: { baseX: x, amp, speed } });
/** Leech: hangs in the dark, drops when you pass under, then slithers after you. */
const LEECH = (x, y = 420) => ({ type: 'leech', x, y, w: 24, h: 16 });
/** Brute roach: armored, two zaps to pop, charges when you get close. */
const BRUTE = (x, min, max, speed = 75) => ({ type: 'brute', x, y: GROUND_Y - 34, w: 52, h: 34, min, max, speed, hp: 2 });
/** Slug spitter: stationary gunk artillery lobbing arcs over gaps. */
const SLUG = (x) => ({ type: 'slug', x, y: GROUND_Y - 30, w: 44, h: 30, range: 640, fireCooldown: 2.4 });

/** Build a fresh level for the given stage (0..2). All state resets per call. */
export function buildLevel(stage = 0) {
  if (stage === 1) return stageTwo();
  if (stage === 2) return stageThree();
  return stageOne();
}

// ---------- STAGE 1: Sewer Route 7 (the original run home) ----------

function stageOne() {
  const solids = [
    G(0, 1000),
    G(1160, 940),
    G(2260, 240),
    PLAT(2560, 540), CRUMBLE(2760, 500, 100), PLAT(2960, 540),
    G(3100, 300),
    rect(3480, 550, 100, 18, { type: 'moving', oneWay: true, moveY: { baseY: 550, amp: 70, speed: 1.2 } }),
    rect(3700, 540, 100, 18, { type: 'moving', oneWay: true, moveX: { baseX: 3700, amp: 100, speed: 1.0 } }),
    G(3900, 1000),
    PLAT(5000, 560, 110), CRUMBLE(5200, 500, 110), PLAT(5400, 440, 110),
    G(5600, 400),
    G(6000, 400, 540),
    G(6400, 1000),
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
    { type: 'sweeper', x: 1500, y: GROUND_Y - 26, w: 36, h: 26, min: 1300, max: 1800, speed: 105 },
    LEECH(1450, 430),
    { type: 'drone', x: 2810, y: 396, w: 32, h: 24, minX: 2740, maxX: 2940, amp: 14, speed: 1.4 },
    { type: 'sweeper', x: 4100, y: GROUND_Y - 26, w: 36, h: 26, min: 3950, max: 4300, speed: 120 },
    LEECH(4250, 420),
    { type: 'drone', x: 5120, y: 424, w: 32, h: 24, minX: 5040, maxX: 5280, amp: 26, speed: 1.6 },
    { type: 'drone', x: 5450, y: 336, w: 32, h: 24, minX: 5350, maxX: 5580, amp: 16, speed: 1.2 },
    { type: 'sweeper', x: 6150, y: 540 - 26, w: 36, h: 26, min: 6050, max: 6350, speed: 110 },
  ];

  const embers = [
    [350, 560], [520, 540], [700, 560],
    [1930, 520], [1960, 495], [1990, 520],
    [2610, 495], [2810, 455], [3010, 495],
    [3530, 430], [3770, 470],
    [4225, 555], [4475, 555],
    [5055, 515], [5255, 455], [5455, 395],
    [5700, 555], [5850, 555], [6100, 475], [6250, 475], [6600, 555], [6800, 555],
  ].map(([x, y]) => ({ x, y, taken: false, golden: false }));
  embers.push({ x: 2860, y: 380, taken: false, golden: true });

  return {
    stage: 0,
    width: 7400,
    height: LEVEL_H,
    solids, hazards, enemies, embers,
    checkpoints: [
      { x: 3200, groundY: GROUND_Y, active: false },
      { x: 6500, groundY: GROUND_Y, active: false },
    ],
    signs: [
      { x: 250, y: 480, text: 'SEWER ROUTE 7 \u2192' },
      { x: 640, y: 505, text: 'SMOOTH RUNS ONLY' },
      { x: 4450, y: 470, text: 'LASER YARD - TIME IT' },
      { x: 6780, y: 500, text: 'SIGNAL STRONG HERE \u2192' },
    ],
    spawn: { x: 120, y: GROUND_Y - 60 },
    respawnPoint: { x: 120, y: GROUND_Y - 60 },
    beacon: { x: 7200, groundY: GROUND_Y },
    arch: { x: 7000, groundY: GROUND_Y, label: 'SIGNAL PLAZA' },
    goal: { x: 7100, y: 380, w: 280, h: 240 },
    boss: null, cage: null, bluntborg: null, girls: null,
  };
}

// ---------- STAGE 2: The Trail (slugs, a brute, leeches and geysers join in) ----------

function stageTwo() {
  const solids = [
    G(0, 900),
    G(1080, 700),
    PLAT(1850, 540), PLAT(2050, 500),
    G(2280, 600),
    rect(2950, 550, 100, 18, { type: 'moving', oneWay: true, moveY: { baseY: 550, amp: 70, speed: 1.2 } }),
    rect(3150, 540, 100, 18, { type: 'moving', oneWay: true, moveX: { baseX: 3150, amp: 90, speed: 1.0 } }),
    G(3300, 700),
    PLAT(4060, 540), CRUMBLE(4240, 500, 100),
    G(4300, 700),
    PLAT(5060, 540), PLAT(5240, 500),
    G(5400, 1600),
    G(6300, 400, 540),
  ];

  const hazards = [
    PLASMA(900, 180),
    PLASMA(1780, 500),
    PLASMA(2880, 420),
    PLASMA(4000, 300),
    PLASMA(5000, 400),
    SPIKES(5750, 100),
    LASER(4500, 0), LASER(4750, 1.0),
    SWEEPLASER(3650, 220, 0.9),
    GEYSER(5180, 0.4, 680),   // erupts up through the platform pit
    GEYSER(6050, 1.1),
  ];

  const enemies = [
    SPIKER(1200, 1100, 1650, 110),
    { type: 'sweeper', x: 2400, y: GROUND_Y - 26, w: 36, h: 26, min: 2300, max: 2750, speed: 110 },
    SLUG(2350),
    SENTRY(2600),
    HOPBOT(3500),
    { type: 'sweeper', x: 4400, y: GROUND_Y - 26, w: 36, h: 26, min: 4320, max: 4900, speed: 125 },
    BRUTE(4600, 4400, 4950),
    { type: 'drone', x: 4600, y: 430, w: 32, h: 24, minX: 4450, maxX: 4850, amp: 20, speed: 1.5 },
    LEECH(3600, 420),
    HOPBOT(5600),
    SPIKER(6000, 5900, 6300, 105),
    LEECH(5500, 430),
    { type: 'drone', x: 6100, y: 470, w: 32, h: 24, minX: 6000, maxX: 6350, amp: 24, speed: 1.3 },
    LEECH(6450, 410),
    SENTRY(6150),
  ];

  const embers = [
    [400, 560], [700, 540],
    [1300, 520], [1500, 520],
    [1900, 490], [2100, 450],
    [2400, 520], [2700, 520],
    [3000, 470], [3200, 450],
    [3500, 520], [3800, 520],
    [4100, 490], [4280, 450],
    [4550, 520], [4800, 520],
    [5100, 490], [5300, 450],
    [5600, 520], [5800, 500],
    [6000, 470], [6200, 470],
    [6500, 500], [6800, 500],
  ].map(([x, y]) => ({ x, y, taken: false, golden: false }));
  embers.push({ x: 4620, y: 460, taken: false, golden: true }); // between the lasers - risky

  return {
    stage: 1,
    width: 7000,
    height: LEVEL_H,
    solids, hazards, enemies, embers,
    checkpoints: [
      { x: 2600, groundY: GROUND_Y, active: false },
      { x: 5400, groundY: GROUND_Y, active: false },
    ],
    signs: [
      { x: 300, y: 480, text: 'STAGE 2 - BLUNTBORG TRAIL \u2192' },
      { x: 4600, y: 470, text: 'PIPE RAT NEST - KEEP MOVING' },
      { x: 6700, y: 480, text: 'SIGNAL STRONGER \u2192' },
    ],
    spawn: { x: 120, y: GROUND_Y - 60 },
    respawnPoint: { x: 120, y: GROUND_Y - 60 },
    beacon: { x: 6900, groundY: GROUND_Y },
    arch: null,
    goal: { x: 6800, y: 380, w: 280, h: 240 },
    boss: null, cage: null, bluntborg: null, girls: null,
  };
}

// ---------- STAGE 3: Overseer Prime territory + the boss arena ----------

function stageThree() {
  const solids = [
    G(0, 700),
    G(900, 600),
    PLAT(1560, 540), CRUMBLE(1760, 490, 100), PLAT(1940, 540),
    G(2000, 700),
    rect(2770, 550, 100, 18, { type: 'moving', oneWay: true, moveY: { baseY: 550, amp: 70, speed: 1.2 } }),
    rect(2960, 540, 100, 18, { type: 'moving', oneWay: true, moveX: { baseX: 2960, amp: 80, speed: 1.0 } }),
    G(3100, 600),
    CRUMBLE(3760, 540, 100), PLAT(3920, 510),
    G(4000, 1600),   // gauntlet tail + boss arena floor
  ];

  const hazards = [
    PLASMA(700, 200),
    PLASMA(1500, 500),
    PLASMA(2700, 400),
    PLASMA(3700, 300),
    SPIKES(2500, 90),
    LASER(2250, 0.4), LASER(3300, 0.8),
    SWEEPLASER(2350, 240, 0.8),
    SWEEPLASER(4300, 280, 0.7),
    GEYSER(1300, 0.6),
    GEYSER(3500, 0.9),
  ];

  const enemies = [
    SPIKER(1000, 920, 1400, 110),
    { type: 'drone', x: 1700, y: 420, w: 32, h: 24, minX: 1600, maxX: 1900, amp: 18, speed: 1.5 },
    HOPBOT(2200),
    SENTRY(2400),
    BRUTE(2550, 2100, 2650),
    { type: 'sweeper', x: 3200, y: GROUND_Y - 26, w: 36, h: 26, min: 3120, max: 3600, speed: 125 },
    SLUG(3200),
    SPIKER(3400, 3150, 3650, 100),
    HOPBOT(4200),
    SENTRY(4400),
    LEECH(4350, 420),
    { type: 'drone', x: 4300, y: 450, w: 32, h: 24, minX: 4150, maxX: 4550, amp: 22, speed: 1.4 },
    { type: 'boss', x: 4900, y: GROUND_Y - 170, w: 150, h: 170, min: 4650, max: 5450, hp: BOSS.hp },
  ];

  const embers = [
    [300, 560],
    [1000, 520], [1250, 500],
    [1600, 490], [1800, 440], [1980, 490],
    [2200, 520], [2350, 500], [2550, 500],
    [3200, 520], [3450, 500],
    [3800, 490], [3960, 460],
    [4200, 520], [4450, 500],
    [4700, 520],
  ].map(([x, y]) => ({ x, y, taken: false, golden: false }));
  embers.push({ x: 1760, y: 420, taken: false, golden: true });

  return {
    stage: 2,
    width: 5600,
    height: LEVEL_H,
    solids, hazards, enemies, embers,
    checkpoints: [
      { x: 2100, groundY: GROUND_Y, active: false },
      { x: 4100, groundY: GROUND_Y, active: false },
    ],
    signs: [
      { x: 250, y: 480, text: 'STAGE 3 - OVERSEER PRIME TERRITORY' },
      { x: 4150, y: 470, text: 'BOSS AHEAD - BLASTER READY' },
      { x: 5250, y: 460, text: 'BLUNTBORG TRAPPED IN THERE' },
    ],
    spawn: { x: 120, y: GROUND_Y - 60 },
    respawnPoint: { x: 120, y: GROUND_Y - 60 },
    beacon: null,
    arch: { x: 4650, groundY: GROUND_Y, label: 'OVERSEER ARENA' },
    goal: null,   // stage 3 ends when the boss dies
    boss: enemies.find((e) => e.type === 'boss'),
    cage: { x: 5458, groundY: GROUND_Y, open: false, openT: 0 },
    plazaTable: { x: 5380, y: GROUND_Y },
    bluntborg: { x: 5410, y: GROUND_Y - 12 - 76, w: 56, h: 76, facing: -1, dance: 0, wave: true },
    girls: [
      { xOffset: -170, accent: 'ember' },
      { xOffset: -230, accent: 'mint' },
      { xOffset: -290, accent: 'neonRedBright' },
    ],
  };
}

/** Oscillate moving platforms, run crumbling-slab timers and sweep laser tracks. */
export function updateDynamicSolids(level, t, dt = 0, player = null) {
  for (const s of level.solids) {
    if (s.type === 'moving') {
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
    } else if (s.type === 'crumble' && dt > 0) {
      if (s.state === 'idle') {
        // triggered by standing on it
        if (player && player.onGround && player.groundSolid === s) {
          s.state = 'shaking';
          s.timer = 0.6;
        }
      } else if (s.state === 'shaking') {
        s.timer -= dt;
        if (s.timer <= 0) {
          s.state = 'gone';
          s.active = false;
          s.timer = 3; // reforms after three seconds
        }
      } else if (s.state === 'gone') {
        s.timer -= dt;
        if (s.timer <= 0) {
          // never reform inside the player - wait a beat instead
          if (player && overlap(player, s)) s.timer = 0.2;
          else { s.state = 'idle'; s.active = true; }
        }
      }
    }
  }
  // sweeping lasers slide along their floor tracks
  for (const hz of level.hazards) {
    if (hz.moveX) hz.x = hz.moveX.baseX + Math.sin(t * hz.moveX.speed) * hz.moveX.amp;
  }
}

/** Current on/off state of a laser hazard. */
export function isLaserOn(hz, t) {
  return ((t + (hz.phase || 0)) % hz.period) < hz.onTime;
}
