// In-game HUD (DOM overlay): score, chassis (lives), progress to Bluntborg.

import { GAME } from './config.js';

export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.scoreEl = document.getElementById('hud-score');
    this.stageEl = document.getElementById('hud-stage');
    this.livesEl = document.getElementById('hud-lives');
    this.fillEl = document.getElementById('hud-progress-fill');
    this.markEl = document.getElementById('hud-progress-mark');
    this.padEl = document.getElementById('hud-pad');
    this.muteEl = document.getElementById('hud-mute');
    this._lastScore = -1;
    this._lastLives = -1;
    this._buildLives(GAME.lives);
  }

  setVisible(v) {
    this.root.classList.toggle('hidden', !v);
  }

  _buildLives(max) {
    this.livesEl.innerHTML = '';
    for (let i = 0; i < max; i++) {
      const cell = document.createElement('span');
      cell.className = 'life';
      this.livesEl.appendChild(cell);
    }
  }

  setLives(n) {
    if (n === this._lastLives) return;
    this._lastLives = n;
    const cells = this.livesEl.children;
    for (let i = 0; i < cells.length; i++) {
      cells[i].classList.toggle('lost', i >= n);
    }
  }

  /** 0-based stage index -> "STAGE n/3". */
  setStage(n) {
    if (this.stageEl) this.stageEl.textContent = `STAGE ${n + 1}/3`;
  }

  /**
   * @param {object} s {score, lives, progress (0..1), gamepadConnected, muted}
   */
  update(s) {
    if (s.score !== this._lastScore) {
      this._lastScore = s.score;
      this.scoreEl.textContent = String(s.score);
    }
    this.setLives(s.lives);
    const pct = Math.max(0, Math.min(1, s.progress)) * 100;
    this.fillEl.style.width = pct + '%';
    this.markEl.style.left = pct + '%';
    this.padEl.classList.toggle('hidden', !s.gamepadConnected);
    this.muteEl.classList.toggle('hidden', !s.muted);
  }
}
