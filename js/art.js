// Procedural art: every visual in the game is drawn with canvas vectors.
// Theme: a stinking sewer - grimy stone, moss, slime and rust under sickly
// green light. Neon red survives only as the danger/UI accent (lasers, boss
// core, checkpoints) so hazards stay readable against the green gloom.

import { PALETTE as P, VIEW } from './config.js';

// ---------- helpers ----------

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
}

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- sewer palette ----------

const SEWER = {
  deep: '#060805',
  gloomMid: '#0d130b',
  gloomLow: '#141c0e',
  wallTop: '#2c3327',
  wallBot: '#1b211a',
  stoneTop: '#3d4437',
  stoneBot: '#262c22',
  seam: 'rgba(8,10,6,0.5)',
  moss: '#5d7a3c',
  slime: '#8fc94e',
  slimeBright: '#c2f276',
  rust: '#7a5228',
  rustMid: '#96682f',
  rustBright: '#c48a3c',
  ironDark: '#23281f',
  water: '#22301c',
  fur: '#6a5a44',
  furDark: '#4a3e2e',
  furLight: '#8a7a5e',
};

// ---------- background (pre-rendered parallax tiles) ----------

const TILE_W = 1600;

function makeTile(draw) {
  const c = document.createElement('canvas');
  c.width = TILE_W;
  c.height = VIEW.height;
  draw(c.getContext('2d'));
  return c;
}

function buildFarTile() {
  return makeTile((ctx) => {
    const rnd = mulberry32(1337);
    // deep tunnel gloom (sickly green-black)
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, SEWER.deep);
    sky.addColorStop(0.65, SEWER.gloomMid);
    sky.addColorStop(1, SEWER.gloomLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, TILE_W, VIEW.height);
    // receding tunnel arches: a colonnade of stone ribs repeating down the drain
    for (let i = 0; i < 4; i++) {
      const ax = i * (TILE_W / 4) + 200;
      const aw = 300, ah = VIEW.height * 0.62;
      ctx.strokeStyle = 'rgba(70,84,58,0.5)';
      ctx.lineWidth = 14 - i;
      ctx.beginPath();
      ctx.moveTo(ax - aw / 2, VIEW.height);
      ctx.lineTo(ax - aw / 2, VIEW.height - ah + aw / 2);
      ctx.arc(ax, VIEW.height - ah + aw / 2, aw / 2, Math.PI, 0);
      ctx.lineTo(ax + aw / 2, VIEW.height);
      ctx.stroke();
      // dark mouth inside the arch
      ctx.fillStyle = 'rgba(4,6,3,0.75)';
      ctx.beginPath();
      ctx.moveTo(ax - aw / 2 + 10, VIEW.height);
      ctx.lineTo(ax - aw / 2 + 10, VIEW.height - ah + aw / 2);
      ctx.arc(ax, VIEW.height - ah + aw / 2, aw / 2 - 10, Math.PI, 0);
      ctx.lineTo(ax + aw / 2 - 10, VIEW.height);
      ctx.closePath();
      ctx.fill();
      // sickly glow pooling at the arch base
      const pg = ctx.createRadialGradient(ax, VIEW.height - 20, 4, ax, VIEW.height - 20, 160);
      pg.addColorStop(0, 'rgba(143,201,78,0.10)');
      pg.addColorStop(1, 'rgba(143,201,78,0)');
      ctx.fillStyle = pg;
      ctx.fillRect(ax - 160, VIEW.height - 180, 320, 180);
    }
    // ceiling pipe run with flanges and drips
    ctx.fillStyle = '#1c2318';
    ctx.fillRect(0, 54, TILE_W, 16);
    ctx.fillStyle = 'rgba(90,110,70,0.18)';
    ctx.fillRect(0, 54, TILE_W, 3);
    for (let fx = 60; fx < TILE_W; fx += 220) {
      ctx.fillStyle = '#242c1e';
      ctx.fillRect(fx, 50, 12, 24);
      // drip streak under the flange
      ctx.strokeStyle = 'rgba(30,44,20,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx + 6, 76);
      ctx.lineTo(fx + 6, 76 + 40 + rnd() * 90);
      ctx.stroke();
    }
    // watching eyes: pairs of tiny red glints in the dark arch mouths
    for (let i = 0; i < 7; i++) {
      const ex = rnd() * TILE_W;
      const ey = VIEW.height * 0.6 + rnd() * VIEW.height * 0.3;
      const a = 0.25 + rnd() * 0.4;
      ctx.fillStyle = `rgba(255,34,68,${a})`;
      ctx.fillRect(ex, ey, 2, 2);
      ctx.fillRect(ex + 6, ey, 2, 2);
    }
    // drifting dust motes (instead of stars)
    for (let i = 0; i < 90; i++) {
      const x = rnd() * TILE_W, y = rnd() * VIEW.height * 0.7;
      ctx.fillStyle = `rgba(160,180,130,${0.04 + rnd() * 0.10})`;
      ctx.fillRect(x, y, rnd() < 0.2 ? 2 : 1, 1);
    }
  });
}

function buildMidTile() {
  return makeTile((ctx) => {
    const rnd = mulberry32(4242);
    // masonry wall base
    const wall = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    wall.addColorStop(0, SEWER.wallTop);
    wall.addColorStop(1, SEWER.wallBot);
    ctx.fillStyle = wall;
    ctx.fillRect(-60, 0, TILE_W + 120, VIEW.height);
    // brick courses with per-brick shading variance
    const BH = 26, BW = 54;
    for (let row = 0; row * BH < VIEW.height; row++) {
      const y = row * BH;
      const off = (row % 2) * (BW / 2);
      for (let bx = -60 - off; bx < TILE_W + 60; bx += BW) {
        const r = rnd();
        if (r < 0.10) ctx.fillStyle = 'rgba(8,10,6,0.35)';          // missing/dark brick
        else if (r < 0.22) ctx.fillStyle = 'rgba(93,122,60,0.10)';  // mossy brick
        else if (r < 0.34) ctx.fillStyle = 'rgba(10,12,8,0.18)';    // soot
        else continue;
        ctx.fillRect(bx + 1, y + 1, BW - 2, BH - 2);
      }
      ctx.strokeStyle = 'rgba(8,10,6,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-60, y);
      ctx.lineTo(TILE_W + 60, y);
      ctx.stroke();
    }
    // horizontal pipes with joints, valves and drips
    for (const py of [86, VIEW.height * 0.46]) {
      ctx.fillStyle = '#2a3222';
      ctx.fillRect(-60, py, TILE_W + 120, 18);
      ctx.fillStyle = 'rgba(150,104,47,0.25)'; // rust bloom on the pipe
      for (let rx = rnd() * 90; rx < TILE_W; rx += 160 + rnd() * 120) {
        ctx.fillRect(rx, py, 30 + rnd() * 40, 18);
      }
      ctx.fillStyle = 'rgba(190,210,160,0.10)'; // top highlight
      ctx.fillRect(-60, py, TILE_W + 120, 3);
      for (let jx = 40; jx < TILE_W; jx += 260 + rnd() * 140) {
        // joint flange
        ctx.fillStyle = '#39432e';
        ctx.fillRect(jx - 5, py - 4, 26, 26);
        // valve wheel on some joints
        if (rnd() < 0.5) {
          ctx.strokeStyle = SEWER.rustMid;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(jx + 8, py - 14, 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(jx + 8, py - 14);
          ctx.lineTo(jx + 8, py - 2);
          ctx.stroke();
        }
        // drip streak below the joint
        ctx.strokeStyle = 'rgba(60,90,35,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(jx + 8, py + 22);
        ctx.lineTo(jx + 8, py + 22 + 50 + rnd() * 120);
        ctx.stroke();
      }
    }
    // caged wall lamps every so often: dim amber-green pools of light
    for (let lx = 130; lx < TILE_W; lx += 420 + rnd() * 160) {
      const ly = 150 + rnd() * 120;
      const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 130);
      lg.addColorStop(0, 'rgba(196,220,110,0.16)');
      lg.addColorStop(0.5, 'rgba(143,201,78,0.06)');
      lg.addColorStop(1, 'rgba(143,201,78,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(lx - 130, ly - 130, 260, 260);
      // cage
      ctx.fillStyle = '#1a1f14';
      ctx.fillRect(lx - 9, ly - 9, 18, 18);
      ctx.fillStyle = 'rgba(220,240,150,0.7)';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#39432e';
      ctx.lineWidth = 1.5;
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(lx + b * 5, ly - 9);
        ctx.lineTo(lx + b * 5, ly + 9);
        ctx.stroke();
      }
    }
    // wall grates with slime-green light seeping through
    for (let i = 0; i < 3; i++) {
      const gx = rnd() * TILE_W, gy = VIEW.height * 0.55 + rnd() * VIEW.height * 0.3;
      ctx.fillStyle = '#10140c';
      ctx.fillRect(gx, gy, 46, 34);
      ctx.fillStyle = 'rgba(143,201,78,0.22)';
      for (let sy = gy + 4; sy < gy + 30; sy += 7) {
        ctx.fillRect(gx + 3, sy, 40, 3);
      }
      ctx.strokeStyle = '#39432e';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx, gy, 46, 34);
    }
    // slime streaks weeping down from the ceiling
    for (let i = 0; i < 12; i++) {
      const sx = rnd() * TILE_W;
      const sl = 60 + rnd() * 180;
      const sg = ctx.createLinearGradient(0, 0, 0, sl);
      sg.addColorStop(0, 'rgba(93,122,60,0.20)');
      sg.addColorStop(1, 'rgba(93,122,60,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, 0, 3 + rnd() * 3, sl);
    }
  });
}

let _tiles = null;
export function getTiles() {
  if (!_tiles) _tiles = { far: buildFarTile(), mid: buildMidTile() };
  return _tiles;
}

/** Screen-space parallax background. */
export function drawBackground(ctx, camX, t) {
  const { far, mid } = getTiles();
  // far layer
  let off = (-camX * 0.12) % TILE_W;
  if (off > 0) off -= TILE_W;
  ctx.drawImage(far, off, 0);
  ctx.drawImage(far, off + TILE_W, 0);
  // mid layer
  off = (-camX * 0.30) % TILE_W;
  if (off > 0) off -= TILE_W;
  ctx.drawImage(mid, off, 0);
  ctx.drawImage(mid, off + TILE_W, 0);
  // slow pulsing miasma rising off the sludge
  const pulse = 0.05 + 0.03 * Math.sin(t * 0.7);
  const hg = ctx.createLinearGradient(0, VIEW.height * 0.6, 0, VIEW.height);
  hg.addColorStop(0, 'rgba(143,201,78,0)');
  hg.addColorStop(1, `rgba(143,201,78,${pulse})`);
  ctx.fillStyle = hg;
  ctx.fillRect(0, VIEW.height * 0.6, VIEW.width, VIEW.height * 0.4);
}

/** Faint vertical seep streaks in world space (drawn inside the camera transform). */
export function drawWorldGrid(ctx, camX, levelW) {
  const spacing = 160;
  const startX = Math.floor(camX / spacing) * spacing;
  ctx.strokeStyle = 'rgba(143,201,78,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x < camX + VIEW.width + spacing; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW.height);
  }
  ctx.stroke();
}

// ---------- level pieces ----------

/** Rotten crumble slab: mossy concrete with exposed rebar that shakes apart underfoot. */
function drawCrumbleSlab(ctx, s, t) {
  const { x, y, w, h } = s;
  if (s.state === 'gone') {
    // ghost outline while it reforms (shimmers back in the last half second)
    const back = Math.max(0, 1 - s.timer / 0.6);
    if (back <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.12 + 0.2 * back;
    ctx.strokeStyle = SEWER.slime;
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }
  const shaking = s.state === 'shaking';
  const jx = shaking ? Math.sin(t * 46) * 2 : 0;
  const breakK = shaking ? 1 - Math.max(0, s.timer) / 0.6 : 0; // cracks spread as it fails
  ctx.save();
  ctx.translate(jx, 0);
  // rotten slab body
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#4a4636');
  grad.addColorStop(1, '#2c2a20');
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  // mossy top + slime sheen (the landing cue)
  glow(ctx, SEWER.slime, 8);
  ctx.fillStyle = rgba(SEWER.moss, 0.9);
  ctx.fillRect(x + 2, y, w - 4, 2.5);
  noGlow(ctx);
  // exposed rebar stubs at the ends
  ctx.strokeStyle = SEWER.rust;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 5, y + h / 2); ctx.lineTo(x + 6, y + h / 2);
  ctx.moveTo(x + w - 6, y + h / 2); ctx.lineTo(x + w + 5, y + h / 2);
  ctx.stroke();
  // cracks: a few fixed ones that widen as it breaks
  ctx.strokeStyle = `rgba(10,10,6,${0.5 + breakK * 0.4})`;
  ctx.lineWidth = 1 + breakK;
  const cracks = [0.25, 0.5, 0.72];
  for (const ck of cracks) {
    const cx0 = x + w * ck;
    ctx.beginPath();
    ctx.moveTo(cx0, y + 1);
    ctx.lineTo(cx0 - 3 - breakK * 4, y + h * 0.5);
    ctx.lineTo(cx0 + 2 - breakK * 6, y + h - 1);
    ctx.stroke();
  }
  // crumbs shedding while it shakes
  if (shaking) {
    ctx.fillStyle = '#3a3628';
    for (let i = 0; i < 4; i++) {
      const ph = (t * 3 + i * 0.37) % 1;
      const px = x + w * (0.2 + i * 0.2);
      ctx.globalAlpha = 1 - ph;
      ctx.fillRect(px, y + h + ph * 14, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** Slime geyser vent: warns with bubbling, then erupts a punishing (but launchable) column. */
export function drawGeyser(ctx, hz, t) {
  const { x, y, w, h, period, phase = 0, onTime } = hz;
  const cycle = (t + phase) % period;
  const erupting = cycle < onTime;
  const warn = !erupting && cycle > period - 0.6;
  const ventY = y + h;          // ground line the vent sits in
  const cx = x + w / 2;
  // vent grate + slime puddle
  ctx.fillStyle = SEWER.ironDark;
  rr(ctx, cx - 18, ventY - 6, 36, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#0c0f08';
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(cx + i * 10 - 2.5, ventY - 4, 5, 4);
  }
  ctx.fillStyle = rgba(SEWER.slime, warn || erupting ? 0.6 : 0.3);
  ctx.beginPath();
  ctx.ellipse(cx, ventY - 1, 22 + (warn ? Math.sin(t * 14) * 3 : 0), 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (warn) {
    // agitated bubbles before the eruption - the fairness tell
    for (let i = 0; i < 5; i++) {
      const ph = (t * 1.8 + i * 0.23) % 1;
      ctx.fillStyle = `rgba(194,242,118,${0.6 * (1 - ph)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(i * 2.4 + t * 3) * 10, ventY - 6 - ph * 26, 2 + ph * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (!erupting) return;
  // the column: k = 0..1 through the eruption window (fast rise, slow fall-off)
  const k = cycle / onTime;
  const reach = Math.sin(Math.min(1, k * 1.25) * Math.PI) ** 0.4;
  const topY = ventY - h * reach;
  glow(ctx, SEWER.slime, 18);
  const cg = ctx.createLinearGradient(0, ventY, 0, topY);
  cg.addColorStop(0, 'rgba(178,232,96,0.85)');
  cg.addColorStop(0.6, 'rgba(143,201,78,0.7)');
  cg.addColorStop(1, 'rgba(143,201,78,0.15)');
  ctx.fillStyle = cg;
  // wavering edges
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, ventY);
  for (let py = ventY; py >= topY; py -= 10) {
    const sway = Math.sin(py * 0.08 + t * 16) * 4 * ((ventY - py) / h);
    ctx.lineTo(cx - w / 2 - 3 + sway, py);
  }
  ctx.lineTo(cx + w / 2 + 3, topY);
  for (let py = topY; py <= ventY; py += 10) {
    const sway = Math.sin(py * 0.08 + t * 16 + 2) * 4 * ((ventY - py) / h);
    ctx.lineTo(cx + w / 2 + 3 + sway, py);
  }
  ctx.closePath();
  ctx.fill();
  noGlow(ctx);
  // bright core + spray at the top
  ctx.fillStyle = 'rgba(230,255,190,0.8)';
  ctx.fillRect(cx - 3, topY, 6, ventY - topY);
  for (let i = 0; i < 6; i++) {
    const a = t * 9 + i * 1.05;
    const sx = cx + Math.cos(a) * (8 + i * 3);
    const sy = topY + Math.sin(a * 1.3) * 6 - 4;
    ctx.fillStyle = `rgba(194,242,118,${0.5 + 0.3 * Math.sin(t * 12 + i)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSolid(ctx, s, t) {
  const { x, y, w, h } = s;
  if (s.type === 'crumble') return drawCrumbleSlab(ctx, s, t);
  // grimy concrete block, damp at the bottom
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, SEWER.stoneTop);
  grad.addColorStop(0.12, '#343b2e');
  grad.addColorStop(1, SEWER.stoneBot);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // slime-coated top edge (the landing cue - bright against the dark stone)
  glow(ctx, SEWER.slime, 10);
  ctx.fillStyle = SEWER.slime;
  ctx.fillRect(x, y, w, 3);
  noGlow(ctx);
  ctx.fillStyle = 'rgba(230,255,200,0.5)';
  ctx.fillRect(x, y, w, 1);
  // slime droplets hanging off the edge
  ctx.fillStyle = rgba(SEWER.slime, 0.8);
  for (let dx = x + 24; dx < x + w - 12; dx += 48) {
    const dl = 3 + ((dx * 7919) % 5); // deterministic per position
    rr(ctx, dx, y + 2, 3, dl, 1.5);
    ctx.fill();
  }
  // masonry seams + embedded rubble
  ctx.strokeStyle = SEWER.seam;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let sx = x + 96; sx < x + w; sx += 96) {
    ctx.moveTo(sx, y + 4);
    ctx.lineTo(sx, y + h);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(8,10,6,0.35)';
  for (let rx = x + 24; rx < x + w - 12; rx += 48) {
    ctx.beginPath();
    ctx.arc(rx, y + 12, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // moss patches on the face (deterministic)
  const rnd = mulberry32(Math.floor(x * 31 + y));
  ctx.fillStyle = rgba(SEWER.moss, 0.25);
  for (let i = 0; i < Math.max(1, Math.floor(w / 90)); i++) {
    const mx = x + rnd() * w, my = y + 8 + rnd() * Math.max(4, h - 14);
    ctx.beginPath();
    ctx.ellipse(mx, my, 6 + rnd() * 10, 3 + rnd() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // slime dripping off floating platforms (no thrusters down here)
  if (s.type === 'platform' || s.type === 'moving') {
    const flick = 0.6 + 0.4 * Math.sin(t * 9 + x);
    for (let tx = x + 10; tx < x + w - 8; tx += Math.max(24, w / 3)) {
      const tw = Math.min(14, x + w - 4 - tx);
      if (tw <= 0) continue;
      const tg = ctx.createLinearGradient(0, y + h, 0, y + h + 10);
      tg.addColorStop(0, `rgba(143,201,78,${0.45 * flick})`);
      tg.addColorStop(1, 'rgba(143,201,78,0)');
      ctx.fillStyle = tg;
      ctx.fillRect(tx, y + h, tw, 10);
    }
    if (s.type === 'moving') {
      glow(ctx, SEWER.slimeBright, 8);
      ctx.strokeStyle = `rgba(194,242,118,${0.5 + 0.3 * Math.sin(t * 4)})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      noGlow(ctx);
    }
  }
}

export function drawSpike(ctx, hz) {
  const { x, y, w, h } = hz;
  // rusted anchor plate
  ctx.fillStyle = SEWER.ironDark;
  ctx.fillRect(x, y + h - 5, w, 5);
  ctx.fillStyle = rgba(SEWER.rust, 0.5);
  for (let rx = x + 8; rx < x + w - 4; rx += 26) {
    ctx.fillRect(rx, y + h - 4, 5, 3);
  }
  // jagged broken rebar shards, danger-red hot tips
  const n = Math.max(1, Math.round(w / 18));
  const sw = w / n;
  const sg = ctx.createLinearGradient(0, y, 0, y + h);
  sg.addColorStop(0, '#6e6a5c');
  sg.addColorStop(1, SEWER.rust);
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = sg;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const sx = x + i * sw;
    ctx.moveTo(sx + 1, y + h);
    ctx.lineTo(sx + sw / 2, y);
    ctx.lineTo(sx + sw - 1, y + h);
  }
  ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = 'rgba(255,34,68,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawPlasma(ctx, hz, t) {
  const { x, y, w, h } = hz;
  // toxic sludge pool (the 'plasma' hazard, now organic)
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(178,232,96,0.9)');
  grad.addColorStop(0.35, 'rgba(110,160,50,0.8)');
  grad.addColorStop(1, 'rgba(44,68,22,0.6)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // wavy surface scum
  glow(ctx, SEWER.slimeBright, 14);
  ctx.strokeStyle = 'rgba(220,255,160,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let px = 0; px <= w; px += 6) {
    const py = y + 3 + Math.sin(px * 0.06 + t * 3.2) * 3 + Math.sin(px * 0.11 - t * 2.1) * 2;
    if (px === 0) ctx.moveTo(x + px, py);
    else ctx.lineTo(x + px, py);
  }
  ctx.stroke();
  noGlow(ctx);
  // rising gas bubbles (deterministic)
  const rnd = mulberry32(Math.floor(x));
  for (let i = 0; i < 7; i++) {
    const bx = x + rnd() * w;
    const speed = 26 + rnd() * 30;
    const phase = (t * speed + rnd() * 200) % (h + 40);
    const by = y + h - phase;
    if (by < y) continue;
    const a = Math.max(0, 0.5 - phase / (h + 40));
    ctx.fillStyle = `rgba(210,245,150,${a})`;
    ctx.beginPath();
    ctx.arc(bx, by, 2 + rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLaser(ctx, hz, t) {
  const { x, y, h, phase = 0, period = 2.4, onTime = 1.1 } = hz;
  // rusted floor track for sweeping lasers
  if (hz.moveX) {
    const a = hz.moveX.baseX - hz.moveX.amp - 6;
    const b = hz.moveX.baseX + hz.moveX.amp + 14;
    ctx.strokeStyle = 'rgba(150,104,47,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a, y + h + 3);
    ctx.lineTo(b, y + h + 3);
    ctx.stroke();
    ctx.fillStyle = SEWER.rust;
    ctx.fillRect(a - 3, y + h - 3, 6, 9);
    ctx.fillRect(b - 3, y + h - 3, 6, 9);
  }
  const cycle = (t + phase) % period;
  const on = cycle < onTime;
  const warming = !on && cycle > period - 0.5;
  // emitters
  ctx.fillStyle = P.silverDark;
  rr(ctx, x - 8, y - 10, 16, 10, 3); ctx.fill();
  rr(ctx, x - 8, y + h, 16, 10, 3); ctx.fill();
  ctx.fillStyle = on ? P.neonRedBright : '#3a2030';
  ctx.fillRect(x - 3, y - 4, 6, 3);
  ctx.fillRect(x - 3, y + h + 1, 6, 3);
  if (on) {
    glow(ctx, P.neonRed, 18);
    ctx.fillStyle = 'rgba(255,34,68,0.85)';
    ctx.fillRect(x - 3, y, 6, h);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(x - 1, y, 2, h);
    noGlow(ctx);
  } else if (warming) {
    ctx.strokeStyle = 'rgba(255,34,68,0.35)';
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  return on;
}

export function drawCheckpoint(ctx, cp, t) {
  const { x, y, active } = cp; // y = ground top
  // base (rusted iron plate)
  ctx.fillStyle = SEWER.ironDark;
  rr(ctx, x - 14, y - 8, 28, 8, 2); ctx.fill();
  // pole (old rusty pipe)
  const grad = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
  grad.addColorStop(0, '#5a4326');
  grad.addColorStop(0.5, SEWER.rustMid);
  grad.addColorStop(1, '#4a3820');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 3, y - 72, 6, 64);
  // orb
  const oy = y - 78;
  if (active) {
    glow(ctx, P.neonRedBright, 22);
    ctx.fillStyle = P.neonRedBright;
    ctx.beginPath(); ctx.arc(x, oy, 8, 0, Math.PI * 2); ctx.fill();
    noGlow(ctx);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(x, oy, 3.5, 0, Math.PI * 2); ctx.fill();
    // pulse ring
    const ring = (t * 1.4) % 1;
    ctx.strokeStyle = `rgba(255,84,112,${0.6 * (1 - ring)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, oy, 8 + ring * 22, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.fillStyle = '#4a1420';
    ctx.beginPath(); ctx.arc(x, oy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,34,68,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

export function drawEmber(ctx, e, t) {
  const { x, y, taken, golden } = e;
  if (taken) return;
  const pulse = 1 + 0.12 * Math.sin(t * 5 + x * 0.05);
  const r = (golden ? 11 : 7.5) * pulse;
  const bob = Math.sin(t * 2.4 + x * 0.1) * 4;
  const cy = y + bob;
  const core = golden ? P.gold : P.ember;
  const grad = ctx.createRadialGradient(x, cy, 0, x, cy, r * 2.4);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.3, golden ? 'rgba(255,207,77,0.85)' : 'rgba(255,122,60,0.85)');
  grad.addColorStop(1, 'rgba(255,34,68,0)');
  glow(ctx, core, golden ? 20 : 12);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, cy, r * 2.4, 0, Math.PI * 2); ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.arc(x, cy, r * 0.55, 0, Math.PI * 2); ctx.fill();
  if (golden) {
    // tiny mint tip - the legendary roach
    ctx.fillStyle = P.mint;
    glow(ctx, P.mint, 8);
    ctx.beginPath(); ctx.arc(x + r * 0.7, cy - r * 0.7, 2.6, 0, Math.PI * 2); ctx.fill();
    noGlow(ctx);
  }
  // orbiting sparks
  for (let i = 0; i < 3; i++) {
    const a = t * 2.2 + (i * Math.PI * 2) / 3 + x;
    ctx.fillStyle = `rgba(255,170,110,${0.5 + 0.3 * Math.sin(t * 6 + i)})`;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * (r + 7), cy + Math.sin(a) * (r + 7) * 0.6, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- characters ----------

// Poop-cop colors (the player's new look: a stoned mound of poop in uniform)
const POOP = { top: '#9a7845', mid: '#7d6136', dark: '#5c4527', deep: '#43321c', shine: '#c2a065' };
const UNIFORM = { top: '#51709a', bot: '#3a5273', dark: '#2e4159' };

/**
 * The Poop Policeman - the player. A stoned mound of poop in a police
 * uniform: half-lidded eyes, lazy wobble, permanent stink trail, flies in
 * attendance. Same animation contract as before.
 * p: {x, y, w, h, facing, vx, onGround, runPhase, hurtTimer, invulnTimer, blink}
 */
export function drawPoopCop(ctx, p, t) {
  const { x, y, w, h } = p;
  const cx = x + w / 2;
  ctx.save();

  // blink / invulnerability flicker
  if (p.invulnTimer > 0 && Math.sin(t * 26) < -0.2) ctx.globalAlpha = 0.35;

  // stoned wobble (and a giggle jiggle when he's cackling)
  const moving = Math.abs(p.vx) > 20;
  const giggling = (p.giggle || 0) > 0;
  const wobble = moving
    ? 0.05 + Math.sin(p.runPhase) * 0.045
    : Math.sin(t * 1.7) * 0.04 + Math.sin(t * 0.9) * 0.02;
  const bob = (moving ? Math.abs(Math.sin(p.runPhase)) * -2.5 : Math.sin(t * 1.7) * 1.2)
    - (giggling ? Math.abs(Math.sin(t * 16)) * 2.2 : 0);

  ctx.translate(cx, y + h);
  ctx.rotate(wobble * p.facing);
  ctx.translate(0, bob);
  ctx.scale(p.facing, 1);
  ctx.translate(-w / 2, -h);

  const legPhase = p.runPhase;
  const inAir = !p.onGround;

  // --- legs: stubby goo columns with a faint stink sheen ---
  const legY = h - 15;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    let lx = w / 2 + side * 9 - 6;
    let lift = 0;
    if (moving && !inAir) {
      const ph = legPhase + (i === 0 ? 0 : Math.PI);
      lx += Math.sin(ph) * 5;
      lift = Math.max(0, Math.sin(ph + Math.PI / 2)) * 3;
    } else if (inAir) {
      lx += side * 3;
      lift = 4;
    }
    ctx.fillStyle = i === 0 ? POOP.dark : POOP.mid;
    rr(ctx, lx, legY - lift, 12, 15, 5);
    ctx.fill();
    // stink sheen
    ctx.fillStyle = `rgba(150,190,90,${0.30 + 0.20 * Math.sin(t * 3 + i)})`;
    ctx.fillRect(lx + 4, legY + 5 - lift, 4, 2);
    // gooey foot
    ctx.fillStyle = POOP.deep;
    rr(ctx, lx - 2, h - 4 - lift, 16, 4, 2);
    ctx.fill();
  }

  // --- police shirt torso ---
  const sGrad = ctx.createLinearGradient(0, 22, 0, 46);
  sGrad.addColorStop(0, UNIFORM.top);
  sGrad.addColorStop(1, UNIFORM.bot);
  ctx.fillStyle = sGrad;
  rr(ctx, 4, 22, w - 8, 24, 7);
  ctx.fill();
  // collar
  ctx.fillStyle = UNIFORM.dark;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 1, 22); ctx.lineTo(w / 2 - 9, 23.5); ctx.lineTo(w / 2 - 3, 28.5); ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w / 2 + 1, 22); ctx.lineTo(w / 2 + 9, 23.5); ctx.lineTo(w / 2 + 3, 28.5); ctx.closePath();
  ctx.fill();
  // button placket + pocket flap
  ctx.strokeStyle = 'rgba(10,8,18,0.30)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 26); ctx.lineTo(w / 2, 44);
  ctx.stroke();
  ctx.fillStyle = UNIFORM.dark;
  rr(ctx, 8, 28, 9, 3.5, 1.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(223,227,234,0.5)';
  for (const by of [32, 38]) {
    ctx.beginPath();
    ctx.arc(w / 2 + 2, by, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- duty badge (gold shield with a star) ---
  const bx = w - 14, byy = 30;
  glow(ctx, P.gold, 5);
  ctx.fillStyle = P.gold;
  ctx.beginPath();
  ctx.moveTo(bx - 6, byy - 7);
  ctx.lineTo(bx + 6, byy - 7);
  ctx.lineTo(bx + 6, byy + 1);
  ctx.quadraticCurveTo(bx + 6, byy + 6, bx, byy + 9);
  ctx.quadraticCurveTo(bx - 6, byy + 6, bx - 6, byy + 1);
  ctx.closePath();
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = POOP.deep;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 3.4 : 1.4;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = bx + Math.cos(a) * r, py = byy - 0.5 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // --- duty belt with gold buckle and holster pouch ---
  ctx.fillStyle = '#2b241a';
  rr(ctx, 3, 44, w - 6, 6, 2);
  ctx.fill();
  ctx.fillStyle = P.gold;
  rr(ctx, w / 2 - 5, 44.5, 10, 5, 1.5);
  ctx.fill();
  ctx.fillStyle = '#221c14';
  rr(ctx, w - 15, 49, 9, 8, 2);
  ctx.fill();

  // --- arm (gooey brown; swings opposite the legs; points at the aim angle when firing) ---
  let armSwing = 0;
  if (p.shootTimer > 0) {
    // arm hangs down at +90deg in local space; rotate it onto the aim angle
    const aim = p.aimAngle || 0;
    const local = Math.atan2(Math.sin(aim), Math.cos(aim) * (p.facing || 1));
    armSwing = Math.max(-2.3, Math.min(0.8, local - Math.PI / 2));
  } else if (moving && !inAir) armSwing = Math.sin(legPhase + Math.PI) * 0.5;
  else if (inAir) armSwing = -0.9;
  ctx.save();
  ctx.translate(w - 8, 26);
  ctx.rotate(armSwing);
  ctx.fillStyle = POOP.mid;
  rr(ctx, -4, 0, 8, 15, 4);
  ctx.fill();
  ctx.fillStyle = POOP.dark;
  rr(ctx, -4, 11, 8, 7, 3.5);
  ctx.fill();
  // slow drip off the hand
  const drip = 3 + Math.sin(t * 1.9) * 1.6;
  ctx.fillStyle = POOP.shine;
  ctx.beginPath();
  ctx.ellipse(0, 19 + drip * 0.4, 1.6, drip * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- head: the poop mound with a curled swirl tip ---
  const headTilt = Math.sin(t * 1.3) * 0.05 + (moving ? 0.06 : 0);
  ctx.save();
  ctx.translate(w / 2, 24);
  ctx.rotate(headTilt);
  ctx.translate(-w / 2, -24);
  const pGrad = ctx.createLinearGradient(0, -8, 0, 26);
  pGrad.addColorStop(0, POOP.top);
  pGrad.addColorStop(1, POOP.mid);
  ctx.fillStyle = pGrad;
  // wide base sitting on the shirt shoulders
  rr(ctx, 3, 8, w - 6, 18, 9);
  ctx.fill();
  // middle scoop
  rr(ctx, 7, 2, w - 18, 14, 7);
  ctx.fill();
  // curled swirl tip leaning forward
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 6);
  ctx.quadraticCurveTo(w / 2 - 4, -8, w / 2 + 4, -9);
  ctx.quadraticCurveTo(w / 2 + 9, -9.5, w / 2 + 7, -4.5);
  ctx.quadraticCurveTo(w / 2 + 6, -1, w / 2 + 2, 0);
  ctx.quadraticCurveTo(w / 2 - 2, 1, w / 2 - 8, 6);
  ctx.closePath();
  ctx.fill();
  // coil creases between scoops
  ctx.strokeStyle = 'rgba(58,42,22,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(7, 12); ctx.quadraticCurveTo(w / 2, 16, w - 7, 12);
  ctx.moveTo(10, 5.5); ctx.quadraticCurveTo(w / 2, 9, w - 13, 5.5);
  ctx.stroke();
  // wet shine speckles (fixed positions, subtle twinkle)
  ctx.fillStyle = POOP.shine;
  const specks = [[10, 16], [w - 12, 14], [w / 2 + 8, 4], [14, 6], [w - 18, 19]];
  for (let i = 0; i < specks.length; i++) {
    const a = 0.35 + 0.3 * Math.sin(t * 2 + i * 1.7);
    ctx.globalAlpha = Math.max(0.15, a);
    ctx.beginPath();
    ctx.ellipse(specks[i][0], specks[i][1], 2, 1.3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = p.invulnTimer > 0 && Math.sin(t * 26) < -0.2 ? 0.35 : 1;

  // heavy brows + eyes: half-lidded and unimpressed (very stoned)
  const eyeY = 13;
  const blink = p.blink > 0;
  const lidClose = blink ? 1 : 0.5; // sleepy lids normally half closed
  ctx.strokeStyle = POOP.deep;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9, eyeY - 3); ctx.lineTo(18, eyeY - 1);   // left brow, angry droop
  ctx.moveTo(w - 9, eyeY - 3); ctx.lineTo(w - 18, eyeY - 1); // right brow
  ctx.stroke();
  for (let i = 0; i < 2; i++) {
    const ex = 11 + i * (w - 30);
    if (giggling) {
      ctx.strokeStyle = '#efe3c8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ex + 4, eyeY + 4, 4, Math.PI, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    // cream sclera + dark pupil
    ctx.fillStyle = '#efe3c8';
    rr(ctx, ex, eyeY, 8, 6, 2.5);
    ctx.fill();
    ctx.fillStyle = '#33261a';
    ctx.beginPath();
    ctx.arc(ex + 4, eyeY + 3.4, 1.9, 0, Math.PI * 2);
    ctx.fill();
    // droopy lid
    ctx.fillStyle = POOP.mid;
    ctx.fillRect(ex - 1, eyeY - 1.5, 10, 7 * lidClose);
  }

  // mouth: weary frown with a gooelous drippy chin; big grin when giggling
  if (giggling) {
    ctx.fillStyle = '#2a1e10';
    ctx.beginPath();
    ctx.ellipse(w / 2, 23.5, 6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = POOP.shine;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    // gooelous chin blob
    ctx.fillStyle = POOP.dark;
    rr(ctx, w / 2 - 9, 21, 18, 7, 3.5);
    ctx.fill();
    // frown
    ctx.strokeStyle = '#2a1e10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 6, 23.5);
    ctx.quadraticCurveTo(w / 2, 20.8, w / 2 + 6, 23.5);
    ctx.stroke();
  }
  // drool: two stretches off the chin, pulsing slowly
  const d1 = 4 + Math.sin(t * 1.4) * 2;
  const d2 = 3 + Math.sin(t * 1.4 + 2.4) * 1.6;
  ctx.fillStyle = POOP.shine;
  for (const [dx, dl] of [[w / 2 - 5, d1], [w / 2 + 4, d2]]) {
    ctx.beginPath();
    ctx.ellipse(dx, 28 + dl * 0.5, 1.5, dl, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // --- flies: two loyal partners in law enforcement ---
  for (let i = 0; i < 2; i++) {
    const a = t * 2.6 + i * Math.PI + Math.sin(t * 5.3 + i) * 0.4;
    const fx = w / 2 + Math.cos(a) * (w / 2 + 7);
    const fy = 8 + Math.sin(a * 1.35 + i) * 7;
    ctx.fillStyle = '#1d1610';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // wing buzz flicker
    ctx.strokeStyle = `rgba(223,227,234,${0.4 + 0.3 * Math.sin(t * 42 + i)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fx - 1.5, fy - 1.5); ctx.lineTo(fx - 3.5, fy - 3);
    ctx.moveTo(fx + 1.5, fy - 1.5); ctx.lineTo(fx + 3.5, fy - 3);
    ctx.stroke();
  }

  // hurt flash
  if (p.hurtTimer > 0) {
    ctx.fillStyle = `rgba(255,34,68,${0.4 * Math.min(1, p.hurtTimer * 3)})`;
    rr(ctx, 4, 0, w - 8, h, 8);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Bluntborg - the partner, waiting at the plaza. Mint-green accents.
 * b: {x, y, w, h, facing, dance (0..1), wave}
 */
export function drawBluntborg(ctx, b, t) {
  const { x, y, w, h } = b;
  const cx = x + w / 2;
  ctx.save();
  ctx.translate(cx, y + h);
  const dance = b.dance || 0;
  if (dance > 0) {
    const bounce = Math.abs(Math.sin(t * 5)) * -9 * dance;
    ctx.translate(0, bounce);
    ctx.rotate(Math.sin(t * 5) * 0.07 * dance);
  } else {
    ctx.translate(0, Math.sin(t * 1.5) * 1.5); // breathing
  }
  ctx.scale(b.facing || 1, 1);
  ctx.translate(-w / 2, -h);

  // legs (sturdier)
  for (let i = 0; i < 2; i++) {
    const lx = w / 2 + (i === 0 ? -13 : 3) - 5;
    ctx.fillStyle = i === 0 ? '#3f4654' : P.silverDark;
    rr(ctx, lx, h - 20, 12, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#2c313c';
    rr(ctx, lx - 2, h - 5, 16, 5, 2);
    ctx.fill();
  }

  // torso (broad)
  const tGrad = ctx.createLinearGradient(0, 22, 0, h - 18);
  tGrad.addColorStop(0, P.silverMatteTop);
  tGrad.addColorStop(1, P.silverMatteBot);
  ctx.fillStyle = tGrad;
  rr(ctx, 5, 22, w - 10, h - 40, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,18,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(9, 36); ctx.lineTo(w - 9, 36);
  ctx.moveTo(9, 48); ctx.lineTo(w - 9, 48);
  ctx.stroke();
  // mint chest core
  const corePulse = 0.65 + 0.35 * Math.sin(t * 2.2 + 1);
  glow(ctx, P.mint, 12 * corePulse);
  ctx.fillStyle = P.mint;
  ctx.beginPath();
  ctx.arc(w / 2 + 6, 42, 5, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(w / 2 + 6, 42, 2, 0, Math.PI * 2);
  ctx.fill();

  // arms - one waves (or dances)
  const waveA = dance > 0
    ? -2.2 + Math.sin(t * 5) * 0.5
    : (b.wave ? -1.8 + Math.sin(t * 3) * 0.35 : 0.15);
  ctx.save();
  ctx.translate(w - 7, 26);
  ctx.rotate(waveA);
  ctx.fillStyle = '#565e6c';
  rr(ctx, -4, 0, 8, 18, 4);
  ctx.fill();
  ctx.fillStyle = P.silverDark;
  rr(ctx, -4, 14, 8, 7, 3.5);
  ctx.fill();
  ctx.restore();
  // left arm holds the blunt
  ctx.save();
  ctx.translate(7, 26);
  ctx.rotate(dance > 0 ? 0.6 + Math.sin(t * 5 + 1) * 0.4 : 0.3);
  ctx.fillStyle = '#565e6c';
  rr(ctx, -4, 0, 8, 18, 4);
  ctx.fill();
  // the blunt itself
  ctx.fillStyle = '#d8cbb0';
  rr(ctx, -2, 16, 5, 12, 2);
  ctx.fill();
  glow(ctx, P.mint, 8);
  ctx.fillStyle = P.mint;
  rr(ctx, -2, 26, 5, 4, 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();

  // head
  const hGrad = ctx.createLinearGradient(0, 0, 0, 22);
  hGrad.addColorStop(0, '#828a98');
  hGrad.addColorStop(1, '#5a6270');
  ctx.fillStyle = hGrad;
  rr(ctx, 7, 0, w - 16, 22, 8);
  ctx.fill();
  // visor with happy open mint eyes
  ctx.fillStyle = '#0c0a14';
  rr(ctx, 10, 4, w - 22, 13, 6);
  ctx.fill();
  for (let i = 0; i < 2; i++) {
    const ex = 15 + i * 13;
    glow(ctx, P.mint, 9);
    ctx.fillStyle = P.mint;
    rr(ctx, ex, 7, 8, 7, 3);
    ctx.fill();
    noGlow(ctx);
  }
  // smile grill
  ctx.strokeStyle = 'rgba(138,255,195,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w / 2, 17, 5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // antenna
  ctx.strokeStyle = P.silverMid;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2 + Math.sin(t * 1.8) * 2, -10);
  ctx.stroke();
  glow(ctx, P.mint, 8);
  ctx.fillStyle = P.mint;
  ctx.beginPath();
  ctx.arc(w / 2 + Math.sin(t * 1.8) * 2, -11, 2.6, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);

  ctx.restore();
}

/** The bong for the reunion scene: glassy dome on a pedestal table. Origin = ground level. */
export function drawBongTable(ctx, x, y, t, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // legs (standing on the ground line)
  ctx.fillStyle = P.silverDark;
  rr(ctx, -20, -14, 8, 14, 2); ctx.fill();
  rr(ctx, 12, -14, 8, 14, 2); ctx.fill();
  // table top
  const grad = ctx.createLinearGradient(0, -28, 0, -14);
  grad.addColorStop(0, P.silverMatteTop);
  grad.addColorStop(1, P.silverMatteBot);
  ctx.fillStyle = grad;
  rr(ctx, -26, -28, 52, 14, 4);
  ctx.fill();
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.neonRed;
  ctx.fillRect(-26, -28, 52, 2);
  noGlow(ctx);
  // bong body (glassy with glowing water)
  ctx.fillStyle = 'rgba(190,200,215,0.28)';
  rr(ctx, -8, -60, 16, 32, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(223,227,234,0.7)';
  ctx.lineWidth = 1.5;
  rr(ctx, -8, -60, 16, 32, 7);
  ctx.stroke();
  // glowing water
  glow(ctx, P.neonRed, 10);
  ctx.fillStyle = 'rgba(255,34,68,0.75)';
  rr(ctx, -6, -42, 12, 12, 5);
  ctx.fill();
  noGlow(ctx);
  // mouthpiece + lit bowl
  ctx.strokeStyle = 'rgba(223,227,234,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, -54);
  ctx.quadraticCurveTo(18, -58, 20, -50);
  ctx.stroke();
  glow(ctx, P.ember, 8);
  ctx.fillStyle = P.ember;
  ctx.beginPath();
  ctx.arc(-2, -62, 3.4, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();
}

// ---------- enemies ----------

/** Sweeper: a giant sewer cockroach skitters along the ground. The spiky one wears chitin quills - stomping it hurts, blaster it instead. */
export function drawSweeper(ctx, e, t) {
  const { x, y, w, h, dir, dead, deadTimer } = e;
  ctx.save();
  if (dead) {
    const sq = Math.max(0.15, 1 - deadTimer * 4);
    ctx.translate(x + w / 2, y + h);
    ctx.scale(1 + (1 - sq) * 0.6, sq);
    ctx.translate(-(x + w / 2), -(y + h));
    ctx.globalAlpha = Math.max(0, 1 - deadTimer * 2);
  }
  const face = dir >= 0 ? 1 : -1;
  const cx = x + w / 2;
  const cy = y + h * 0.55;
  // six skittering legs
  ctx.strokeStyle = '#33261a';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const ph = t * 11 + i * 1.4 + (side > 0 ? 0 : Math.PI) + x * 0.05;
      const wig = Math.sin(ph) * 2.5;
      const lx = cx - 9 + i * 9;
      ctx.beginPath();
      ctx.moveTo(lx, cy + 2);
      ctx.lineTo(lx + wig * 0.5, y + h - 7);
      ctx.lineTo(lx + side * 3 + wig, y + h - 1);
      ctx.stroke();
    }
  }
  // glossy segmented carapace
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#6b5230');
  grad.addColorStop(1, '#3d2e1a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx - face * 2, cy, w / 2 - 2, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // segment creases
  ctx.strokeStyle = 'rgba(30,22,12,0.5)';
  ctx.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) {
    const sx = cx - face * 2 + i * 6;
    ctx.beginPath();
    ctx.moveTo(sx, cy - h * 0.36);
    ctx.quadraticCurveTo(sx + face * 3, cy, sx, cy + h * 0.36);
    ctx.stroke();
  }
  // wet sheen
  ctx.fillStyle = 'rgba(200,170,110,0.25)';
  ctx.beginPath();
  ctx.ellipse(cx - face * 4, cy - h * 0.18, w / 4, 2.4, -0.2 * face, 0, Math.PI * 2);
  ctx.fill();
  // head + swaying antennae
  const hx = cx + face * (w / 2 - 5);
  ctx.fillStyle = '#2e2214';
  ctx.beginPath();
  ctx.ellipse(hx, cy + 2, 5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2e1a';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 2; i++) {
    const sway = Math.sin(t * 3.4 + i * 1.7) * 3;
    ctx.beginPath();
    ctx.moveTo(hx, cy - 2);
    ctx.quadraticCurveTo(hx + face * (8 + i * 4), y - 2 + i * 5 + sway, hx + face * (14 + i * 6), y + 3 + sway);
    ctx.stroke();
  }
  // beady eye with a red glint (still reads "enemy")
  glow(ctx, P.neonRed, 5);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(hx + face * 2, cy - 1, 1.6, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  // spiky variant: chitin quills along the back
  if (e.spiky) {
    glow(ctx, P.neonRed, 6);
    ctx.fillStyle = '#8a7a5e';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const sx = x + 6 + i * 7;
      ctx.moveTo(sx, y + 3);
      ctx.lineTo(sx + 3.5, y - 8);
      ctx.lineTo(sx + 7, y + 3);
    }
    ctx.fill();
    noGlow(ctx);
  }
  ctx.restore();
}

/** Drone: a sewer bat flaps its patrol, echolocating with a sickly-green cone. */
export function drawDrone(ctx, e, t) {
  const { x, y, w, h, dead, deadTimer, dir } = e;
  ctx.save();
  if (dead) {
    ctx.globalAlpha = Math.max(0, 1 - deadTimer * 2);
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(deadTimer * 6);
    ctx.scale(1 - deadTimer, 1 - deadTimer);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  const flap = Math.sin(t * 13 + x);
  // echolocation cone (sickly green)
  ctx.fillStyle = `rgba(143,201,78,${0.10 + 0.06 * Math.sin(t * 4 + x)})`;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 4, y + h - 4);
  ctx.lineTo(x + w / 2 + 4, y + h - 4);
  ctx.lineTo(x + w / 2 + 14, y + h + 34);
  ctx.lineTo(x + w / 2 - 14, y + h + 34);
  ctx.closePath();
  ctx.fill();
  // leathery wings
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? '#3d3325' : '#4a3e2e';
    ctx.beginPath();
    ctx.moveTo(cx + side * 3, cy - 3);
    ctx.quadraticCurveTo(cx + side * (w / 2 + 6), cy - 10 - flap * 7, cx + side * (w / 2 + 11), cy - 2 - flap * 9);
    ctx.quadraticCurveTo(cx + side * (w / 2 + 4), cy + 2 - flap * 3, cx + side * 3, cy + 4);
    ctx.closePath();
    ctx.fill();
    // wing finger ribs
    ctx.strokeStyle = 'rgba(20,16,10,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + side * 4, cy - 2);
    ctx.lineTo(cx + side * (w / 2 + 7), cy - 4 - flap * 5);
    ctx.stroke();
  }
  // furry body
  ctx.fillStyle = SEWER.furDark;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.26, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - h * 0.34);
  ctx.lineTo(cx - 7, cy - h * 0.34 - 6);
  ctx.lineTo(cx - 1, cy - h * 0.42);
  ctx.moveTo(cx + 4, cy - h * 0.34);
  ctx.lineTo(cx + 7, cy - h * 0.34 - 6);
  ctx.lineTo(cx + 1, cy - h * 0.42);
  ctx.fill();
  // eyes: red glints in the gloom, leaning into the flight direction
  const eyeX = cx + (dir >= 0 ? 2 : -2);
  glow(ctx, P.neonRed, 7);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(eyeX - 2.5, cy - 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(eyeX + 2.5, cy - 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();
}

// ---------- signage & plaza ----------

export function drawSign(ctx, x, y, text, t) {
  ctx.save();
  const flick = Math.sin(t * 13 + x) > -0.85 ? 1 : 0.4;
  ctx.globalAlpha = 0.9 * flick;
  glow(ctx, P.neonRed, 12);
  ctx.strokeStyle = 'rgba(255,34,68,0.8)';
  ctx.lineWidth = 1.5;
  ctx.font = 'bold 15px "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = P.neonRedBright;
  ctx.fillText(text, x, y);
  noGlow(ctx);
  // holo posts
  ctx.strokeStyle = 'rgba(255,34,68,0.25)';
  ctx.beginPath();
  ctx.moveTo(x - ctx.measureText(text).width / 2 - 8, y + 6);
  ctx.lineTo(x - ctx.measureText(text).width / 2 - 8, y + 40);
  ctx.moveTo(x + ctx.measureText(text).width / 2 + 8, y + 6);
  ctx.lineTo(x + ctx.measureText(text).width / 2 + 8, y + 40);
  ctx.stroke();
  ctx.restore();
}

export function drawPlazaArch(ctx, x, groundY, t, label = 'REUNION PLAZA') {
  ctx.save();
  // two pillars (stone-filled pipe columns)
  for (const px of [x - 90, x + 90]) {
    const grad = ctx.createLinearGradient(px - 8, 0, px + 8, 0);
    grad.addColorStop(0, '#3a4132');
    grad.addColorStop(0.5, SEWER.stoneTop);
    grad.addColorStop(1, '#2c3226');
    ctx.fillStyle = grad;
    ctx.fillRect(px - 8, groundY - 150, 16, 150);
    glow(ctx, P.neonRed, 10);
    ctx.fillStyle = P.neonRed;
    ctx.fillRect(px - 2, groundY - 146, 4, 142);
    noGlow(ctx);
    ctx.fillStyle = SEWER.ironDark;
    rr(ctx, px - 14, groundY - 8, 28, 8, 2);
    ctx.fill();
  }
  // top bar (rusted lintel)
  ctx.fillStyle = '#2c3226';
  rr(ctx, x - 100, groundY - 162, 200, 14, 4);
  ctx.fill();
  glow(ctx, P.neonRedBright, 14);
  ctx.strokeStyle = `rgba(255,84,112,${0.7 + 0.3 * Math.sin(t * 2)})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 98, groundY - 160, 196, 10);
  noGlow(ctx);
  ctx.font = 'bold 13px "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.neonRedBright;
  ctx.fillText(label, x, groundY - 152);
  noGlow(ctx);
  ctx.restore();
}

/** Pedestal Bluntborg stands on (optional flourish for the finale). */
export function drawPedestal(ctx, x, groundY) {
  ctx.fillStyle = P.silverDark;
  rr(ctx, x - 34, groundY - 12, 68, 12, 3);
  ctx.fill();
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.neonRed;
  ctx.fillRect(x - 34, groundY - 12, 68, 2);
  noGlow(ctx);
}

// ---------- projectiles ----------

/** Bongdroid's energy blaster bolt (flies along any angle). */
export function drawBolt(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.atan2(b.vy || 0, b.vx || 1));
  // trail
  ctx.fillStyle = 'rgba(255,84,112,0.30)';
  ctx.fillRect(-b.w / 2 - 12, -1.5, 12, 3);
  // body
  glow(ctx, P.neonRedBright, 12);
  ctx.fillStyle = P.neonRedBright;
  rr(ctx, -b.w / 2, -b.h / 2, b.w, b.h, b.h / 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  rr(ctx, -b.w / 2 + 3, -1, b.w - 6, 2, 1);
  ctx.fill();
  ctx.restore();
}

/** Mouse aim reticle: pulsing neon crosshair. */
export function drawReticle(ctx, x, y, t) {
  const pulse = 1 + 0.12 * Math.sin(t * 6);
  ctx.save();
  glow(ctx, P.neonRedBright, 10);
  ctx.strokeStyle = P.neonRedBright;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, 9 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 15, y); ctx.lineTo(x - 5, y);
  ctx.moveTo(x + 5, y); ctx.lineTo(x + 15, y);
  ctx.moveTo(x, y - 15); ctx.lineTo(x, y - 5);
  ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 15);
  ctx.stroke();
  noGlow(ctx);
  ctx.fillStyle = P.white;
  ctx.beginPath();
  ctx.arc(x, y, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Enemy gunk orb (pipe-rat spit / boss volley). */
export function drawOrb(ctx, o, t) {
  const pulse = 1 + 0.15 * Math.sin(t * 12 + o.x);
  const r = (o.r || 7) * pulse;
  const grad = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r * 2.2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(178,232,96,0.9)');
  grad.addColorStop(1, 'rgba(90,140,40,0)');
  glow(ctx, SEWER.slime, 14);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(o.x, o.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(o.x, o.y, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- sewer critters (ex-droids) ----------

/** Sentry: a pipe rat bulging out of a drain mouth, spitting gunk orbs at you. */
export function drawSentry(ctx, e, t) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  const dir = e.dir >= 0 ? 1 : -1;
  const headH = h - 10;
  // drain mouth set into the floor
  ctx.fillStyle = SEWER.ironDark;
  rr(ctx, x - 6, y + h - 12, w + 12, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#0c0f08';
  ctx.beginPath();
  ctx.ellipse(cx, y + h - 7, w / 2 + 2, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // rat body heaved up out of the pipe
  const rGrad = ctx.createLinearGradient(0, y, 0, y + headH);
  rGrad.addColorStop(0, SEWER.furLight);
  rGrad.addColorStop(1, SEWER.furDark);
  ctx.fillStyle = rGrad;
  ctx.beginPath();
  ctx.ellipse(cx, y + headH * 0.66, w * 0.44, headH * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // wet fur strokes
  ctx.strokeStyle = 'rgba(20,16,10,0.35)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 4, y + headH * 0.4);
    ctx.lineTo(cx + i * 4 - dir * 3, y + headH * 0.75);
    ctx.stroke();
  }
  // head leaning toward the target
  const hx = cx + dir * 5;
  const hy = y + headH * 0.42;
  // ears (leathery, pink-tinged)
  ctx.fillStyle = '#7a6250';
  ctx.beginPath();
  ctx.arc(hx - dir * 4 - 3, hy - 8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx - dir * 4 + 5, hy - 9, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(168,120,110,0.5)';
  ctx.beginPath();
  ctx.arc(hx - dir * 4 - 3, hy - 8, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx - dir * 4 + 5, hy - 9, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // skull + snout
  ctx.fillStyle = SEWER.fur;
  ctx.beginPath();
  ctx.ellipse(hx, hy, w * 0.3, headH * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + dir * (w * 0.2), hy - 2);
  ctx.quadraticCurveTo(hx + dir * (w * 0.42), hy + 1, hx + dir * (w * 0.46), hy + 4);
  ctx.quadraticCurveTo(hx + dir * (w * 0.3), hy + 7, hx + dir * (w * 0.18), hy + 5);
  ctx.closePath();
  ctx.fill();
  // beady red eye
  glow(ctx, P.neonRed, 6);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(hx + dir * 3, hy - 2, 2, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  // nose + twitching whiskers
  ctx.fillStyle = '#a8786e';
  ctx.beginPath();
  ctx.arc(hx + dir * (w * 0.45), hy + 4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,220,200,0.4)';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(hx + dir * (w * 0.4), hy + 3);
    ctx.lineTo(hx + dir * (w * 0.75), hy + 3 + i * 4 + Math.sin(t * 5 + i) * 1.2);
    ctx.stroke();
  }
  // charge glow: gunk welling up at the mouth just before spitting
  if (e.fireTimer < 0.4) {
    const a = 1 - e.fireTimer / 0.4;
    glow(ctx, SEWER.slime, 12 * a);
    ctx.fillStyle = `rgba(178,232,96,${0.7 * a})`;
    ctx.beginPath();
    ctx.arc(hx + dir * (w * 0.5), hy + 4, 3 + 2 * a, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
  }
}

/** Hopbot: a mutant sewer toad - warts and all - that hops toward you. */
export function drawHopbot(ctx, e, t) {
  const { x, y, w, h } = e;
  const cx = x + w / 2;
  const air = !e.onGround;
  const stretch = air ? (e.vy < 0 ? 1.12 : 0.92) : 1;
  const bodyH = h * 0.62 * stretch;
  const bodyY = y + h - bodyH;
  ctx.save();
  // back legs: folded when grounded, extended in the air
  ctx.strokeStyle = '#41562a';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    if (air) {
      ctx.moveTo(cx + side * (w * 0.3), bodyY + bodyH * 0.6);
      ctx.lineTo(cx + side * (w * 0.42), y + h - 4);
      ctx.lineTo(cx + side * (w * 0.5), y + h - 1);
    } else {
      ctx.moveTo(cx + side * (w * 0.3), bodyY + bodyH * 0.5);
      ctx.quadraticCurveTo(cx + side * (w * 0.62), bodyY + bodyH * 0.7, cx + side * (w * 0.44), y + h - 1);
    }
    ctx.stroke();
  }
  // bloated warty body
  const tGrad = ctx.createLinearGradient(0, bodyY, 0, y + h);
  tGrad.addColorStop(0, '#6f8a42');
  tGrad.addColorStop(1, '#41562a');
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.ellipse(cx, bodyY + bodyH * 0.55, w * 0.46, bodyH * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // pale belly
  ctx.fillStyle = 'rgba(147,168,106,0.7)';
  ctx.beginPath();
  ctx.ellipse(cx, bodyY + bodyH * 0.75, w * 0.32, bodyH * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // warts with a faint sickly sheen
  ctx.fillStyle = '#33441f';
  for (const [wx, wy] of [[-9, 0.35], [7, 0.3], [0, 0.5], [10, 0.6], [-6, 0.65]]) {
    ctx.beginPath();
    ctx.arc(cx + wx * (w / 30), bodyY + bodyH * wy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // bulging eyes on top of the head
  const eyeY = bodyY + 1;
  for (let i = 0; i < 2; i++) {
    const ex = cx - 7 + i * 14;
    ctx.fillStyle = '#6f8a42';
    ctx.beginPath();
    ctx.arc(ex, eyeY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8e0a8';
    ctx.beginPath();
    ctx.arc(ex, eyeY - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, P.neonRed, 4);
    ctx.fillStyle = '#2a1e10';
    ctx.beginPath();
    ctx.arc(ex + (e.dir || 1) * 1, eyeY - 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
  }
  // permanent toad grin
  ctx.strokeStyle = '#2c3a1c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, bodyY + bodyH * 0.55, w * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // front toes
  ctx.strokeStyle = '#41562a';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * (w * 0.2), y + h - 6);
    ctx.lineTo(cx + side * (w * 0.26), y + h - 1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Leech: hangs from the dark on a glistening thread, drops when you pass under, then slithers. */
export function drawLeech(ctx, e, t) {
  const { x, y, w, h, dir, dead, deadTimer } = e;
  const cx = x + w / 2;
  ctx.save();
  if (dead) {
    const sq = Math.max(0.15, 1 - deadTimer * 4);
    ctx.translate(cx, y + h);
    ctx.scale(1 + (1 - sq) * 0.6, sq);
    ctx.translate(-cx, -(y + h));
    ctx.globalAlpha = Math.max(0, 1 - deadTimer * 2);
  }
  const hanging = e.state === 'hanging';
  if (hanging) {
    // glistening anchor thread up into the darkness
    ctx.strokeStyle = 'rgba(143,201,78,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, y + 2);
    ctx.quadraticCurveTo(cx + Math.sin(t * 2 + x) * 4, y - 60, cx + Math.sin(t * 1.4 + x) * 6, y - 140);
    ctx.stroke();
    // swaying segmented body
    const sway = Math.sin(t * 2.2 + x) * 3;
    const lGrad = ctx.createLinearGradient(0, y, 0, y + h + 8);
    lGrad.addColorStop(0, '#5a3226');
    lGrad.addColorStop(1, '#3a1f16');
    ctx.fillStyle = lGrad;
    for (let i = 0; i < 3; i++) {
      const segY = y + 2 + i * 5;
      ctx.beginPath();
      ctx.ellipse(cx + sway * (i + 1) * 0.4, segY + 4, 7 - i * 1.6, 6 - i * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // tapering tail
    ctx.strokeStyle = '#3a1f16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + sway, y + h - 2);
    ctx.quadraticCurveTo(cx + sway * 1.6 + 4, y + h + 8, cx + sway * 2, y + h + 16);
    ctx.stroke();
    // wet sheen + red glint eyes
    ctx.fillStyle = 'rgba(200,230,160,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx - 3 + sway * 0.4, y + 5, 3, 1.6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, P.neonRed, 5);
    ctx.fillStyle = P.neonRedBright;
    ctx.beginPath();
    ctx.arc(cx - 3 + sway * 0.4, y + 8, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 3 + sway * 0.4, y + 8, 1.4, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
    // drip falling off the tail now and then
    const dripK = (t * 0.7 + x * 0.01) % 1;
    if (dripK < 0.5) {
      ctx.fillStyle = rgba(SEWER.slime, 0.5);
      ctx.beginPath();
      ctx.ellipse(cx + sway * 2, y + h + 16 + dripK * 30, 1.4, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  // falling / crawling: flattened wriggling slug-body
  const face = (e.dir || 1) >= 0 ? 1 : -1;
  const crawl = e.state === 'crawling';
  const wig = crawl ? Math.sin(t * 9 + x) * 2 : 0;
  const cy = y + h - 6 + (crawl ? 0 : 2);
  const bGrad = ctx.createLinearGradient(0, cy - 8, 0, cy + 8);
  bGrad.addColorStop(0, '#5a3226');
  bGrad.addColorStop(1, '#33190f');
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.52, 7, wig * 0.06 * face, 0, 0, Math.PI * 2);
  ctx.fill();
  // segment wrinkles
  ctx.strokeStyle = 'rgba(20,10,6,0.5)';
  ctx.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) {
    const sx = cx + i * 6 + wig * 0.4;
    ctx.beginPath();
    ctx.moveTo(sx, cy - 6);
    ctx.quadraticCurveTo(sx + 2, cy, sx, cy + 6);
    ctx.stroke();
  }
  // slime skirt under a crawling leech
  if (crawl) {
    ctx.fillStyle = rgba(SEWER.slime, 0.25);
    ctx.beginPath();
    ctx.ellipse(cx - face * 4, y + h - 1, w * 0.55, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // eyes leaning the travel direction
  glow(ctx, P.neonRed, 5);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(cx + face * (w * 0.3), cy - 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();
}

/** Brute roach: armored wall of chitin. Two zaps to crack it open; it charges when you crowd it. */
export function drawBrute(ctx, e, t) {
  const { x, y, w, h, dir, dead, deadTimer } = e;
  ctx.save();
  if (dead) {
    const sq = Math.max(0.15, 1 - deadTimer * 4);
    ctx.translate(x + w / 2, y + h);
    ctx.scale(1 + (1 - sq) * 0.6, sq);
    ctx.translate(-(x + w / 2), -(y + h));
    ctx.globalAlpha = Math.max(0, 1 - deadTimer * 2);
  }
  const face = dir >= 0 ? 1 : -1;
  const cx = x + w / 2;
  const cy = y + h * 0.58;
  // forward lean while lumbering/charging
  ctx.translate(cx, cy);
  ctx.rotate(0.05 * face);
  ctx.translate(-cx, -cy);
  // six heavy legs
  ctx.strokeStyle = '#241a0e';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    for (const side of [-1, 1]) {
      const ph = t * 8 + i * 1.5 + (side > 0 ? 0 : Math.PI) + x * 0.03;
      const wig = Math.sin(ph) * 3;
      const lx = cx - 14 + i * 14;
      ctx.beginPath();
      ctx.moveTo(lx, cy + 4);
      ctx.lineTo(lx + wig * 0.5, y + h - 8);
      ctx.lineTo(lx + side * 5 + wig, y + h - 1);
      ctx.stroke();
    }
  }
  // armored carapace
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#4a3a22');
  grad.addColorStop(1, '#241a0e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx - face * 3, cy, w / 2 - 1, h * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  // armor plate bands with rivets
  ctx.strokeStyle = 'rgba(15,10,5,0.7)';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    const px = cx - face * 3 + i * 11;
    ctx.beginPath();
    ctx.moveTo(px, cy - h * 0.42);
    ctx.quadraticCurveTo(px + face * 5, cy, px, cy + h * 0.42);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(196,138,60,0.5)'; // rust rivets
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(cx - face * 3 + i * 11 + face * 4, cy - 6, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // battle damage once cracked (hp < maxHp)
  if (e.hp < e.maxHp) {
    ctx.strokeStyle = 'rgba(255,84,112,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - h * 0.3);
    ctx.lineTo(cx - 2, cy - 2);
    ctx.lineTo(cx - 9, cy + h * 0.25);
    ctx.moveTo(cx + 6, cy - h * 0.2);
    ctx.lineTo(cx + 10, cy + 4);
    ctx.stroke();
  }
  // hit flash
  if (e.flashTimer > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.4 * Math.min(1, e.flashTimer * 4)})`;
    ctx.beginPath();
    ctx.ellipse(cx - face * 3, cy, w / 2 - 1, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // head with mandibles + burning eyes
  const hx = cx + face * (w / 2 - 8);
  ctx.fillStyle = '#1d150a';
  ctx.beginPath();
  ctx.ellipse(hx, cy + 3, 8, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2e1a';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); // mandibles
  ctx.moveTo(hx + face * 5, cy + 2);
  ctx.quadraticCurveTo(hx + face * 12, cy - 2, hx + face * 13, cy + 4);
  ctx.moveTo(hx + face * 5, cy + 6);
  ctx.quadraticCurveTo(hx + face * 12, cy + 8, hx + face * 12, cy + 12);
  ctx.stroke();
  glow(ctx, P.neonRed, 9);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(hx + face * 3, cy - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  // antennae sweep forward
  ctx.strokeStyle = '#3d2e1a';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 2; i++) {
    const sway = Math.sin(t * 2.8 + i * 1.9) * 4;
    ctx.beginPath();
    ctx.moveTo(hx, cy - 3);
    ctx.quadraticCurveTo(hx + face * (10 + i * 5), y - 6 + i * 6 + sway, hx + face * (18 + i * 7), y + 2 + sway);
    ctx.stroke();
  }
  // hp pips above: how many zaps it still has left
  for (let i = 0; i < e.maxHp; i++) {
    const px = cx - (e.maxHp - 1) * 5 + i * 10;
    ctx.fillStyle = i < e.hp ? P.neonRedBright : 'rgba(255,84,112,0.25)';
    glow(ctx, i < e.hp ? P.neonRed : 'transparent', i < e.hp ? 5 : 0);
    ctx.beginPath();
    ctx.arc(px, y - 10, 3, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
  }
  ctx.restore();
}

/** Slug spitter: stationary gunk artillery with periscope eye stalks. */
export function drawSlug(ctx, e, t) {
  const { x, y, w, h, dir, dead, deadTimer } = e;
  ctx.save();
  if (dead) {
    const sq = Math.max(0.15, 1 - deadTimer * 4);
    ctx.translate(x + w / 2, y + h);
    ctx.scale(1 + (1 - sq) * 0.6, sq);
    ctx.translate(-(x + w / 2), -(y + h));
    ctx.globalAlpha = Math.max(0, 1 - deadTimer * 2);
  }
  const face = dir >= 0 ? 1 : -1;
  const cx = x + w / 2;
  const charging = e.fireTimer < 0.5;
  // slime skirt trailing behind
  ctx.fillStyle = rgba(SEWER.slime, 0.22);
  ctx.beginPath();
  ctx.ellipse(cx - face * (w * 0.4), y + h - 2, w * 0.5, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // bloated body
  const sGrad = ctx.createLinearGradient(0, y, 0, y + h);
  sGrad.addColorStop(0, charging ? '#728a4e' : '#5f7349');
  sGrad.addColorStop(1, '#3c4a2e');
  ctx.fillStyle = sGrad;
  ctx.beginPath();
  ctx.ellipse(cx, y + h * 0.62, w * 0.48, h * (charging ? 0.44 : 0.38), 0, 0, Math.PI * 2);
  ctx.fill();
  // wet highlight
  ctx.fillStyle = 'rgba(210,235,170,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx - face * 4, y + h * 0.45, w * 0.24, 2.6, -0.15 * face, 0, Math.PI * 2);
  ctx.fill();
  // warts
  ctx.fillStyle = '#33401f';
  for (const [wx, wy] of [[-10, 0.6], [-3, 0.48], [5, 0.62], [11, 0.5]]) {
    ctx.beginPath();
    ctx.arc(cx + wx * (w / 44), y + h * wy, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  // periscope eye stalks swaying toward the target
  for (let i = 0; i < 2; i++) {
    const bx = cx + face * (3 + i * 5);
    const sway = Math.sin(t * 2.1 + i * 1.4) * 3;
    const tipX = bx + face * 4 + sway;
    const tipY = y - 4 - i * 3;
    ctx.strokeStyle = '#4c5c36';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx, y + h * 0.4);
    ctx.quadraticCurveTo(bx + face * 2, y + h * 0.1, tipX, tipY);
    ctx.stroke();
    glow(ctx, P.neonRed, 6);
    ctx.fillStyle = P.neonRedBright;
    ctx.beginPath();
    ctx.arc(tipX, tipY - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
  }
  // mouth slit on the target side; gunk welling up before a lob
  const mx = cx + face * (w * 0.42);
  ctx.fillStyle = '#1d2412';
  ctx.beginPath();
  ctx.ellipse(mx, y + h * 0.66, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (charging) {
    const a = 1 - e.fireTimer / 0.5;
    glow(ctx, SEWER.slime, 12 * a);
    ctx.fillStyle = `rgba(178,232,96,${0.75 * a})`;
    ctx.beginPath();
    ctx.arc(mx + face * 3, y + h * 0.66, 2.5 + 2.5 * a, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
  }
  ctx.restore();
}

// ---------- the boss critter ----------

/** OVERSEER PRIME: a colossal mutated sewer-rat tyrant guarding Bluntborg. */
export function drawBoss(ctx, b, t) {
  const { x, y, w, h } = b;
  ctx.save();
  if (b.dead) {
    ctx.globalAlpha = Math.max(0, 1 - b.deadTimer * 0.7);
    ctx.translate(x + w / 2, y + h);
    ctx.scale(1, Math.max(0.15, 1 - b.deadTimer * 0.55));
    ctx.translate(-(x + w / 2), -(y + h));
  }
  if (b.attack === 'charge') {
    ctx.translate(x + w / 2, y + h);
    ctx.rotate(0.06 * (b.chargeDir || 1));
    ctx.translate(-(x + w / 2), -(y + h));
  }

  // thick rat legs with clawed feet
  ctx.fillStyle = SEWER.furDark;
  rr(ctx, x + 18, y + h - 40, 34, 40, 9); ctx.fill();
  rr(ctx, x + w - 52, y + h - 40, 34, 40, 9); ctx.fill();
  ctx.fillStyle = '#2a241b';
  rr(ctx, x + 12, y + h - 10, 46, 10, 4); ctx.fill();
  rr(ctx, x + w - 58, y + h - 10, 46, 10, 4); ctx.fill();
  // claws
  ctx.fillStyle = '#c9c2ae';
  for (const cx0 of [x + 16, x + w - 54]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx0 + i * 14, y + h - 6);
      ctx.lineTo(cx0 + i * 14 + 5, y + h - 1);
      ctx.lineTo(cx0 + i * 14 + 9, y + h - 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  // massive hunched torso of matted fur
  const grad = ctx.createLinearGradient(0, y, 0, y + h - 36);
  grad.addColorStop(0, '#5a4c3a');
  grad.addColorStop(0.5, '#443a2c');
  grad.addColorStop(1, '#2e281e');
  ctx.fillStyle = grad;
  rr(ctx, x + 8, y + 30, w - 16, h - 66, 16);
  ctx.fill();

  // matted-fur scratch texture (deterministic)
  const rnd = mulberry32(777);
  ctx.strokeStyle = 'rgba(20,16,10,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 34; i++) {
    const sx = x + 16 + rnd() * (w - 32);
    const sy = y + 38 + rnd() * (h - 84);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 4 - rnd() * 8, sy + 6 + rnd() * 5);
    ctx.stroke();
  }
  // weeping boils and scars instead of crack lines
  ctx.fillStyle = 'rgba(126,15,42,0.5)';
  for (const [bx2, by2] of [[x + 34, y + 52], [x + w - 40, y + 66], [x + 48, y + 92]]) {
    ctx.beginPath();
    ctx.arc(bx2, by2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // hunched shoulder masses with red vent glow (the old cannons)
  ctx.fillStyle = SEWER.furDark;
  rr(ctx, x - 6, y + 34, 26, 30, 9); ctx.fill();
  rr(ctx, x + w - 20, y + 34, 26, 30, 9); ctx.fill();
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.neonRed;
  ctx.fillRect(x - 2, y + 46, 18, 4);
  ctx.fillRect(x + w - 16, y + 46, 18, 4);
  noGlow(ctx);

  // weak-point boil core, pulses faster at low hp (the shoot target)
  const hpK = 1 - b.hp / b.maxHp;
  const corePulse = 0.6 + 0.4 * Math.sin(t * (4 + hpK * 6));
  ctx.strokeStyle = 'rgba(20,16,10,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 78, 14 + hpK * 3, 0, Math.PI * 2);
  ctx.stroke();
  glow(ctx, P.neonRedBright, (16 + hpK * 14) * corePulse);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 78, 10 + hpK * 3, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 78, 4, 0, Math.PI * 2);
  ctx.fill();

  // rat head: rounded skull, big ears, tusks, whiskers, three mutant eyes
  const hGrad = ctx.createLinearGradient(0, y, 0, y + 32);
  hGrad.addColorStop(0, '#6a5a44');
  hGrad.addColorStop(1, '#4a3e2e');
  // ears first, so the skull overlaps them
  ctx.fillStyle = '#5a4a38';
  ctx.beginPath();
  ctx.arc(x + w / 2 - 36, y + 6, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w / 2 + 36, y + 6, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(168,120,110,0.45)';
  ctx.beginPath();
  ctx.arc(x + w / 2 - 36, y + 6, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w / 2 + 36, y + 6, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hGrad;
  rr(ctx, x + w / 2 - 34, y, 68, 32, 14);
  ctx.fill();
  // snout jutting toward the player's side
  ctx.beginPath();
  ctx.moveTo(x + w / 2 + 20, y + 16);
  ctx.quadraticCurveTo(x + w / 2 + 42, y + 20, x + w / 2 + 46, y + 25);
  ctx.quadraticCurveTo(x + w / 2 + 30, y + 31, x + w / 2 + 18, y + 29);
  ctx.closePath();
  ctx.fill();
  // tusks
  ctx.fillStyle = '#e4dcc4';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 + 30, y + 26);
  ctx.lineTo(x + w / 2 + 33, y + 35);
  ctx.lineTo(x + w / 2 + 37, y + 26);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w / 2 + 38, y + 25);
  ctx.lineTo(x + w / 2 + 41, y + 33);
  ctx.lineTo(x + w / 2 + 44, y + 25);
  ctx.closePath();
  ctx.fill();
  // whiskers
  ctx.strokeStyle = 'rgba(220,220,200,0.4)';
  ctx.lineWidth = 1;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x + w / 2 + 44, y + 24);
    ctx.lineTo(x + w / 2 + 62, y + 22 + i * 6 + Math.sin(t * 3 + i) * 1.5);
    ctx.stroke();
  }
  // three mutant eyes glowing in the dark
  ctx.fillStyle = '#160f0a';
  rr(ctx, x + w / 2 - 28, y + 8, 56, 16, 7);
  ctx.fill();
  glow(ctx, P.neonRed, 10);
  ctx.fillStyle = P.neonRedBright;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + w / 2 - 16 + i * 16, y + 16, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  noGlow(ctx);

  // hit flash
  if (b.flashTimer > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 * Math.min(1, b.flashTimer * 4)})`;
    rr(ctx, x + 8, y, w - 16, h - 36, 10);
    ctx.fill();
  }

  // hp bar
  ctx.fillStyle = 'rgba(10,8,18,0.7)';
  rr(ctx, x + 10, y - 26, w - 20, 8, 3);
  ctx.fill();
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.neonRed;
  const hw = Math.max(0, (w - 24) * (b.hp / b.maxHp));
  rr(ctx, x + 12, y - 24, hw, 4, 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();
}

/** Energy cage holding Bluntborg; openT 0..1 animates the bars lifting away. */
export function drawCage(ctx, c, t) {
  const { x, groundY } = c;
  const openT = c.open ? Math.min(1, c.openT || 0) : 0;
  if (openT >= 1) return;
  const lift = openT * 120;
  ctx.save();
  ctx.globalAlpha = 1 - openT;
  // frame
  ctx.strokeStyle = P.silverMid;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 44, groundY);
  ctx.lineTo(x - 44, groundY - 110 - lift);
  ctx.lineTo(x + 44, groundY - 110 - lift);
  ctx.lineTo(x + 44, groundY);
  ctx.stroke();
  // bars
  ctx.lineWidth = 3;
  ctx.strokeStyle = P.silver;
  for (let i = -3; i <= 3; i++) {
    const bx = x + i * 12;
    ctx.beginPath();
    ctx.moveTo(bx, groundY);
    ctx.lineTo(bx, groundY - 110 - lift);
    ctx.stroke();
  }
  // neon seal
  glow(ctx, P.neonRed, 8);
  ctx.strokeStyle = `rgba(255,34,68,${0.7 + 0.2 * Math.sin(t * 3)})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 44, groundY - 110 - lift, 88, 110 + lift);
  noGlow(ctx);
  ctx.restore();
}

/** Bluntborg's signal beacon - the goal pylon of a stage. */
export function drawBeacon(ctx, b, t) {
  const { x, groundY } = b;
  const grad = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
  grad.addColorStop(0, '#565e6c');
  grad.addColorStop(0.5, P.silver);
  grad.addColorStop(1, '#454c5a');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 4, groundY - 120, 8, 120);
  ctx.fillStyle = P.silverDark;
  rr(ctx, x - 16, groundY - 8, 32, 8, 2);
  ctx.fill();
  // pulsing signal rings
  for (let i = 0; i < 3; i++) {
    const k = ((t * 0.8) + i / 3) % 1;
    ctx.strokeStyle = `rgba(255,84,112,${0.6 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, groundY - 124, 6 + k * 40, 0, Math.PI * 2);
    ctx.stroke();
  }
  glow(ctx, P.neonRedBright, 16);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(x, groundY - 124, 7, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x, groundY - 124, 3, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- the chili dog crew ----------

/** Chili dog: bun + sausage + glowing chili. biteK 0..1 eaten from the right. */
export function drawChiliDog(ctx, x, y, scale, biteK) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const len = 26 * (1 - biteK * 0.55);
  ctx.fillStyle = '#d8cbb0';
  rr(ctx, -len / 2 - 3, -6, len + 6, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#b0563c';
  rr(ctx, -len / 2, -8, len, 8, 4);
  ctx.fill();
  glow(ctx, P.neonRed, 6);
  ctx.fillStyle = 'rgba(255,34,68,0.85)';
  rr(ctx, -len / 2 + 1, -9, len - 2, 4, 2);
  ctx.fill();
  noGlow(ctx);
  if (biteK > 0.05) {
    // bitten end
    ctx.fillStyle = '#0c0a14';
    ctx.beginPath();
    ctx.moveTo(len / 2 - 2, -9);
    ctx.lineTo(len / 2 + 3, -6);
    ctx.lineTo(len / 2 - 1, -3);
    ctx.lineTo(len / 2 + 3, 0);
    ctx.lineTo(len / 2 - 2, 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * A stylized robot girl from the chili dog crew: slim waist, chest plates,
 * ponytail antenna, lashes, and a chili dog in hand.
 * g: {x, y, w, h, accent, phase, dance, bite (0..1 arm raise), dogK (0..0.5 eaten)}
 */
export function drawRobotGirl(ctx, g, t) {
  const { x, y, w, h } = g;
  const accent = P[g.accent] || P.neonRedBright;
  const phase = g.phase || 0;
  ctx.save();
  ctx.translate(x + w / 2, y + h);
  const dance = g.dance || 0;
  ctx.translate(0, dance > 0 ? Math.abs(Math.sin(t * 5 + phase)) * -8 * dance : Math.sin(t * 2 + phase) * 1.5);
  ctx.rotate(dance > 0 ? Math.sin(t * 5 + phase) * 0.08 * dance : 0);
  ctx.scale(g.facing || 1, 1);
  ctx.translate(-w / 2, -h);

  // slim legs + accent heels
  ctx.fillStyle = '#3f4654';
  rr(ctx, w / 2 - 9, h - 18, 7, 18, 3); ctx.fill();
  rr(ctx, w / 2 + 2, h - 18, 7, 18, 3); ctx.fill();
  ctx.fillStyle = accent;
  rr(ctx, w / 2 - 10, h - 4, 9, 4, 2); ctx.fill();
  rr(ctx, w / 2 + 1, h - 4, 9, 4, 2); ctx.fill();

  // hip plate (wider than the waist for the hourglass read)
  ctx.fillStyle = '#565e6c';
  rr(ctx, 6, h - 26, w - 12, 11, 5); ctx.fill();

  // torso: narrow waist
  const tGrad = ctx.createLinearGradient(0, 18, 0, h - 24);
  tGrad.addColorStop(0, P.silverMatteTop);
  tGrad.addColorStop(1, P.silverMatteBot);
  ctx.fillStyle = tGrad;
  rr(ctx, 11, 18, w - 22, h - 42, 7); ctx.fill();

  // chest plates with accent cores (curvy silhouette, goofy-cartoon)
  ctx.fillStyle = '#828a98';
  ctx.beginPath(); ctx.arc(w / 2 - 7.5, 27, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(w / 2 + 7.5, 27, 7.5, 0, Math.PI * 2); ctx.fill();
  glow(ctx, accent, 5);
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(w / 2 - 7.5, 27, 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(w / 2 + 7.5, 27, 2.8, 0, Math.PI * 2); ctx.fill();
  noGlow(ctx);

  // head: visor, lashes, ponytail antenna
  const hGrad = ctx.createLinearGradient(0, 0, 0, 18);
  hGrad.addColorStop(0, '#828a98');
  hGrad.addColorStop(1, '#5a6270');
  ctx.fillStyle = hGrad;
  rr(ctx, 9, 0, w - 18, 18, 7); ctx.fill();
  ctx.fillStyle = '#0c0a14';
  rr(ctx, 12, 4, w - 24, 10, 5); ctx.fill();
  glow(ctx, accent, 8);
  ctx.fillStyle = accent;
  rr(ctx, 15, 6, 6, 5, 2); ctx.fill();
  rr(ctx, w - 21, 6, 6, 5, 2); ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(15, 5); ctx.lineTo(13, 3);
  ctx.moveTo(w - 15, 5); ctx.lineTo(w - 13, 3);
  ctx.stroke();
  ctx.strokeStyle = P.silverMid;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 2);
  ctx.quadraticCurveTo(w / 2 - 16, -6, w / 2 - 14 + Math.sin(t * 3 + phase) * 2, -12);
  ctx.stroke();
  glow(ctx, accent, 8);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(w / 2 - 14 + Math.sin(t * 3 + phase) * 2, -13, 3, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);

  // arm holding the chili dog, raised while biting
  const bite = g.bite || 0;
  ctx.save();
  ctx.translate(w - 8, 22);
  ctx.rotate(-0.4 - bite * 0.9);
  ctx.fillStyle = '#565e6c';
  rr(ctx, -3, 0, 6, 14, 3); ctx.fill();
  drawChiliDog(ctx, 0, 16, 0.9, g.dogK || 0);
  ctx.restore();

  ctx.restore();
}

/** Screen-space disco glow sweep for the finale (additive). */
export function drawDisco(ctx, t, intensity) {
  if (intensity <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const colors = [P.neonRed, P.mint, P.ember, P.neonRedBright];
  for (let i = 0; i < 4; i++) {
    const a = t * 0.7 + (i * Math.PI) / 2;
    const x = VIEW.width / 2 + Math.cos(a) * VIEW.width * 0.33;
    const y = VIEW.height * 0.32 + Math.sin(a * 1.3) * VIEW.height * 0.14;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, 240);
    grad.addColorStop(0, rgba(colors[i], 0.22 * intensity));
    grad.addColorStop(1, rgba(colors[i], 0));
    ctx.fillStyle = grad;
    ctx.fillRect(x - 240, y - 240, 480, 480);
  }
  ctx.restore();
}
