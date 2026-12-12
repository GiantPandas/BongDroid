// Logic smoke tests (no browser needed): level sanity, physics, leaderboard
// sanitization, laser timing. Run: npm test

import { buildLevel, isLaserOn, updateMovingSolids, LEVEL_W, LEVEL_H, GROUND_Y } from '../js/level.js';
import { moveAndCollide, overlap, rect } from '../js/physics.js';
import { sanitizeName } from '../js/leaderboard.js';
import { SCORE, GAME } from '../js/config.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL  ${name}\n      ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

console.log('level:');

test('level has expected dimensions', () => {
  const level = buildLevel();
  assert(level.width === LEVEL_W, `width ${level.width}`);
  assert(level.height === LEVEL_H, `height ${level.height}`);
});

test('spawn stands on the ground', () => {
  const level = buildLevel();
  assert(level.spawn.y + 60 === GROUND_Y, `spawn bottom ${level.spawn.y + 60}`);
});

test('all embers are above the ground line (never buried)', () => {
  const level = buildLevel();
  for (const em of level.embers) {
    assert(em.y < GROUND_Y, `ember at y=${em.y}`);
    assert(em.x > 0 && em.x < level.width, `ember x=${em.x}`);
  }
});

test('exactly one golden roach is hidden', () => {
  const level = buildLevel();
  const goldens = level.embers.filter((e) => e.golden);
  assert(goldens.length === 1, `found ${goldens.length}`);
});

test('checkpoints sit on solid ground', () => {
  const level = buildLevel();
  for (const cp of level.checkpoints) {
    const probe = rect(cp.x - 5, cp.groundY + 2, 10, 10);
    const onGround = level.solids.some((s) => overlap(probe, s));
    assert(onGround, `checkpoint at ${cp.x} has no ground under it`);
  }
});

test('enemies patrol within level bounds', () => {
  const level = buildLevel();
  for (const e of level.enemies) {
    const min = e.min ?? e.minX;
    const max = e.max ?? e.maxX;
    assert(min >= 0 && max <= level.width, `enemy bounds ${min}..${max}`);
  }
});

test('moving solids oscillate and report deltas', () => {
  const level = buildLevel();
  const movers = level.solids.filter((s) => s.type === 'moving');
  assert(movers.length === 2, `expected 2 movers, got ${movers.length}`);
  const before = movers.map((m) => ({ x: m.x, y: m.y }));
  updateMovingSolids(level, 0.5);
  updateMovingSolids(level, 1.3);
  movers.forEach((m, i) => {
    const moved = m.x !== before[i].x || m.y !== before[i].y;
    assert(moved, `mover ${i} did not move`);
    assert(Number.isFinite(m.dx) && Number.isFinite(m.dy), `mover ${i} delta not finite`);
  });
});

test('laser timing cycles on/off', () => {
  const hz = { phase: 0, period: 2.4, onTime: 1.1 };
  assert(isLaserOn(hz, 0.2) === true, 'should be on at t=0.2');
  assert(isLaserOn(hz, 1.5) === false, 'should be off at t=1.5');
  assert(isLaserOn(hz, 2.6) === true, 'should be on again at t=2.6');
});

console.log('physics:');

// NOTE: the game applies gravity every frame before collision, which keeps
// resting bodies penetrating their support by a hair so onGround stays true.
// The tests below simulate that the same way.

test('body falls and lands on a solid', () => {
  const solid = rect(0, 100, 200, 20);
  const body = { x: 50, y: 0, w: 20, h: 20, vx: 0, vy: 0, onGround: false, groundSolid: null };
  for (let i = 0; i < 240; i++) {
    body.vy += 2300 / 60;
    moveAndCollide(body, 1 / 60, [solid]);
  }
  assert(body.onGround, 'not on ground');
  assert(body.y === solid.y - body.h, `resting y ${body.y}`);
});

test('one-way platform is passable from below', () => {
  const plat = rect(0, 100, 200, 18, { oneWay: true });
  const body = { x: 50, y: 130, w: 20, h: 20, vx: 0, vy: -600, onGround: false, groundSolid: null };
  // jump straight up through the platform
  for (let i = 0; i < 12; i++) {
    body.vy += 2300 / 60;
    moveAndCollide(body, 1 / 60, [plat]);
  }
  assert(body.y + body.h <= plat.y + 1, 'should have passed through upward');
  // now fall back onto it
  body.vy = 200;
  let landed = false;
  for (let i = 0; i < 120 && !landed; i++) {
    body.vy += 2300 / 60;
    moveAndCollide(body, 1 / 60, [plat]);
    if (body.onGround) landed = true;
  }
  assert(landed, 'should land on the platform coming down');
  assert(body.y === plat.y - body.h, `resting y ${body.y}`);
});

test('solid wall blocks horizontally', () => {
  const wall = rect(100, 0, 20, 200);
  const body = { x: 80, y: 50, w: 20, h: 20, vx: 500, vy: 0, onGround: false, groundSolid: null };
  // game-speed steps (~8 px), not one giant 50 px leap
  for (let i = 0; i < 30; i++) moveAndCollide(body, 1 / 60, [wall]);
  assert(body.x + body.w <= 100.001, `x ${body.x}`);
});

console.log('leaderboard:');

test('sanitizeName strips bad characters and caps length', () => {
  const r = sanitizeName('  Neo<></script> ');
  assert(!/[<>/\\]/.test(r), `dangerous chars kept: "${r}"`);
  assert(r.startsWith('Neo'), `got "${r}"`);
  assert(sanitizeName('a'.repeat(40)).length === 16, 'length cap');
  assert(sanitizeName('') === 'ANON', 'empty -> ANON');
  assert(sanitizeName("O'Brien-99.x") === "O'Brien-99.x", 'allowed chars kept');
});

console.log('config:');

test('score constants are sane', () => {
  assert(SCORE.ember > 0 && SCORE.stomp > SCORE.ember, 'stomp should beat ember');
  assert(SCORE.goldenRoach === 420, 'golden roach');
  assert(GAME.lives === 3, 'lives');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
