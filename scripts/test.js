// Logic smoke tests (no browser needed): level sanity for all three stages,
// physics, leaderboard sanitization, laser timing, music files. Run: npm test

import { buildLevel, isLaserOn, updateDynamicSolids, LEVEL_H, GROUND_Y } from '../js/level.js';
import { moveAndCollide, overlap, rect } from '../js/physics.js';
import { sanitizeName } from '../js/leaderboard.js';
import { SCORE, GAME, MUSIC } from '../js/config.js';
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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

console.log('levels:');

test('all three stages build with sane dimensions', () => {
  for (let s = 0; s < 3; s++) {
    const level = buildLevel(s);
    assert(level.height === LEVEL_H, `stage ${s} height ${level.height}`);
    assert(level.width > 4000, `stage ${s} width ${level.width}`);
    assert(level.stage === s, `stage ${s} tagged ${level.stage}`);
    assert(level.spawn.y + 60 === GROUND_Y, `stage ${s} spawn not on ground`);
  }
});

test('every stage: embers are above the ground line (never buried)', () => {
  for (let s = 0; s < 3; s++) {
    const level = buildLevel(s);
    for (const em of level.embers) {
      assert(em.y < GROUND_Y, `stage ${s} ember at y=${em.y}`);
      assert(em.x > 0 && em.x < level.width, `stage ${s} ember x=${em.x}`);
    }
  }
});

test('every stage: exactly one golden roach is hidden', () => {
  for (let s = 0; s < 3; s++) {
    const level = buildLevel(s);
    const goldens = level.embers.filter((e) => e.golden);
    assert(goldens.length === 1, `stage ${s} found ${goldens.length}`);
  }
});

test('every stage: checkpoints sit on solid ground', () => {
  for (let s = 0; s < 3; s++) {
    const level = buildLevel(s);
    assert(level.checkpoints.length >= 1, `stage ${s} has no checkpoints`);
    for (const cp of level.checkpoints) {
      const probe = rect(cp.x - 5, cp.groundY + 2, 10, 10);
      const onGround = level.solids.some((sol) => overlap(probe, sol));
      assert(onGround, `stage ${s} checkpoint at ${cp.x} has no ground under it`);
    }
  }
});

test('every stage: enemies stay within level bounds', () => {
  for (let s = 0; s < 3; s++) {
    const level = buildLevel(s);
    for (const e of level.enemies) {
      assert(e.x >= 0 && e.x <= level.width, `stage ${s} enemy spawns at x=${e.x}`);
      const min = e.min ?? e.minX;
      const max = e.max ?? e.maxX;
      if (min === undefined && max === undefined) continue; // hopbots/sentries don't patrol
      assert(min >= 0 && max <= level.width, `stage ${s} enemy bounds ${min}..${max}`);
    }
  }
});

test('stages 1-2 end at a signal goal, stage 3 ends with the boss', () => {
  assert(buildLevel(0).goal !== null, 'stage 1 needs a goal');
  assert(buildLevel(1).goal !== null, 'stage 2 needs a goal');
  const last = buildLevel(2);
  assert(last.goal === null, 'stage 3 must not have a goal');
  assert(last.boss && last.boss.type === 'boss', 'stage 3 needs the boss');
  assert(last.cage && last.bluntborg && last.plazaTable, 'stage 3 needs cage/bluntborg/table');
  assert(last.girls.length === 3, 'stage 3 needs the chili-dog crew');
});

test('stage 1 has exactly two moving platforms', () => {
  const level = buildLevel(0);
  const movers = level.solids.filter((s) => s.type === 'moving');
  assert(movers.length === 2, `expected 2 movers, got ${movers.length}`);
  const before = movers.map((m) => ({ x: m.x, y: m.y }));
  updateDynamicSolids(level, 0.5);
  updateDynamicSolids(level, 1.3);
  movers.forEach((m, i) => {
    const moved = m.x !== before[i].x || m.y !== before[i].y;
    assert(moved, `mover ${i} did not move`);
    assert(Number.isFinite(m.dx) && Number.isFinite(m.dy), `mover ${i} delta not finite`);
  });
});

test('crumbling slab triggers underfoot, crumbles and reforms', () => {
  const slab = rect(0, 100, 100, 18, { type: 'crumble', oneWay: true, state: 'idle', active: true, timer: 0 });
  const level = { solids: [slab], hazards: [] };
  const rider = { x: 40, y: 82, w: 20, h: 18, onGround: true, groundSolid: slab };
  // standing on it for 0.6s of steps -> shaking, then gone
  for (let i = 0; i < 10; i++) updateDynamicSolids(level, 0, 1 / 60, rider);
  assert(slab.state === 'shaking', `expected shaking, got ${slab.state}`);
  for (let i = 0; i < 40; i++) updateDynamicSolids(level, 0, 1 / 60, null);
  assert(slab.state === 'gone' && slab.active === false, 'slab did not crumble');
  // it reforms after ~3s once the rider is elsewhere
  rider.groundSolid = null;
  for (let i = 0; i < 200; i++) updateDynamicSolids(level, 0, 1 / 60, rider);
  assert(slab.state === 'idle' && slab.active === true, 'slab did not reform');
});

test('sweeping laser slides along its track', () => {
  const hz = rect(500, 380, 10, 240, { type: 'laser', phase: 0, period: 2.4, onTime: 1.1, moveX: { baseX: 500, amp: 120, speed: 1 } });
  const level = { solids: [], hazards: [hz] };
  updateDynamicSolids(level, 0);
  const x0 = hz.x;
  updateDynamicSolids(level, Math.PI / 2); // sin peaks -> far edge of the track
  assert(Math.abs(hz.x - (500 + 120)) < 0.001, `sweeper at ${hz.x}`);
  updateDynamicSolids(level, 0);
  assert(Math.abs(hz.x - x0) < 0.001, 'sweeper did not return to base');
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

console.log('music:');

test('every background music track file exists', () => {
  assert(MUSIC.tracks.length >= 1, 'no tracks configured');
  for (const t of [...MUSIC.tracks, ...(MUSIC.fallbackTracks || [])]) {
    const full = path.join(ROOT, t);
    const st = statSync(full); // throws if missing
    assert(st.size > 10_000, `${t} looks too small (${st.size} bytes)`);
  }
});

console.log('config:');

test('score constants are sane', () => {
  assert(SCORE.ember > 0 && SCORE.stomp > SCORE.ember, 'stomp should beat ember');
  assert(SCORE.goldenRoach === 420, 'golden roach');
  assert(SCORE.zap > 0 && SCORE.boss > SCORE.zap, 'boss should beat zap');
  assert(GAME.lives === 3, 'lives');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
