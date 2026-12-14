// The Poop Policeman: the player character. A very stoned mound of poop with
// coyote time, jump buffering, variable jump height and a permanent stink trail.

import { PHYSICS as PH } from './config.js';
import { moveAndCollide } from './physics.js';

// murky olive-green wisp for his odor trail (instead of gray vapor)
const STINK = '#8fa05e';

export class Player {
  constructor(spawn) {
    this.w = 46;
    this.h = 60;
    this.spawn = spawn;
    this.reset(spawn);
  }

  reset(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.groundSolid = null;
    this.facing = 1;
    this.runPhase = 0;
    this.maxX = this.x;

    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpCutApplied = true;
    this.invulnTimer = 0;
    this.hurtTimer = 0;
    this.smokeTimer = 0.3;
    this.blinkTimer = 2 + Math.random() * 3;
    this.blink = 0;
    this.dead = false;

    // giggles: he gets the munchies AND the giggles
    this.giggleTimer = 5 + Math.random() * 7;
    this.giggle = 0;
    // blaster arm pose timer (set by main.js when firing)
    this.shootTimer = 0;
    // world angle of the last aimed shot (for the arm pose)
    this.aimAngle = 0;
  }

  /**
   * @param {number} dt
   * @param {object} input  unified input state
   * @param {object} level
   * @param {object} hooks  { audio, particles, camera }
   */
  update(dt, input, level, hooks) {
    const { audio, particles } = hooks;

    // timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = 0.14;
      this.blinkTimer = 2.5 + Math.random() * 3.5;
    }
    if (this.blink > 0) this.blink -= dt;

    // --- giggles: random fits of the hee-hee's ---
    if (this.giggle > 0) this.giggle -= dt;
    if (this.shootTimer > 0) this.shootTimer -= dt;
    this.giggleTimer -= dt;
    if (this.giggleTimer <= 0) {
      this.giggleTimer = 7 + Math.random() * 9;
      this.giggle = 0.9;
      audio.play('giggle');
      const idle = this.onGround && Math.abs(this.vx) < 30;
      if (idle) this.vy = -230; // happy little hop when caught standing still
      particles.scoreText(this.x + this.w / 2, this.y - 14, 'hee hee hee', '#ff5470');
      for (let i = 0; i < 4; i++) {
        particles.smokePuff(this.x + this.w / 2 + (Math.random() - 0.5) * 14, this.y + 8, false, STINK);
      }
    }

    // --- horizontal movement ---
    const dir = input.moveX;
    const accel = this.onGround ? PH.accelGround : PH.accelAir;
    if (dir !== 0) {
      this.facing = dir > 0 ? 1 : -1;
      const target = dir * PH.moveSpeed;
      if (this.vx < target) this.vx = Math.min(target, this.vx + accel * dt);
      else if (this.vx > target) this.vx = Math.max(target, this.vx - accel * dt);
    } else if (this.onGround) {
      const f = PH.friction * dt;
      if (this.vx > 0) this.vx = Math.max(0, this.vx - f);
      else this.vx = Math.min(0, this.vx + f);
    }

    // --- jumping: coyote time + input buffer + variable height ---
    if (this.onGround) this.coyoteTimer = PH.coyoteTime;
    else if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    if (input.jumpPressed) this.jumpBufferTimer = PH.jumpBufferTime;
    else if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = -PH.jumpVelocity;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.jumpCutApplied = false;
      audio.play('jump');
      // launch dust
      for (let i = 0; i < 5; i++) {
        particles.spawn({
          x: this.x + this.w / 2 + (Math.random() - 0.5) * this.w,
          y: this.y + this.h,
          vx: (Math.random() - 0.5) * 90,
          vy: -20 - Math.random() * 40,
          grav: 220,
          life: 0.35,
          size: 2 + Math.random() * 2.5,
          color: '#9aa2b0',
          type: 'spark',
        });
      }
    }
    // release early -> shorter hop (once per jump)
    if (!this.jumpCutApplied && !input.jumpHeld && this.vy < 0) {
      this.vy *= PH.jumpCutMultiplier;
      this.jumpCutApplied = true;
    }
    if (this.vy >= 0) this.jumpCutApplied = true;

    // --- gravity ---
    this.vy += PH.gravity * dt;
    if (this.vy > PH.maxFallSpeed) this.vy = PH.maxFallSpeed;

    // --- ride moving platforms ---
    if (this.onGround && this.groundSolid && this.groundSolid.type === 'moving') {
      this.x += this.groundSolid.dx || 0;
      this.y += this.groundSolid.dy || 0;
    }

    moveAndCollide(this, dt, level.solids);

    // keep inside level bounds horizontally
    if (this.x < 0) { this.x = 0; this.vx = 0; }
    if (this.x + this.w > level.width) { this.x = level.width - this.w; this.vx = 0; }

    // animation phase
    this.runPhase += Math.abs(this.vx) * dt * 0.055;
    if (this.x > this.maxX) this.maxX = this.x;

    // --- the eternal smoke trail ---
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.20 + Math.random() * 0.18;
      const ventX = this.x + this.w / 2 - this.facing * 8;
      const ventY = this.y + 2;
      particles.smokePuff(ventX, ventY, Math.random() < 0.18, STINK);
    }
  }

  /**
   * Take a hit. Returns true if the hit landed (false while invulnerable).
   * @param {number} fromX world x of the hazard for knockback direction
   */
  hurt(fromX) {
    if (this.invulnTimer > 0 || this.dead) return false;
    this.invulnTimer = PH.hurtInvulnTime;
    this.hurtTimer = 0.45;
    const dir = (this.x + this.w / 2) < fromX ? -1 : 1;
    this.vx = dir * PH.hurtKnockback;
    this.vy = -360;
    this.onGround = false;
    return true;
  }

  respawn(point) {
    this.x = point.x;
    this.y = point.y;
    this.vx = 0;
    this.vy = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 1.2;
    this.hurtTimer = 0;
    this.dead = false;
  }

  get centerX() { return this.x + this.w / 2; }
  get bottom() { return this.y + this.h; }
}
