// Particle system: smoke, sparks, confetti, ember bursts and floating score text.

import { PALETTE as P } from './config.js';

const MAX_PARTICLES = 420;

export class Particles {
  constructor() {
    this.list = [];
  }

  spawn(opts) {
    if (this.list.length >= MAX_PARTICLES) this.list.shift();
    this.list.push({
      x: opts.x,
      y: opts.y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      grav: opts.grav ?? 0,
      drag: opts.drag ?? 0,
      life: opts.life ?? 1,
      maxLife: opts.life ?? 1,
      size: opts.size ?? 4,
      grow: opts.grow ?? 0,
      color: opts.color ?? P.smoke,
      type: opts.type ?? 'dot', // dot | smoke | spark | confetti | text
      rot: opts.rot ?? 0,
      vrot: opts.vrot ?? 0,
      text: opts.text ?? '',
      alpha: opts.alpha ?? 1,
    });
  }

  // --- presets ---

  smokePuff(x, y, big = false) {
    this.spawn({
      x, y,
      vx: (Math.random() - 0.5) * 18 - 8,
      vy: -22 - Math.random() * 22,
      grav: -6,
      drag: 0.6,
      life: big ? 2.4 : 1.6,
      size: big ? 7 + Math.random() * 5 : 4 + Math.random() * 4,
      grow: big ? 9 : 6,
      color: P.smoke,
      type: 'smoke',
      alpha: big ? 0.30 : 0.22,
    });
  }

  sparks(x, y, n = 8, color = P.ember) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      this.spawn({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        grav: 500,
        drag: 1.2,
        life: 0.35 + Math.random() * 0.3,
        size: 1.5 + Math.random() * 2,
        color,
        type: 'spark',
      });
    }
  }

  confettiBurst(x, y, n = 24) {
    const colors = [P.neonRed, P.neonRedBright, P.silver, P.white, P.ember, P.mint];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = 180 + Math.random() * 320;
      this.spawn({
        x: x + (Math.random() - 0.5) * 30,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        grav: 420,
        drag: 0.35,
        life: 1.6 + Math.random() * 1.2,
        size: 3 + Math.random() * 4,
        color: colors[(Math.random() * colors.length) | 0],
        type: 'confetti',
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 12,
      });
    }
  }

  scoreText(x, y, text, color = P.white) {
    this.spawn({
      x, y,
      vx: 0,
      vy: -55,
      drag: 1.5,
      life: 0.9,
      size: 15,
      color,
      type: 'text',
      text,
    });
  }

  update(dt) {
    const list = this.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.vy += p.grav * dt;
      if (p.drag) {
        const d = Math.max(0, 1 - p.drag * dt);
        p.vx *= d;
        p.vy *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.grow) p.size += p.grow * dt;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const k = p.life / p.maxLife; // 1 -> 0
      switch (p.type) {
        case 'smoke': {
          ctx.globalAlpha = p.alpha * k;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'spark': {
          ctx.globalAlpha = k;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          break;
        }
        case 'confetti': {
          ctx.globalAlpha = Math.min(1, k * 2);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
          break;
        }
        case 'text': {
          ctx.globalAlpha = Math.min(1, k * 1.6);
          ctx.font = `bold ${p.size}px "Cascadia Mono", Consolas, monospace`;
          ctx.textAlign = 'center';
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
          ctx.shadowBlur = 0;
          break;
        }
        default: {
          ctx.globalAlpha = k * p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    this.list.length = 0;
  }
}
