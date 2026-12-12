// Procedural art: every visual in the game is drawn with canvas vectors.
// Theme: deep neon red + shiny matte silver, futuristic robotic atmosphere.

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
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#07060c');
    sky.addColorStop(0.65, '#120a16');
    sky.addColorStop(1, '#1c0e1a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, TILE_W, VIEW.height);
    // stars
    for (let i = 0; i < 130; i++) {
      const x = rnd() * TILE_W, y = rnd() * VIEW.height * 0.55;
      const a = 0.15 + rnd() * 0.5;
      ctx.fillStyle = `rgba(223,227,234,${a})`;
      ctx.fillRect(x, y, rnd() < 0.15 ? 2 : 1, rnd() < 0.15 ? 2 : 1);
    }
    // horizon glow
    const hg = ctx.createLinearGradient(0, VIEW.height * 0.55, 0, VIEW.height * 0.8);
    hg.addColorStop(0, 'rgba(255,34,68,0)');
    hg.addColorStop(1, 'rgba(255,34,68,0.10)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, VIEW.height * 0.55, TILE_W, VIEW.height * 0.25);
    // distant megatowers
    let x = -40;
    while (x < TILE_W + 40) {
      const w = 50 + rnd() * 110;
      const h = 120 + rnd() * 260;
      const top = VIEW.height * 0.78 - h;
      ctx.fillStyle = '#140f1c';
      ctx.fillRect(x, top, w, h + 40);
      // sparse lit windows
      for (let wy = top + 12; wy < VIEW.height * 0.78 - 10; wy += 16) {
        for (let wx = x + 8; wx < x + w - 8; wx += 14) {
          const r = rnd();
          if (r < 0.06) {
            ctx.fillStyle = r < 0.015 ? 'rgba(255,34,68,0.55)' : 'rgba(154,162,176,0.28)';
            ctx.fillRect(wx, wy, 4, 6);
          }
        }
      }
      // antenna
      if (rnd() < 0.4) {
        ctx.strokeStyle = '#221a2c';
        ctx.beginPath();
        ctx.moveTo(x + w / 2, top);
        ctx.lineTo(x + w / 2, top - 24 - rnd() * 30);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,34,68,0.7)';
        ctx.fillRect(x + w / 2 - 1.5, top - 26 - rnd() * 28, 3, 3);
      }
      x += w + 14 + rnd() * 60;
    }
  });
}

function buildMidTile() {
  return makeTile((ctx) => {
    const rnd = mulberry32(4242);
    let x = -60;
    while (x < TILE_W + 60) {
      const w = 90 + rnd() * 160;
      const h = 180 + rnd() * 300;
      const top = VIEW.height * 0.84 - h;
      // building body
      const grad = ctx.createLinearGradient(0, top, 0, top + h);
      grad.addColorStop(0, '#1e1526');
      grad.addColorStop(1, '#160f1d');
      ctx.fillStyle = grad;
      ctx.fillRect(x, top, w, h + 60);
      // edge highlight
      ctx.fillStyle = 'rgba(154,162,176,0.10)';
      ctx.fillRect(x, top, 2, h);
      // window grid
      for (let wy = top + 14; wy < top + h - 8; wy += 20) {
        for (let wx = x + 10; wx < x + w - 10; wx += 18) {
          const r = rnd();
          if (r < 0.22) {
            ctx.fillStyle = r < 0.04 ? 'rgba(255,34,68,0.5)' : 'rgba(154,162,176,0.16)';
            ctx.fillRect(wx, wy, 7, 9);
          }
        }
      }
      // neon signs
      if (rnd() < 0.55) {
        const sy = top + 20 + rnd() * (h * 0.5);
        const sw = 10 + rnd() * 16, sh = 40 + rnd() * 70;
        glow(ctx, P.neonRed, 14);
        ctx.fillStyle = 'rgba(255,34,68,0.75)';
        ctx.fillRect(x + w - sw - 8, sy, sw, sh);
        noGlow(ctx);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(x + w - sw - 8 + sw / 2 - 1, sy + 4, 2, sh - 8);
      }
      if (rnd() < 0.35) {
        const sy = top + h * 0.3 + rnd() * h * 0.4;
        glow(ctx, P.ember, 10);
        ctx.fillStyle = 'rgba(255,122,60,0.6)';
        ctx.fillRect(x + 6, sy, 26 + rnd() * 30, 6);
        noGlow(ctx);
      }
      x += w + 20 + rnd() * 70;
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
  // slow pulsing horizon haze
  const pulse = 0.05 + 0.03 * Math.sin(t * 0.7);
  const hg = ctx.createLinearGradient(0, VIEW.height * 0.6, 0, VIEW.height);
  hg.addColorStop(0, 'rgba(255,34,68,0)');
  hg.addColorStop(1, `rgba(255,34,68,${pulse})`);
  ctx.fillStyle = hg;
  ctx.fillRect(0, VIEW.height * 0.6, VIEW.width, VIEW.height * 0.4);
}

/** Faint vertical grid lines in world space (drawn inside the camera transform). */
export function drawWorldGrid(ctx, camX, levelW) {
  const spacing = 160;
  const startX = Math.floor(camX / spacing) * spacing;
  ctx.strokeStyle = 'rgba(255,34,68,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x < camX + VIEW.width + spacing; x += spacing) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW.height);
  }
  ctx.stroke();
}

// ---------- level pieces ----------

export function drawSolid(ctx, s, t) {
  const { x, y, w, h } = s;
  // matte silver body
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, P.silverMatteTop);
  grad.addColorStop(0.12, '#5d6472');
  grad.addColorStop(1, P.silverMatteBot);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // neon top edge
  glow(ctx, P.neonRed, 10);
  ctx.fillStyle = P.neonRed;
  ctx.fillRect(x, y, w, 3);
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(x, y, w, 1);
  // rivets + seams
  ctx.fillStyle = 'rgba(10,8,18,0.35)';
  for (let rx = x + 24; rx < x + w - 12; rx += 48) {
    ctx.beginPath();
    ctx.arc(rx, y + 10, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(10,8,18,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let sx = x + 96; sx < x + w; sx += 96) {
    ctx.moveTo(sx, y + 4);
    ctx.lineTo(sx, y + h);
  }
  ctx.stroke();
  // hover thrusters under floating platforms
  if (s.type === 'platform' || s.type === 'moving') {
    const flick = 0.6 + 0.4 * Math.sin(t * 9 + x);
    for (let tx = x + 10; tx < x + w - 8; tx += Math.max(24, w / 3)) {
      const tw = Math.min(14, x + w - 4 - tx);
      if (tw <= 0) continue;
      const tg = ctx.createLinearGradient(0, y + h, 0, y + h + 10);
      tg.addColorStop(0, `rgba(255,122,60,${0.5 * flick})`);
      tg.addColorStop(1, 'rgba(255,122,60,0)');
      ctx.fillStyle = tg;
      ctx.fillRect(tx, y + h, tw, 10);
    }
    if (s.type === 'moving') {
      glow(ctx, P.neonRedBright, 8);
      ctx.strokeStyle = `rgba(255,84,112,${0.5 + 0.3 * Math.sin(t * 4)})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      noGlow(ctx);
    }
  }
}

export function drawSpike(ctx, hz) {
  const { x, y, w, h } = hz;
  ctx.fillStyle = '#20141c';
  ctx.fillRect(x, y + h - 5, w, 5);
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.silverMid;
  const n = Math.max(1, Math.round(w / 18));
  const sw = w / n;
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
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(255,122,60,0.9)');
  grad.addColorStop(0.35, 'rgba(255,34,68,0.75)');
  grad.addColorStop(1, 'rgba(126,15,42,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // wavy surface
  glow(ctx, P.ember, 14);
  ctx.strokeStyle = 'rgba(255,190,120,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let px = 0; px <= w; px += 6) {
    const py = y + 3 + Math.sin(px * 0.06 + t * 3.2) * 3 + Math.sin(px * 0.11 - t * 2.1) * 2;
    if (px === 0) ctx.moveTo(x + px, py);
    else ctx.lineTo(x + px, py);
  }
  ctx.stroke();
  noGlow(ctx);
  // rising bubbles (deterministic)
  const rnd = mulberry32(Math.floor(x));
  for (let i = 0; i < 7; i++) {
    const bx = x + rnd() * w;
    const speed = 26 + rnd() * 30;
    const phase = (t * speed + rnd() * 200) % (h + 40);
    const by = y + h - phase;
    if (by < y) continue;
    const a = Math.max(0, 0.5 - phase / (h + 40));
    ctx.fillStyle = `rgba(255,170,110,${a})`;
    ctx.beginPath();
    ctx.arc(bx, by, 2 + rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawLaser(ctx, hz, t) {
  const { x, y, h, phase = 0, period = 2.4, onTime = 1.1 } = hz;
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
  // base
  ctx.fillStyle = P.silverDark;
  rr(ctx, x - 14, y - 8, 28, 8, 2); ctx.fill();
  // pole
  const grad = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
  grad.addColorStop(0, '#6a7280');
  grad.addColorStop(0.5, P.silver);
  grad.addColorStop(1, '#565e6c');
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

/**
 * Bongdroid - the player. Stoned: half-lidded eyes, lazy wobble, smoke trail.
 * p: {x, y, w, h, facing, vx, onGround, runPhase, hurtTimer, invulnTimer, blink}
 */
export function drawBongdroid(ctx, p, t) {
  const { x, y, w, h } = p;
  const cx = x + w / 2;
  ctx.save();

  // blink / invulnerability flicker
  if (p.invulnTimer > 0 && Math.sin(t * 26) < -0.2) ctx.globalAlpha = 0.35;

  // stoned wobble
  const moving = Math.abs(p.vx) > 20;
  const wobble = moving
    ? 0.05 + Math.sin(p.runPhase) * 0.045
    : Math.sin(t * 1.7) * 0.04 + Math.sin(t * 0.9) * 0.02;
  const bob = moving ? Math.abs(Math.sin(p.runPhase)) * -2.5 : Math.sin(t * 1.7) * 1.2;

  ctx.translate(cx, y + h);
  ctx.rotate(wobble * p.facing);
  ctx.translate(0, bob);
  ctx.scale(p.facing, 1);
  ctx.translate(-w / 2, -h);

  const legPhase = p.runPhase;
  const inAir = !p.onGround;

  // --- legs ---
  const legY = h - 16;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    let lx = w / 2 + side * 8 - 5;
    let lift = 0;
    if (moving && !inAir) {
      const ph = legPhase + (i === 0 ? 0 : Math.PI);
      lx += Math.sin(ph) * 5;
      lift = Math.max(0, Math.sin(ph + Math.PI / 2)) * 3;
    } else if (inAir) {
      lx += side * 3;
      lift = 4;
    }
    ctx.fillStyle = i === 0 ? '#3f4654' : P.silverDark;
    rr(ctx, lx, legY - lift, 10, 16, 3);
    ctx.fill();
    // knee light
    ctx.fillStyle = `rgba(255,34,68,${0.5 + 0.3 * Math.sin(t * 3 + i)})`;
    ctx.fillRect(lx + 3, legY + 5 - lift, 4, 2);
    // foot
    ctx.fillStyle = '#2c313c';
    rr(ctx, lx - 2, h - 4 - lift, 14, 4, 2);
    ctx.fill();
  }

  // --- backpack vaporizer (his lighter-ever-present) ---
  ctx.fillStyle = '#3a4150';
  rr(ctx, 1, 24, 9, 20, 3);
  ctx.fill();
  glow(ctx, P.neonRed, 6);
  ctx.fillStyle = P.neonRed;
  ctx.fillRect(3, 27, 3, 12);
  noGlow(ctx);
  // tube up to the head vent
  ctx.strokeStyle = '#565e6c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(6, 24);
  ctx.quadraticCurveTo(4, 12, 12, 6);
  ctx.stroke();

  // --- torso ---
  const tGrad = ctx.createLinearGradient(0, 20, 0, 44);
  tGrad.addColorStop(0, P.silverMatteTop);
  tGrad.addColorStop(1, P.silverMatteBot);
  ctx.fillStyle = tGrad;
  rr(ctx, 6, 20, w - 12, 24, 6);
  ctx.fill();
  // panel lines
  ctx.strokeStyle = 'rgba(10,8,18,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(9, 30); ctx.lineTo(w - 9, 30);
  ctx.moveTo(9, 37); ctx.lineTo(w - 9, 37);
  ctx.stroke();
  // chest core
  const corePulse = 0.65 + 0.35 * Math.sin(t * 2.6);
  glow(ctx, P.neonRed, 10 * corePulse);
  ctx.fillStyle = P.neonRed;
  ctx.beginPath();
  ctx.arc(w / 2 + 4, 33.5, 4, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(w / 2 + 4, 33.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // --- arm (swings opposite the legs) ---
  let armSwing = 0;
  if (moving && !inAir) armSwing = Math.sin(legPhase + Math.PI) * 0.5;
  else if (inAir) armSwing = -0.9;
  ctx.save();
  ctx.translate(w - 8, 24);
  ctx.rotate(armSwing);
  ctx.fillStyle = '#565e6c';
  rr(ctx, -3.5, 0, 7, 16, 3.5);
  ctx.fill();
  ctx.fillStyle = P.silverDark;
  rr(ctx, -3.5, 12, 7, 6, 3);
  ctx.fill();
  ctx.restore();

  // --- head ---
  const headTilt = Math.sin(t * 1.3) * 0.05 + (moving ? 0.06 : 0);
  ctx.save();
  ctx.translate(w / 2 - 2, 20);
  ctx.rotate(headTilt);
  ctx.translate(-(w / 2 - 2), -20);
  const hGrad = ctx.createLinearGradient(0, 0, 0, 20);
  hGrad.addColorStop(0, '#828a98');
  hGrad.addColorStop(1, '#5a6270');
  ctx.fillStyle = hGrad;
  rr(ctx, 6, 0, w - 14, 20, 7);
  ctx.fill();
  // visor
  ctx.fillStyle = '#0c0a14';
  rr(ctx, 9, 4, w - 20, 12, 5);
  ctx.fill();
  // eyes: half-lidded and glowy (very stoned)
  const eyeY = 8;
  const blink = p.blink > 0;
  const lidClose = blink ? 1 : 0.45; // sleepy lids normally half closed
  for (let i = 0; i < 2; i++) {
    const ex = 13 + i * 11;
    glow(ctx, P.neonRed, 8);
    ctx.fillStyle = P.neonRedBright;
    rr(ctx, ex, eyeY, 7, 5, 2);
    ctx.fill();
    noGlow(ctx);
    // eyelid
    ctx.fillStyle = '#6a7280';
    ctx.fillRect(ex - 1, eyeY - 1, 9, 6 * lidClose + 1);
  }
  // mouth grill
  ctx.strokeStyle = 'rgba(10,8,18,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    ctx.moveTo(w / 2 - 4 + i * 4, 17.5);
    ctx.lineTo(w / 2 - 4 + i * 4, 19.5);
  }
  ctx.stroke();
  // antenna with pulsing tip + smoke vent
  ctx.strokeStyle = P.silverMid;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2 + 4, 0);
  ctx.quadraticCurveTo(w / 2 + 7, -8, w / 2 + 5 + Math.sin(t * 2) * 2, -13);
  ctx.stroke();
  glow(ctx, P.neonRed, 10);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(w / 2 + 5 + Math.sin(t * 2) * 2, -14, 3, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();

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

/** Sweeper: small ground-patrolling bot with a scanning eye. */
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
  // wheels
  ctx.fillStyle = '#232833';
  for (const wx of [x + 8, x + w - 8]) {
    ctx.beginPath();
    ctx.arc(wx, y + h - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#4a5160';
  ctx.lineWidth = 1.5;
  const spin = t * 6 * dir;
  for (const wx of [x + 8, x + w - 8]) {
    ctx.beginPath();
    ctx.moveTo(wx - Math.cos(spin) * 4, y + h - 4 - Math.sin(spin) * 4);
    ctx.lineTo(wx + Math.cos(spin) * 4, y + h - 4 + Math.sin(spin) * 4);
    ctx.stroke();
  }
  // body
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#79808e');
  grad.addColorStop(1, '#454c5a');
  ctx.fillStyle = grad;
  rr(ctx, x + 2, y + 2, w - 4, h - 8, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,18,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // scanner eye
  const eyeX = x + w / 2 + Math.sin(t * 2.5 + x) * (w * 0.22);
  glow(ctx, P.neonRed, 10);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(eyeX, y + h / 2 - 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(eyeX, y + h / 2 - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // scan beam
  ctx.fillStyle = `rgba(255,34,68,${0.12 + 0.08 * Math.sin(t * 5)})`;
  ctx.beginPath();
  ctx.moveTo(eyeX, y + h / 2 - 2);
  ctx.lineTo(eyeX + dir * 26, y + h + 6);
  ctx.lineTo(eyeX + dir * 10, y + h + 6);
  ctx.closePath();
  ctx.fill();
  // antenna
  ctx.strokeStyle = P.silverMid;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 2);
  ctx.lineTo(x + w / 2, y - 6);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,84,112,${0.5 + 0.5 * Math.sin(t * 7)})`;
  ctx.beginPath();
  ctx.arc(x + w / 2, y - 7, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Drone: hovering bot with a thruster glow and bobbing scan cone. */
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
  // scan cone
  ctx.fillStyle = `rgba(255,34,68,${0.10 + 0.06 * Math.sin(t * 4 + x)})`;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 4, y + h - 4);
  ctx.lineTo(x + w / 2 + 4, y + h - 4);
  ctx.lineTo(x + w / 2 + 14, y + h + 34);
  ctx.lineTo(x + w / 2 - 14, y + h + 34);
  ctx.closePath();
  ctx.fill();
  // dome body
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#828a98');
  grad.addColorStop(1, '#454c5a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, Math.PI, 0);
  ctx.fill();
  rr(ctx, x + 2, y + h / 2 - 2, w - 4, h / 2, 4);
  ctx.fill();
  // eye band
  glow(ctx, P.neonRed, 9);
  ctx.fillStyle = P.neonRedBright;
  const eyeX = x + w / 2 + Math.sin(t * 3 + x) * 4;
  rr(ctx, eyeX - 6, y + h / 2 - 1, 12, 4, 2);
  ctx.fill();
  noGlow(ctx);
  // thruster glow
  const flick = 0.6 + 0.4 * Math.sin(t * 11 + x);
  const tg = ctx.createLinearGradient(0, y + h, 0, y + h + 12);
  tg.addColorStop(0, `rgba(255,122,60,${0.55 * flick})`);
  tg.addColorStop(1, 'rgba(255,122,60,0)');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 7, y + h - 2);
  ctx.lineTo(x + w / 2 + 7, y + h - 2);
  ctx.lineTo(x + w / 2, y + h + 12);
  ctx.closePath();
  ctx.fill();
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

export function drawPlazaArch(ctx, x, groundY, t) {
  ctx.save();
  // two pillars
  for (const px of [x - 90, x + 90]) {
    const grad = ctx.createLinearGradient(px - 8, 0, px + 8, 0);
    grad.addColorStop(0, '#565e6c');
    grad.addColorStop(0.5, P.silver);
    grad.addColorStop(1, '#454c5a');
    ctx.fillStyle = grad;
    ctx.fillRect(px - 8, groundY - 150, 16, 150);
    glow(ctx, P.neonRed, 10);
    ctx.fillStyle = P.neonRed;
    ctx.fillRect(px - 2, groundY - 146, 4, 142);
    noGlow(ctx);
    ctx.fillStyle = P.silverDark;
    rr(ctx, px - 14, groundY - 8, 28, 8, 2);
    ctx.fill();
  }
  // top bar
  ctx.fillStyle = '#3a4150';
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
  ctx.fillText('REUNION PLAZA', x, groundY - 152);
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
