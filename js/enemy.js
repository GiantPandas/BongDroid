// The gross sewer critters Bongdroid has to get past, plus the boss:
//   sweeper - giant cockroach skittering a ground patrol  (stomp or zap)
//   spiker  - roach wearing chitin quills                 (ZAP ONLY - stomping hurts!)
//   drone   - sewer bat flapping + echolocating           (stomp or zap)
//   hopbot  - mutant toad hopping toward you              (stomp or zap)
//   sentry  - pipe rat spitting gunk orbs from a drain    (stomp or zap)
//   boss    - OVERSEER PRIME, the mutant rat tyrant       (zap only)

import { PHYSICS as PH } from './config.js';
import { BOSS } from './config.js';
import { moveAndCollide } from './physics.js';

export class Enemy {
  constructor(spec) {
    this.type = spec.type;
    this.x = spec.x;
    this.y = spec.y;
    this.w = spec.w;
    this.h = spec.h;
    this.baseY = spec.baseY ?? spec.y;
    this.speed = spec.speed ?? 0;
    this.min = spec.min ?? spec.minX ?? spec.x;
    this.max = spec.max ?? spec.maxX ?? spec.x;
    this.amp = spec.amp ?? 0;
    this.spiky = !!spec.spiky;
    this.dir = 1;
    this.dead = false;
    this.deadTimer = 0;
    this.spawnX = spec.x;
    this.spawnY = spec.y;

    // hopbot
    this.vy = 0;
    this.onGround = false;
    this.hopTimer = 0.6;

    // sentry
    this.fireTimer = 1.2;
    this.range = spec.range ?? 520;
    this.fireCooldown = spec.fireCooldown ?? 1.7;

    // boss
    this.hp = spec.hp ?? BOSS.hp;
    this.maxHp = this.hp;
    this.flashTimer = 0;
    this.attackTimer = 1.5;
    this.attack = 'idle';       // idle | charge | volley
    this.attackTimer2 = 0;
    this.chargeDir = 1;
  }

  reset() {
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.dead = false;
    this.deadTimer = 0;
    this.dir = 1;
    this.vy = 0;
    this.hopTimer = 0.6;
    this.fireTimer = 1.2;
    this.hp = this.maxHp;
    this.flashTimer = 0;
    this.attackTimer = 1.5;
    this.attack = 'idle';
  }

  /**
   * @param {number} dt
   * @param {number} t        global clock
   * @param {object} ctx      { player, solids, hooks } hooks: { audio, particles, spawnOrb }
   */
  update(dt, t, ctx) {
    if (this.dead) {
      this.deadTimer += dt;
      return;
    }
    if (this.flashTimer > 0) this.flashTimer -= dt;

    switch (this.type) {
      case 'sweeper':
      case 'spiker': {
        this.x += this.dir * this.speed * dt;
        if (this.x <= this.min) { this.x = this.min; this.dir = 1; }
        else if (this.x + this.w >= this.max + this.w) { this.x = this.max; this.dir = -1; }
        break;
      }
      case 'drone': {
        this.x += this.dir * this.speed * 55 * dt;
        if (this.x <= this.min) { this.x = this.min; this.dir = 1; }
        else if (this.x + this.w >= this.max + this.w) { this.x = this.max; this.dir = -1; }
        this.y = this.baseY + Math.sin(t * this.speed * 2) * this.amp;
        break;
      }
      case 'hopbot': {
        this.hopTimer -= dt;
        const p = ctx.player;
        const near = p && Math.abs((p.x + p.w / 2) - (this.x + this.w / 2)) < 340 && Math.abs(p.y - this.y) < 160;
        if (this.onGround && this.hopTimer <= 0) {
          this.hopTimer = near ? 0.9 : 1.5;
          this.vy = -560;
          if (near) this.dir = (p.x + p.w / 2) > (this.x + this.w / 2) ? 1 : -1;
          ctx.hooks.audio.play('jump');
        }
        this.vy += PH.gravity * dt;
        if (this.vy > PH.maxFallSpeed) this.vy = PH.maxFallSpeed;
        const body = {
          x: this.x, y: this.y, w: this.w, h: this.h,
          vx: this.dir * 150, vy: this.vy,
          onGround: false, groundSolid: null,
        };
        moveAndCollide(body, dt, ctx.solids);
        this.x = body.x;
        this.y = body.y;
        this.vy = body.vy;
        this.onGround = body.onGround;
        break;
      }
      case 'sentry': {
        this.fireTimer -= dt;
        const p = ctx.player;
        if (p && this.fireTimer <= 0) {
          const dx = (p.x + p.w / 2) - (this.x + this.w / 2);
          const dy = (p.y + p.h / 2) - (this.y + this.h / 2);
          this.dir = dx >= 0 ? 1 : -1;
          const dist = Math.hypot(dx, dy);
          if (dist < this.range && Math.abs(dy) < 260) {
            this.fireTimer = this.fireCooldown;
            const sp = BOSS.orbSpeed;
            ctx.hooks.spawnOrb(this.x + this.w / 2 + this.dir * 16, this.y + 8, (dx / dist) * sp, (dy / dist) * sp);
            ctx.hooks.audio.play('blaster');
          } else {
            this.fireTimer = 0.3;
          }
        }
        break;
      }
      case 'boss': {
        this._updateBoss(dt, t, ctx);
        break;
      }
      default: break;
    }
  }

  _updateBoss(dt, t, ctx) {
    const p = ctx.player;
    this.attackTimer -= dt;

    if (this.attack === 'idle') {
      // slowly face / drift toward the player
      if (p) {
        const cx = this.x + this.w / 2;
        const px = p.x + p.w / 2;
        this.chargeDir = px > cx ? 1 : -1;
        this.x += this.chargeDir * 40 * dt;
      }
      this.x = Math.max(this.min, Math.min(this.max - this.w, this.x));
      if (this.attackTimer <= 0) {
        // alternate charge / volley, faster at low hp
        const fast = this.hp <= this.maxHp / 2;
        this.attack = Math.random() < 0.5 ? 'charge' : 'volley';
        this.attackTimer2 = this.attack === 'charge' ? 1.1 : 0.5;
        if (this.attack === 'volley') this._volley(ctx);
        this.attackTimer = fast ? BOSS.idleCooldown * 0.6 : BOSS.idleCooldown;
      }
    } else if (this.attack === 'charge') {
      const body = {
        x: this.x, y: this.y, w: this.w, h: this.h,
        vx: this.chargeDir * BOSS.chargeSpeed, vy: 0,
        onGround: false, groundSolid: null,
      };
      moveAndCollide(body, dt, ctx.solids);
      this.x = body.x;
      this.y = body.y;
      this.attackTimer2 -= dt;
      if (this.attackTimer2 <= 0) this.attack = 'idle';
    } else if (this.attack === 'volley') {
      this.attackTimer2 -= dt;
      if (this.attackTimer2 <= 0) this.attack = 'idle';
    }
  }

  _volley(ctx) {
    const p = ctx.player;
    if (!p) return;
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h * 0.4;
    const dx = (p.x + p.w / 2) - cx;
    const dy = (p.y + p.h / 2) - cy;
    const base = Math.atan2(dy, dx);
    for (let i = 0; i < BOSS.volleyShots; i++) {
      const a = base + (i - (BOSS.volleyShots - 1) / 2) * 0.28;
      ctx.hooks.spawnOrb(cx, cy, Math.cos(a) * BOSS.orbSpeed, Math.sin(a) * BOSS.orbSpeed);
    }
    ctx.hooks.audio.play('blaster');
  }

  /** Blaster hit. Returns true if this brought the boss down. */
  hit() {
    this.hp--;
    this.flashTimer = 0.25;
    if (this.type === 'boss' && this.hp <= 0) {
      this.dead = true;
      this.deadTimer = 0;
      return true;
    }
    return false;
  }

  /** True when the player is falling onto this enemy's top half. */
  isStompableFrom(body) {
    if (this.type === 'boss') return false;   // armored plating - no stomping
    if (this.spiky) return false;             // spiked crown - stomping hurts
    return body.vy > 60 && (body.y + body.h) - body.vy * (1 / 60) <= this.y + this.h * 0.55;
  }
}
