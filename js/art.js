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

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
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
  // spiked crown - stomping this one hurts, blaster it instead
  if (e.spiky) {
    glow(ctx, P.neonRed, 6);
    ctx.fillStyle = P.silver;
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

export function drawPlazaArch(ctx, x, groundY, t, label = 'REUNION PLAZA') {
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

/** Enemy plasma orb (sentry / boss fire). */
export function drawOrb(ctx, o, t) {
  const pulse = 1 + 0.15 * Math.sin(t * 12 + o.x);
  const r = (o.r || 7) * pulse;
  const grad = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r * 2.2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(255,122,60,0.9)');
  grad.addColorStop(1, 'rgba(255,34,68,0)');
  glow(ctx, P.ember, 14);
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

// ---------- new droids ----------

/** Sentry: fixed turret that tracks and fires plasma orbs. */
export function drawSentry(ctx, e, t) {
  const { x, y, w, h } = e;
  const headH = h - 10;
  // base
  ctx.fillStyle = P.silverDark;
  rr(ctx, x - 4, y + h - 10, w + 8, 10, 3);
  ctx.fill();
  ctx.fillStyle = '#2c313c';
  rr(ctx, x + 2, y + h - 6, w - 4, 6, 2);
  ctx.fill();
  // turret head
  const grad = ctx.createLinearGradient(0, y, 0, y + headH);
  grad.addColorStop(0, '#79808e');
  grad.addColorStop(1, '#454c5a');
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, headH, 6);
  ctx.fill();
  // barrel
  const dir = e.dir >= 0 ? 1 : -1;
  ctx.fillStyle = '#3a4150';
  const bx = dir > 0 ? x + w : x - 10;
  rr(ctx, bx, y + headH / 2 - 3, 10, 6, 2);
  ctx.fill();
  // aiming eye
  const eyeX = x + w / 2 + dir * 5;
  glow(ctx, P.neonRed, 10);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(eyeX, y + headH / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(eyeX, y + headH / 2, 2, 0, Math.PI * 2);
  ctx.fill();
  // charge glow just before firing
  if (e.fireTimer < 0.4) {
    const a = 1 - e.fireTimer / 0.4;
    glow(ctx, P.ember, 12 * a);
    ctx.fillStyle = `rgba(255,122,60,${0.7 * a})`;
    ctx.beginPath();
    ctx.arc(bx + (dir > 0 ? 10 : 0), y + headH / 2, 3 + 2 * a, 0, Math.PI * 2);
    ctx.fill();
    noGlow(ctx);
  }
}

/** Hopbot: spring-loaded little bot that hops toward you. */
export function drawHopbot(ctx, e, t) {
  const { x, y, w, h } = e;
  // spring legs
  ctx.strokeStyle = P.silverMid;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  const coils = 3;
  ctx.moveTo(x + w / 2, y + h - 1);
  for (let i = 1; i <= coils * 2; i++) {
    const cy = y + h - 1 - (i * (h * 0.4) / (coils * 2));
    ctx.lineTo(x + w / 2 + (i % 2 === 0 ? -5 : 5), cy);
  }
  ctx.stroke();
  // dome body
  const grad = ctx.createLinearGradient(0, y, 0, y + h * 0.7);
  grad.addColorStop(0, '#828a98');
  grad.addColorStop(1, '#454c5a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h * 0.35, w / 2, h * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  // eye
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.neonRedBright;
  ctx.beginPath();
  ctx.arc(x + w / 2 + (e.dir || 1) * 4, y + h * 0.32, 4, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2 + (e.dir || 1) * 4, y + h * 0.32, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- boss ----------

/** OVERSEER PRIME: the big scary robot guarding Bluntborg. */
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

  // piston legs
  ctx.fillStyle = '#3a4150';
  rr(ctx, x + 18, y + h - 40, 34, 40, 6); ctx.fill();
  rr(ctx, x + w - 52, y + h - 40, 34, 40, 6); ctx.fill();
  ctx.fillStyle = '#2c313c';
  rr(ctx, x + 12, y + h - 10, 46, 10, 3); ctx.fill();
  rr(ctx, x + w - 58, y + h - 10, 46, 10, 3); ctx.fill();

  // massive matte torso with crack lines
  const grad = ctx.createLinearGradient(0, y, 0, y + h - 36);
  grad.addColorStop(0, '#6d7482');
  grad.addColorStop(0.5, '#4a5160');
  grad.addColorStop(1, '#343a46');
  ctx.fillStyle = grad;
  rr(ctx, x + 8, y + 30, w - 16, h - 66, 10);
  ctx.fill();

  // shoulder cannons
  ctx.fillStyle = '#3a4150';
  rr(ctx, x - 6, y + 34, 26, 30, 6); ctx.fill();
  rr(ctx, x + w - 20, y + 34, 26, 30, 6); ctx.fill();
  glow(ctx, P.neonRed, 8);
  ctx.fillStyle = P.neonRed;
  ctx.fillRect(x - 2, y + 46, 18, 4);
  ctx.fillRect(x + w - 16, y + 46, 18, 4);
  noGlow(ctx);

  // cracks
  ctx.strokeStyle = 'rgba(10,8,18,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 40); ctx.lineTo(x + 46, y + 70); ctx.lineTo(x + 38, y + 100);
  ctx.moveTo(x + w - 40, y + 50); ctx.lineTo(x + w - 56, y + 84);
  ctx.stroke();

  // weak-point core, pulses faster at low hp
  const hpK = 1 - b.hp / b.maxHp;
  const corePulse = 0.6 + 0.4 * Math.sin(t * (4 + hpK * 6));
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

  // angular head with three red eyes
  const hGrad = ctx.createLinearGradient(0, y, 0, y + 32);
  hGrad.addColorStop(0, '#79808e');
  hGrad.addColorStop(1, '#4a5160');
  ctx.fillStyle = hGrad;
  rr(ctx, x + w / 2 - 34, y, 68, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#0c0a14';
  rr(ctx, x + w / 2 - 28, y + 8, 56, 16, 6);
  ctx.fill();
  glow(ctx, P.neonRed, 10);
  ctx.fillStyle = P.neonRedBright;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + w / 2 - 16 + i * 16, y + 16, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  noGlow(ctx);
  // horns
  ctx.strokeStyle = P.silverMid;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 30, y + 2); ctx.lineTo(x + w / 2 - 40, y - 14);
  ctx.moveTo(x + w / 2 + 30, y + 2); ctx.lineTo(x + w / 2 + 40, y - 14);
  ctx.stroke();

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
