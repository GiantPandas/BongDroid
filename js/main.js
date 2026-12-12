// Bongdroid: Reunion Run - main game orchestrator.
// States: menu -> playing -> (paused) -> party -> results, or -> gameover.

import { VIEW, PHYSICS as PH, SCORE, GAME, PALETTE, LEADERBOARD } from './config.js';
import { createInput } from './input.js';
import { AudioEngine } from './audio.js';
import { Particles } from './particles.js';
import { Camera } from './camera.js';
import { buildLevel, updateMovingSolids, isLaserOn, GROUND_Y } from './level.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { Hud } from './hud.js';
import { Screens } from './screens.js';
import { fetchBoard, submitScore, getLocalName, sanitizeName } from './leaderboard.js';
import { overlap } from './physics.js';
import * as Art from './art.js';

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.input = createInput(this.canvas);
    this.audio = new AudioEngine();
    this.particles = new Particles();
    this.hud = new Hud();
    this.screens = new Screens(this);

    this.t = 0;                 // global animation clock (always advances)
    this.state = 'menu';
    this._acc = 0;
    this._lastTs = 0;
    this._carry = { jump: false, pause: false, mute: false };
    this.stats = null;
    this.finalScore = null;
    this.party = null;
    this._submitting = false;

    this._setupMenuScene();
    this._fit();
    window.addEventListener('resize', () => this._fit());

    // auto-pause when the tab loses focus
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.togglePause();
    });

    // audio needs a user gesture before it can start
    const unlock = () => {
      this.audio.ensure();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    this._autoMode = new URLSearchParams(location.search).has('autotest');
    if (this._autoMode) this._initAutotest();

    this._frameFn = (ts) => this._frame(ts);
    this._scheduleFrame();
  }

  /**
   * Schedule the next frame. Headless smoke tests (?autotest) run under
   * virtual time, where rAF does not advance - timers do - so there the loop
   * is driven by setTimeout with a forced fixed timestep instead.
   */
  _scheduleFrame() {
    if (this._autoMode) setTimeout(() => this._frameFn(performance.now()), 16);
    else requestAnimationFrame(this._frameFn);
  }

  // ---------- scene setup ----------

  _setupMenuScene() {
    this.level = buildLevel();
    this.enemies = this.level.enemies.map((e) => new Enemy(e));
    this.player = new Player(this.level.spawn);
    this.particles.clear();
    this.camera = new Camera(this.level.width, this.level.height);
    this.camera.snapTo(this.player.centerX, this.player.y + this.player.h / 2);
    this.state = 'menu';
    this.hud.setVisible(false);
    this.screens.show('menu');
  }

  startRun() {
    this.level = buildLevel();
    this.enemies = this.level.enemies.map((e) => new Enemy(e));
    this.player = new Player(this.level.spawn);
    this.particles.clear();
    this.stats = { embers: 0, golden: 0, stomps: 0, lives: GAME.lives, elapsed: 0 };
    this.finalScore = null;
    this.party = null;
    this._submitting = false;
    this.state = 'playing';
    this.hud._lastLives = -1;
    this.hud.setLives(GAME.lives);
    this.hud.setVisible(true);
    this.screens.hideAll();
    this.camera = new Camera(this.level.width, this.level.height);
    this.camera.snapTo(this.player.centerX, this.player.y + this.player.h / 2);
    this.audio.ensure();
    this.audio.setDucked(false);
    this.audio.startMusic('game');
  }

  quitToMenu() {
    this._setupMenuScene();
    this.audio.setDucked(false);
    this.audio.startMusic('menu');
  }

  showMenu() {
    this.quitToMenu();
  }

  async showLeaderboard() {
    this.screens.show('leaderboard');
    const board = await fetchBoard();
    this.screens.renderBoard(document.getElementById('lb-list'), board, getLocalName());
    document.getElementById('lb-source').textContent =
      board.source === 'online' ? 'ONLINE BOARD - SHARED WITH EVERYONE' : 'LOCAL BOARD - THIS DEVICE';
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.screens.show('pause');
      this.audio.setDucked(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.screens.hideAll();
      this.audio.setDucked(false);
    }
  }

  // ---------- scoring ----------

  _currentScore() {
    const s = this.stats;
    if (!s) return 0;
    return Math.floor(this.player.maxX / 10) + s.embers * SCORE.ember + s.golden * SCORE.goldenRoach + s.stomps * SCORE.stomp;
  }

  _computeFinal(withFinish) {
    const s = this.stats;
    const distance = Math.floor(this.player.maxX / 10);
    const rows = [
      ['Embers', `${s.embers} × ${SCORE.ember}`, s.embers * SCORE.ember],
    ];
    if (s.golden > 0) rows.push(['Golden roach (hidden!)', `${s.golden} × ${SCORE.goldenRoach}`, s.golden * SCORE.goldenRoach]);
    rows.push(['Droids stomped', `${s.stomps} × ${SCORE.stomp}`, s.stomps * SCORE.stomp]);
    rows.push(['Distance', `${distance} pts`, distance]);
    let total = rows.reduce((a, r) => a + r[2], 0);
    if (withFinish) {
      rows.push(['Reunion bonus', `+${SCORE.finish}`, SCORE.finish]);
      const timeBonus = Math.max(0, Math.round((SCORE.timeLimit - s.elapsed) * SCORE.timeBonusPerSecond));
      rows.push(['Time bonus', `${s.elapsed.toFixed(1)}s elapsed`, timeBonus]);
      total += SCORE.finish + timeBonus;
    }
    return { rows, total };
  }

  _addScoreText(x, y, text, color) {
    this.particles.scoreText(x, y, text, color);
  }

  // ---------- hit / death flow ----------

  _onHit() {
    this.audio.play('hurt');
    this.camera.shake(7);
    this.particles.sparks(this.player.centerX, this.player.y + this.player.h / 2, 10, PALETTE.neonRedBright);
    this.stats.lives--;
    this.hud.setLives(Math.max(0, this.stats.lives));
    if (this.stats.lives <= 0) this._gameOver();
  }

  _fellInPit() {
    if (this.player.invulnTimer <= 0) this._onHit();
    if (this.state === 'playing') {
      this.player.respawn(this.level.respawnPoint);
      this.camera.snapTo(this.player.centerX, this.player.y + this.player.h / 2);
    }
  }

  _gameOver() {
    this.state = 'gameover';
    this.finalScore = this._computeFinal(false);
    document.getElementById('go-score').textContent = String(this.finalScore.total);
    document.getElementById('go-form').classList.remove('hidden');
    document.getElementById('go-lb').classList.add('hidden');
    this.hud.setVisible(false);
    this.screens.show('gameover');
    this.audio.stopMusic();
    this.audio.play('gameover');
  }

  async submitScoreFrom(which) {
    if (this._submitting) return;
    this._submitting = true;
    try {
      const nameEl = document.getElementById(which === 'go' ? 'go-name' : 'res-name');
      const name = sanitizeName(nameEl.value);
      nameEl.value = name;
      const total = this.finalScore ? this.finalScore.total : 0;
      const { source } = await submitScore(name, total);
      const board = await fetchBoard();
      const listEl = document.getElementById(which === 'go' ? 'go-lb-list' : 'res-lb-list');
      const wrapEl = document.getElementById(which === 'go' ? 'go-lb' : 'res-lb');
      this.screens.renderBoard(listEl, board, name);
      wrapEl.classList.remove('hidden');
      document.getElementById(which === 'go' ? 'go-form' : 'res-form').classList.add('hidden');
      if (source === 'online') this.screens.toast('Score synced to the online board.');
      else if (LEADERBOARD.endpoint) this.screens.toast('Online board unreachable - score saved locally.');
      else this.screens.toast('Saved to the local board. (js/config.js can point at an online board.)');
    } finally {
      this._submitting = false;
    }
  }

  // ---------- party cutscene ----------

  _startParty() {
    if (this.state !== 'playing') return;
    this.state = 'party';
    this.party = { t: 0, bongShown: false, tableScale: 0, smokeTimer: 0, baseY: this.player.y, startX: this.player.x };
    this.hud.setVisible(false);
    this.audio.play('party');
  }

  _updateParty(dt) {
    const p = this.party;
    const bb = this.level.bluntborg;
    p.t += dt;
    const t = p.t;

    // camera settles on the pair
    const midX = (this.player.centerX + bb.x + bb.w / 2) / 2;
    this.camera.follow(midX, this.player.y + this.player.h / 2, 0, dt);
    this.camera.updateShake(dt);

    if (t < 1.2) {
      // Bongdroid shuffles over to Bluntborg
      const k = t / 1.2;
      const smooth = k * k * (3 - 2 * k);
      this.player.x = p.startX + (bb.x - 78 - p.startX) * smooth;
      this.player.y = p.baseY;
      this.player.facing = 1;
      this.player.onGround = true;
      this.player.runPhase += dt * 9;
      bb.wave = true;
    } else {
      // the reunion dance
      bb.dance = Math.min(1, (t - 1.2) / 0.6);
      this.player.y = p.baseY - Math.abs(Math.sin(t * 5)) * 10;
      this.player.runPhase += dt * 9;
      this.player.facing = 1;
      if (Math.random() < dt * 5) this.particles.smokePuff(this.player.centerX, this.player.y + 4, false);
    }

    if (t >= 1.2 && !p.bongShown) {
      p.bongShown = true;
      this.audio.startMusic('party');
      this.particles.confettiBurst(this.level.arch.x, this.level.arch.groundY - 150, 26);
    }
    if (p.bongShown) {
      p.tableScale = Math.min(1, (t - 1.2) / 0.5);
      p.smokeTimer -= dt;
      if (p.smokeTimer <= 0) {
        p.smokeTimer = 0.13;
        this.particles.smokePuff(this.level.plazaTable.x - 2, this.level.plazaTable.y - 80 * p.tableScale, true);
      }
    }

    // confetti encore bursts
    for (const bt of [2.4, 3.6, 4.8, 6.0]) {
      const key = `burst${bt}`;
      if (t >= bt && !p[key]) {
        p[key] = true;
        this.particles.confettiBurst(this.level.arch.x + (Math.random() - 0.5) * 160, this.level.arch.groundY - 160, 24);
      }
    }

    if (t >= 7.0) this._showResults();
  }

  _showResults() {
    this.state = 'results';
    this.finalScore = this._computeFinal(true);
    const tally = document.getElementById('tally');
    tally.innerHTML = '';
    for (const [label, detail, value] of this.finalScore.rows) {
      const row = document.createElement('div');
      row.className = 'row' + (value >= SCORE.finish ? ' bonus' : '');
      const l = document.createElement('span');
      l.textContent = label;
      const d = document.createElement('span');
      d.className = 'val';
      d.textContent = `${detail}  ·  ${value}`;
      row.append(l, d);
      tally.appendChild(row);
    }
    document.getElementById('res-total').textContent = String(this.finalScore.total);
    document.getElementById('res-form').classList.remove('hidden');
    document.getElementById('res-lb').classList.add('hidden');
    this._submitting = false;
    this.screens.show('results');
  }

  // ---------- simulation ----------

  _update(dt, input) {
    this.t += dt;
    if (input.mutePressed) {
      const muted = this.audio.toggleMute();
      if (muted) this.screens.toast('Muted');
    }

    switch (this.state) {
      case 'menu': this._updateMenu(dt); break;
      case 'playing': this._updatePlaying(dt, input); break;
      case 'paused':
        if (input.pausePressed) this.togglePause();
        break;
      case 'party': this._updateParty(dt); break;
      case 'gameover':
      case 'results':
        this.particles.update(dt);
        break;
      default: break;
    }
  }

  _updateMenu(dt) {
    // gentle drift across the start plaza while the menu is up
    const target = 40 + (Math.sin(this.t * 0.13) * 0.5 + 0.5) * 420;
    this.camera.x += (target - this.camera.x) * (1 - Math.exp(-0.8 * dt));
    this.camera.y = Math.max(0, Math.min(this.level.height - VIEW.height, this.camera.y));
    for (const e of this.enemies) e.update(dt, this.t);
    this.player.update(dt, { moveX: 0, jumpHeld: false, jumpPressed: false }, this.level,
      { audio: this.audio, particles: this.particles });
    this.particles.update(dt);
    this.camera.updateShake(dt);
  }

  _updatePlaying(dt, input) {
    const level = this.level;
    this.stats.elapsed += dt;

    updateMovingSolids(level, this.t);
    this.player.update(dt, input, level, { audio: this.audio, particles: this.particles });
    for (const e of this.enemies) e.update(dt, this.t);

    // --- ember pickups ---
    for (const em of level.embers) {
      if (em.taken) continue;
      if (overlap(this.player, { x: em.x - 12, y: em.y - 12, w: 24, h: 24 })) {
        em.taken = true;
        if (em.golden) {
          this.stats.golden++;
          this._addScoreText(em.x, em.y - 14, `+${SCORE.goldenRoach} GOLDEN ROACH`, PALETTE.gold);
          this.audio.play('golden');
          this.particles.sparks(em.x, em.y, 18, PALETTE.gold);
        } else {
          this.stats.embers++;
          this._addScoreText(em.x, em.y - 14, `+${SCORE.ember}`, PALETTE.ember);
          this.audio.play('ember');
          this.particles.sparks(em.x, em.y, 8, PALETTE.ember);
        }
      }
    }

    // --- enemy droids: stomp or hurt ---
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (!overlap(this.player, e)) continue;
      if (this.player.isStompableFrom(this.player)) {
        e.dead = true;
        e.deadTimer = 0;
        this.player.vy = -PH.stompBounce;
        this.stats.stomps++;
        this._addScoreText(e.x + e.w / 2, e.y - 6, `+${SCORE.stomp}`, PALETTE.white);
        this.audio.play('stomp');
        this.particles.sparks(e.x + e.w / 2, e.y + e.h / 2, 12, PALETTE.neonRedBright);
        this.camera.shake(4);
      } else if (this.player.hurt(e.x + e.w / 2)) {
        this._onHit();
      }
    }

    // --- hazards ---
    for (const hz of level.hazards) {
      if (hz.type === 'laser') {
        if (!isLaserOn(hz, this.t)) continue;
        if (overlap(this.player, hz) && this.player.hurt(hz.x)) this._onHit();
      } else if (hz.type === 'spike') {
        if (overlap(this.player, hz) && this.player.hurt(hz.x + hz.w / 2)) this._onHit();
      } else if (hz.type === 'plasma') {
        if (overlap(this.player, hz) && this.player.hurt(hz.x + hz.w / 2)) {
          this._onHit();
          if (this.state === 'playing') this._fellInPit();
        }
      }
    }

    // --- fell off the world ---
    if (this.state === 'playing' && this.player.y > level.height + 20) this._fellInPit();

    // --- checkpoints ---
    for (const cp of level.checkpoints) {
      if (cp.active) continue;
      if (overlap(this.player, { x: cp.x - 24, y: cp.groundY - 96, w: 48, h: 96 })) {
        cp.active = true;
        level.respawnPoint = { x: cp.x, y: cp.groundY - 60 };
        this.audio.play('checkpoint');
        this.particles.sparks(cp.x, cp.groundY - 78, 14, PALETTE.neonRedBright);
        this._addScoreText(cp.x, cp.groundY - 100, 'CHECKPOINT', PALETTE.neonRedBright);
      }
    }

    // --- ambient plasma embers rising near the camera ---
    this._ambientTimer = (this._ambientTimer ?? 0) - dt;
    if (this._ambientTimer <= 0) {
      this._ambientTimer = 0.12;
      for (const hz of level.hazards) {
        if (hz.type !== 'plasma') continue;
        if (hz.x + hz.w < this.camera.x - 100 || hz.x > this.camera.x + VIEW.width + 100) continue;
        this.particles.spawn({
          x: hz.x + Math.random() * hz.w,
          y: hz.y + 6,
          vx: (Math.random() - 0.5) * 20,
          vy: -40 - Math.random() * 60,
          grav: -10,
          life: 1.2 + Math.random(),
          size: 1.5 + Math.random() * 2,
          color: Math.random() < 0.5 ? PALETTE.ember : PALETTE.neonRed,
          type: 'spark',
        });
      }
    }

    // --- goal: Bluntborg! ---
    if (overlap(this.player, level.goal)) this._startParty();

    // --- camera + hud ---
    this.camera.follow(this.player.centerX, this.player.y + this.player.h / 2, this.player.vx, dt);
    this.camera.updateShake(dt);
    this.hud.update({
      score: this._currentScore(),
      lives: this.stats.lives,
      progress: Math.max(0, Math.min(1, this.player.maxX / level.goal.x)),
      gamepadConnected: this.input.gamepadConnected,
      muted: this.audio.muted,
    });
  }

  // ---------- rendering ----------

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    Art.drawBackground(ctx, this.camera.x, this.t);

    ctx.save();
    this.camera.apply(ctx);

    Art.drawWorldGrid(ctx, this.camera.x);
    for (const hz of this.level.hazards) if (hz.type === 'plasma') Art.drawPlasma(ctx, hz, this.t);
    for (const s of this.level.solids) Art.drawSolid(ctx, s, this.t);
    for (const hz of this.level.hazards) if (hz.type === 'spike') Art.drawSpike(ctx, hz);
    for (const cp of this.level.checkpoints) Art.drawCheckpoint(ctx, cp, this.t);
    for (const sg of this.level.signs) Art.drawSign(ctx, sg.x, sg.y, sg.text, this.t);
    Art.drawPlazaArch(ctx, this.level.arch.x, this.level.arch.groundY, this.t);
    Art.drawPedestal(ctx, this.level.pedestal.x, this.level.pedestal.groundY);
    for (const em of this.level.embers) Art.drawEmber(ctx, em, this.t);
    for (const e of this.enemies) {
      if (e.type === 'sweeper') Art.drawSweeper(ctx, e, this.t);
      else Art.drawDrone(ctx, e, this.t);
    }
    Art.drawBluntborg(ctx, this.level.bluntborg, this.t);
    Art.drawBongdroid(ctx, this.player, this.t);
    // the bong sits in FRONT of the pair so the reunion reads clearly
    if (this.party && this.party.bongShown) {
      Art.drawBongTable(ctx, this.level.plazaTable.x, this.level.plazaTable.y, this.t,
        (this.party.tableScale || 0.01) * 1.3);
    }
    this.particles.draw(ctx);
    for (const hz of this.level.hazards) if (hz.type === 'laser') Art.drawLaser(ctx, hz, this.t);

    ctx.restore();

    // party title overlay
    if (this.state === 'party' && this.party.t > 5.2) {
      const a = Math.min(1, (this.party.t - 5.2) / 0.8);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = 'bold 42px "Cascadia Mono", Consolas, monospace';
      ctx.shadowColor = PALETTE.neonRed;
      ctx.shadowBlur = 26;
      ctx.fillStyle = PALETTE.neonRedBright;
      ctx.fillText('REUNION PROTOCOL COMPLETE', VIEW.width / 2, 170);
      ctx.shadowBlur = 0;
      ctx.font = '16px "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = PALETTE.silver;
      ctx.fillText('Bongdroid & Bluntborg - logged in', VIEW.width / 2, 206);
      ctx.restore();
    }
  }

  // ---------- main loop ----------

  _frame(ts) {
    this._scheduleFrame();

    if (!this._lastTs) this._lastTs = ts;
    let dtReal = (ts - this._lastTs) / 1000;
    this._lastTs = ts;
    if (!(dtReal > 0)) dtReal = 0;
    if (dtReal > 0.1) dtReal = 0.1;
    // autotest: force one fixed step per tick regardless of clock behaviour
    if (this._autoMode && this._auto && !this._auto.done) dtReal = GAME.stepDt;

    this.input.update();
    const s = this.input.state;

    // autotest scripted input (opt-in via ?autotest)
    if (this._auto && !this._auto.done) this._autotestInput(s);

    // carry edge flags so a press is never lost on frames that run no physics step
    if (s.jumpPressed) this._carry.jump = true;
    if (s.pausePressed) this._carry.pause = true;
    if (s.mutePressed) this._carry.mute = true;

    this._acc += dtReal;
    let steps = 0;
    let first = true;
    while (this._acc >= GAME.stepDt && steps < GAME.maxStepsPerFrame) {
      this._update(GAME.stepDt, {
        moveX: s.moveX,
        jumpHeld: s.jumpHeld,
        jumpPressed: first ? this._carry.jump : false,
        pausePressed: first ? this._carry.pause : false,
        mutePressed: first ? this._carry.mute : false,
      });
      if (first) {
        this._carry.jump = false;
        this._carry.pause = false;
        this._carry.mute = false;
        first = false;
      }
      this._acc -= GAME.stepDt;
      steps++;
    }
    if (steps === GAME.maxStepsPerFrame) this._acc = 0;

    // menu navigation runs once per rendered frame (not per physics step)
    this.screens.updateMenuNav(this.input);

    this.render();

    if (this._auto && !this._auto.done) this._autotestTick();
  }

  _fit() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    const wrap = document.getElementById('game-wrap');
    wrap.style.width = `${Math.floor(VIEW.width * scale)}px`;
    wrap.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }

  // ---------- autotest (headless smoke test via ?autotest) ----------
  // Modes: ?autotest (default: scripted run), ?autotest=party (teleport to the
  // goal, verify the reunion cutscene reaches the results screen),
  // ?autotest=gameover (teleport onto spikes with 1 life, verify game over).

  _initAutotest() {
    window.__errors = [];
    window.onerror = (msg, _src, line) => { window.__errors.push(`${msg} @${line}`); };
    window.addEventListener('unhandledrejection', (e) => window.__errors.push(`promise: ${e.reason}`));
    const mode = new URLSearchParams(location.search).get('autotest') || 'run';
    this._auto = { frame: 0, done: false, mode };
    this.startRun();
    if (mode === 'party') {
      // stand at the plaza gate so the reunion triggers on the first step
      this.player.x = 7060;
      this.player.y = GROUND_Y - this.player.h;
      this.player.maxX = 7060;
    } else if (mode === 'gameover') {
      this.stats.lives = 1;
      this.player.x = 1920; // onto the spike strip
      this.player.y = GROUND_Y - this.player.h;
    }
  }

  _autotestInput(s) {
    s.moveX = 1;
    const ph = this._auto.frame % 45;
    s.jumpPressed = ph === 0;
    s.jumpHeld = ph < 10;
  }

  _autotestTick() {
    this._auto.frame++;
    const target = this._auto.mode === 'party' ? 600 : this._auto.mode === 'gameover' ? 120 : 420;
    if (this._auto.frame < target) return;
    this._auto.done = true;

    let pass = window.__errors.length === 0;
    let extra = '';
    if (this._auto.mode === 'party') {
      const resultsVisible = !document.getElementById('screen-results').classList.contains('hidden');
      const total = document.getElementById('res-total').textContent;
      extra = ` resultsVisible=${resultsVisible} total=${total}`;
      pass = pass && this.state === 'results' && resultsVisible && total !== '0';
    } else if (this._auto.mode === 'gameover') {
      const goVisible = !document.getElementById('screen-gameover').classList.contains('hidden');
      const goScore = document.getElementById('go-score').textContent;
      extra = ` goVisible=${goVisible} goScore=${goScore}`;
      pass = pass && this.state === 'gameover' && goVisible && /^\d+$/.test(goScore);
    } else {
      extra = ` x=${Math.round(this.player.x)} lives=${this.stats ? this.stats.lives : '-'} score=${this._currentScore()}`;
      pass = pass && this.state === 'playing';
    }

    document.title =
      `AUTOTEST ${pass ? 'PASS' : 'FAIL'} (${this._auto.mode}) |${extra} ` +
      `errors=${window.__errors.slice(0, 3).join(' ; ').slice(0, 180) || 'none'}`;
    window.__autotestDone = true;
  }
}

new Game();
