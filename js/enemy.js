// The gross sewer critters Bongdroid has to get past, plus the boss:
//   sweeper - giant cockroach skittering a ground patrol  (stomp or zap)
//   spiker  - roach wearing chitin quills                 (ZAP ONLY - stomping hurts!)
//   brute   - armored roach, 2 HP, charges when close     (ZAP TWICE - no stomping!)
//   drone   - sewer bat flapping + echolocating           (stomp or zap)
//   hopbot  - mutant toad hopping toward you              (stomp or zap)
//   leech   - hangs from the dark, drops on you, slithers (stomp or zap)
//   slug    - lobbing gunk artillery over gaps            (stomp or zap)
//   sentry  - pipe rat spitting gunk orbs from a drain    (stomp or zap)
//   boss    - OVERSEER PRIME, the mutant rat tyrant       (zap only)

import { PHYSICS as PH } from './config.js';
import { BOSS } from './config.js';
import { moveAndCollide } from './physics.js';

// gravity applied to slug gunk lobs (px/s^2) - the orbs arc like mortar fire
const SLUG_GRAV = 900;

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

    // leech: hanging -> falling -> crawling
    this.state = 'hanging';

    // slug / sentry artillery
    this.fireTimer = 1.2;
    this.range = spec.range ?? 520;
    this.fireCooldown = spec.fireCooldown ?? 1.7;

    // multi-hit critters (brute roach) - everything else dies in one hit
    this.hp = spec.hp ?? (spec.type === 'boss' ? BOSS.hp : 1);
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
    this.state = 'hanging';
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
      case 'slug': {
        // stationary gunk artillery: lobs arcing orbs over gaps and walls
        this.fireTimer -= dt;
        const p = ctx.player;
        if (p) {
          const dx = (p.x + p.w / 2) - (this.x + this.w / 2);
          this.dir = dx >= 0 ? 1 : -1;
          if (this.fireTimer <= 0) {
            const dist = Math.abs(dx);
            const dy = (p.y + p.h / 2) - (this.y + this.h / 2);
            if (dist < this.range && dy > -60 && dy < 340) {
              this.fireTimer = this.fireCooldown;
              // solve a mortar arc that arrives at the player's height in `flight`
              const flight = Math.min(1.7, Math.max(0.55, dist / 280));
              const vx = dx / flight;
              const vy = (dy - 0.5 * SLUG_GRAV * flight * flight) / flight;
              ctx.hooks.spawnOrb(this.x + this.w / 2 + this.dir * 16, this.y + 4, vx, vy, SLUG_GRAV);
              ctx.hooks.audio.play('blaster');
            } else {
              this.fireTimer = 0.3;
            }
          }
        }
        break;
      }
      case 'leech': {
        if (this.state === 'hanging') {
          // drop the instant the player passes underneath
          const p = ctx.player;
          if (p) {
            const dx = Math.abs((p.x + p.w / 2) - (this.x + this.w / 2));
            if (dx < 95 && p.y + p.h > this.y + this.h) this.state = 'falling';
          }
          break;
        }
        // falling, then slithering after landing
        const p = ctx.player;
        const vx = this.state === 'crawling' ? (this.dir || 1) * 85 : 0;
        if (this.state === 'crawling' && p) {
          this.dir = (p.x + p.w / 2) > (this.x + this.w / 2) ? 1 : -1;
        }
        this.vy += PH.gravity * dt;
        const body = {
          x: this.x, y: this.y, w: this.w, h: this.h,
          vx, vy: this.vy, onGround: false, groundSolid: null,
        };
        moveAndCollide(body, dt, ctx.solids);
        this.x = body.x;
        this.y = body.y;
        this.vy = body.vy;
        if (body.onGround) { this.state = 'crawling'; this.vy = 0; }
        break;
      }
      case 'brute': {
        // armored patrol that charges when the player gets close
        const p = ctx.player;
        let spd = this.speed;
        let chasing = false;
        if (p) {
          const dx = (p.x + p.w / 2) - (this.x + this.w / 2);
          const dy = Math.abs((p.y + p.h) - (this.y + this.h));
          if (Math.abs(dx) < 340 && dy < 90) {
            chasing = true;
            this.dir = dx >= 0 ? 1 : -1;
            spd *= 2.4;
          }
        }
        this.x += this.dir * spd * dt;
        if (this.x <= this.min) { this.x = this.min; if (!chasing) this.dir = 1; }
        else if (this.x >= this.max) { this.x = this.max; if (!chasing) this.dir = -1; }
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

  /** Blaster hit. Returns true if this brought the critter/boss down. */
  hit() {
    if (this.type === 'boss') {
      this.hp--;
      this.flashTimer = 0.25;
      if (this.hp <= 0) {
        this.dead = true;
        this.deadTimer = 0;
        return true;
      }
      return false;
    }
    // multi-hit critters (brute roach): the first zap only cracks the armor
    if (this.hp > 1) {
      this.hp--;
      this.flashTimer = 0.25;
      return false;
    }
    this.dead = true;
    this.deadTimer = 0;
    return true;
  }

  /** True when the player is falling onto this critter's top half. */
  isStompableFrom(body) {
    if (this.type === 'boss') return false;   // armored plating - no stomping
    if (this.type === 'brute') return false;  // chitin armor plates - no stomping
    if (this.spiky) return false;             // quill crown - stomping hurts
    return body.vy > 60 && (body.y + body.h) - body.vy * (1 / 60) <= this.y + this.h * 0.55;
  }
}
