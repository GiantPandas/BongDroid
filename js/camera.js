// Smooth follow camera with lookahead and screen shake.

import { VIEW } from './config.js';

export class Camera {
  constructor(levelW, levelH) {
    this.levelW = levelW;
    this.levelH = levelH;
    this.x = 0;
    this.y = 0;
    this.shakeAmount = 0;
    this._shakeX = 0;
    this._shakeY = 0;
  }

  snapTo(targetX, targetY) {
    this.x = this._clampX(targetX - VIEW.width / 2);
    this.y = this._clampY(targetY - VIEW.height * 0.58);
  }

  follow(tx, ty, vx, dt) {
    const lookahead = Math.max(-130, Math.min(130, vx * 0.28));
    const desiredX = this._clampX(tx + lookahead - VIEW.width / 2);
    const desiredY = this._clampY(ty - VIEW.height * 0.58);
    const k = 1 - Math.exp(-6 * dt);
    this.x += (desiredX - this.x) * k;
    this.y += (desiredY - this.y) * k;
  }

  shake(amount) {
    this.shakeAmount = Math.min(14, this.shakeAmount + amount);
  }

  updateShake(dt) {
    if (this.shakeAmount > 0.05) {
      this._shakeX = (Math.random() - 0.5) * 2 * this.shakeAmount;
      this._shakeY = (Math.random() - 0.5) * 2 * this.shakeAmount;
      this.shakeAmount *= Math.exp(-7 * dt);
    } else {
      this.shakeAmount = 0;
      this._shakeX = 0;
      this._shakeY = 0;
    }
  }

  _clampX(x) {
    return Math.max(0, Math.min(this.levelW - VIEW.width, x));
  }

  _clampY(y) {
    return Math.max(0, Math.min(Math.max(0, this.levelH - VIEW.height), y));
  }

  /** Apply the camera transform (call inside save/restore). */
  apply(ctx) {
    ctx.translate(-Math.round(this.x + this._shakeX), -Math.round(this.y + this._shakeY));
  }
}
