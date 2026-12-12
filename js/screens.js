// DOM screen management: menu / leaderboard / pause / game over / results,
// plus gamepad menu navigation and toasts.

import { LEADERBOARD } from './config.js';

const SCREEN_IDS = ['screen-menu', 'screen-leaderboard', 'screen-pause', 'screen-gameover', 'screen-results'];

export class Screens {
  /** @param {object} game the Game instance (for button callbacks) */
  constructor(game) {
    this.game = game;
    this.screens = {};
    for (const id of SCREEN_IDS) this.screens[id] = document.getElementById(id);
    this.current = null;
    this._focusIndex = 0;
    this._toastTimer = null;

    this.controlsPanel = document.getElementById('controls-panel');
    this.toastEl = document.getElementById('toast');

    // volume slider (menu) -> game.setVolume(0..1)
    this.volSlider = document.getElementById('vol-slider');
    this.volValue = document.getElementById('vol-value');
    if (this.volSlider) {
      this.volSlider.addEventListener('input', () => {
        game.setVolume(Number(this.volSlider.value) / 100);
      });
    }

    this._bind('btn-start', () => game.startRun());
    this._bind('btn-leaderboard', () => game.showLeaderboard());
    this._bind('btn-controls', () => {
      this.controlsPanel.classList.toggle('hidden');
      game.audio.play('click');
    });
    this._bind('btn-lb-back', () => game.showMenu());
    this._bind('btn-resume', () => game.togglePause());
    this._bind('btn-restart', () => game.startRun());
    this._bind('btn-quit', () => game.quitToMenu());
    this._bind('btn-go-retry', () => game.startRun());
    this._bind('btn-go-menu', () => game.showMenu());
    this._bind('btn-res-retry', () => game.startRun());
    this._bind('btn-res-menu', () => game.showMenu());

    document.getElementById('go-form').addEventListener('submit', (e) => {
      e.preventDefault();
      game.submitScoreFrom('go');
    });
    document.getElementById('res-form').addEventListener('submit', (e) => {
      e.preventDefault();
      game.submitScoreFrom('res');
    });

    // Prefill callSign from last run.
    this.nameInputs = [document.getElementById('go-name'), document.getElementById('res-name')];
  }

  _bind(id, fn) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => { this.game.audio.play('click'); fn(); });
  }

  /** Show one screen by short name, or null to show none (gameplay). */
  show(name) {
    for (const id of SCREEN_IDS) {
      const el = this.screens[id];
      el.classList.toggle('hidden', id !== `screen-${name}`);
    }
    this.current = name;
    this._focusIndex = 0;
    this._applyFocus();
    // prefill name inputs
    try {
      const last = localStorage.getItem('bongdroid.name') || '';
      for (const input of this.nameInputs) if (input) input.value = last;
    } catch { /* ignore */ }
  }

  hideAll() {
    for (const id of SCREEN_IDS) this.screens[id].classList.add('hidden');
    this.current = null;
  }

  _visibleButtons() {
    if (!this.current) return [];
    const screen = this.screens[`screen-${this.current}`];
    if (!screen) return [];
    return Array.from(screen.querySelectorAll('button')).filter((b) => b.offsetParent !== null);
  }

  _applyFocus() {
    const buttons = this._visibleButtons();
    buttons.forEach((b, i) => b.classList.toggle('focused', i === this._focusIndex));
  }

  /** Gamepad D-pad + A navigation for menus. Call every frame. */
  updateMenuNav(input) {
    if (!this.current) return;
    // don't fight the keyboard while typing a name
    const active = document.activeElement;
    if (active && active.tagName === 'INPUT') return;

    const buttons = this._visibleButtons();
    if (buttons.length === 0) return;

    if (input.state.menuDown) {
      this._focusIndex = (this._focusIndex + 1) % buttons.length;
      this._applyFocus();
      this.game.audio.play('click');
    } else if (input.state.menuUp) {
      this._focusIndex = (this._focusIndex - 1 + buttons.length) % buttons.length;
      this._applyFocus();
      this.game.audio.play('click');
    }
    if (input.state.menuConfirm) {
      const btn = buttons[Math.min(this._focusIndex, buttons.length - 1)];
      if (btn) btn.click();
    }
  }

  /** Render leaderboard entries into an <ol>. */
  renderBoard(listEl, board, highlightName) {
    listEl.innerHTML = '';
    const entries = board.entries || [];
    if (entries.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'No runs logged yet. Be the first.';
      listEl.appendChild(li);
      return;
    }
    entries.slice(0, LEADERBOARD.topCount).forEach((e, i) => {
      const li = document.createElement('li');
      if (highlightName && e.name === highlightName) li.classList.add('me');
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = `${i + 1}.`;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = e.name;
      const score = document.createElement('span');
      score.className = 'score';
      score.textContent = String(e.score);
      li.append(rank, name, score);
      listEl.appendChild(li);
    });
  }

  toast(msg, ms = 2800) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), ms);
  }
}
