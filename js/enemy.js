// The smaller robots Bongdroid has to get past: ground Sweepers patrolling
// platforms and hovering Drones bobbing through the air. Stompable from above.

export class Enemy {
  constructor(spec) {
    this.type = spec.type;          // 'sweeper' | 'drone'
    this.x = spec.x;
    this.y = spec.y;
    this.w = spec.w;
    this.h = spec.h;
    this.baseY = spec.baseY ?? spec.y;
    this.speed = spec.speed;
    this.min = spec.min ?? spec.minX;
    this.max = spec.max ?? spec.maxX;
    this.amp = spec.amp ?? 0;
    this.dir = 1;
    this.dead = false;
    this.deadTimer = 0;
    this.spawnX = spec.x;
    this.spawnY = spec.y;
  }

  reset() {
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.dead = false;
    this.deadTimer = 0;
    this.dir = 1;
  }

  update(dt, t) {
    if (this.dead) {
      this.deadTimer += dt;
      return;
    }
    if (this.type === 'sweeper') {
      this.x += this.dir * this.speed * dt;
      if (this.x <= this.min) { this.x = this.min; this.dir = 1; }
      else if (this.x + this.w >= this.max + this.w) { this.x = this.max; this.dir = -1; }
    } else {
      // drone: horizontal ping-pong + vertical bob
      this.x += this.dir * this.speed * 55 * dt;
      if (this.x <= this.min) { this.x = this.min; this.dir = 1; }
      else if (this.x + this.w >= this.max + this.w) { this.x = this.max; this.dir = -1; }
      this.y = this.baseY + Math.sin(t * this.speed * 2) * this.amp;
    }
  }

  /** True when the player is falling onto this enemy's top half. */
  isStompableFrom(body) {
    return body.vy > 60 && (body.y + body.h) - body.vy * (1 / 60) <= this.y + this.h * 0.55;
  }
}
