// Bongdroid: Reunion Run - main game orchestrator.
// States: menu -> playing (stage 1..3) -> stageclear -> ... -> party -> results,
// or -> gameover at any point. Stage 3 ends with the OVERSEER PRIME boss fight;
// beating it opens the cage and triggers the big finale.

import { VIEW, PHYSICS as PH, SCORE, GAME, PALETTE, LEADERBOARD, MUSIC } from './config.js';
import { createInput } from './input.js';
import { AudioEngine } from './audio.js';
import { MusicPlayer } from './music.js';
import { Particles } from './particles.js';
import { Camera } from './camera.js';
import { buildLevel, updateDynamicSolids, isLaserOn, GROUND_Y } from './level.js';
import { Player } from './player.js';
import { Enemy } from './enemy.js';
import { Hud } from './hud.js';
import { Screens } from './screens.js';
import { fetchBoard, submitScore, getLocalName, sanitizeName } from './leaderboard.js';
import { overlap } from './physics.js';
import * as Art from './art.js';

const BOLT_SPEED = 760;
const BOLT_COOLDOWN = 0.26;
const ORB_R = 7;

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.input = createInput(this.canvas);
    this.audio = new AudioEngine();
    this._autoMode = new URLSearchParams(location.search).has('autotest');
    this.music = new MusicPlayer(MUSIC.tracks, {
      volume: MUSIC.volume,
      duckVolume: MUSIC.duckVolume,
      fallbackTracks: MUSIC.fallbackTracks, // mp3 copies for browsers without Ogg
      disabled: this._autoMode, // headless smoke tests skip the 5 MB of audio
    });
    this.particles = new Particles();
    this.hud = new Hud();
    this.screens = new Screens(this);

    this.t = 0;                 // global animation clock (always advances)
    this.state = 'menu';
    this.stage = 0;
    this._acc = 0;
    this._lastTs = 0;
    this._carry = { jump: false, shoot: false, pause: false, mute: false };
    this.stats = null;
    this.finalScore = null;
    this.party = null;
    this.bolts = [];
    this.orbs = [];
    this.crew = [];
    this._shootCooldown = 0;
    this._cursorHidden = false;
    this._musicHintT = 0;
    this._musicHinted = false;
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

    // music keeps a persistent gesture listener: after stop() (game over),
    // the next click/key restarts it. unlock() is a cheap no-op once started.
    const unlockMusic = () => this.music.unlock();
    window.addEventListener('pointerdown', unlockMusic);
    window.addEventListener('keydown', unlockMusic);

    // saved volume slider value
    this._initVolume();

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
    this.stage = 0;
    this.level = buildLevel(0);
    this.enemies = this.level.enemies.map((e) => new Enemy(e));
    this.boss = null;
    this.player = new Player(this.level.spawn);
    this._buildCrew();
    this.bolts = [];
    this.orbs = [];
    this.particles.clear();
    this.camera = new Camera(this.level.width, this.level.height);
    this.camera.snapTo(this.player.centerX, this.player.y + this.player.h / 2);
    this.state = 'menu';
    this.hud.setVisible(false);
    this.screens.show('menu');
    this._setMusic('menu');
  }

  /** The chili-dog crew only exists on the final stage (they guard the cage area). */
  _buildCrew() {
    const bb = this.level.bluntborg;
    this.crew = (this.level.girls && bb ? this.level.girls : []).map((g, i) => ({
      x: bb.x + g.xOffset,
      y: GROUND_Y - 64,
      w: 34,
      h: 64,
      accent: g.accent,
      phase: i * 1.9,
      facing: 1,
      dance: 0,
      bite: 0,
      dogK: 0,
      biteTimer: 1 + Math.random() * 2,
      biting: false,
      crunched: false,
      biteT: 0,
    }));
  }

  startRun() {
    this.stats = {
      embers: 0, golden: 0, stomps: 0, zaps: 0,
      stagesCleared: 0, bossDown: false, distanceBase: 0,
      lives: GAME.lives, elapsed: 0,
    };
    this.finalScore = null;
    this.party = null;
    this._submitting = false;
    this._shootCooldown = 0;
    this._startStage(0);
  }

  /** Build and enter stage n (0-based). Player is fresh; stats carry over. */
  _startStage(n) {
    this.stage = n;
    this.level = buildLevel(n);
    this.enemies = this.level.enemies.map((e) => new Enemy(e));
    this.boss = this.enemies.find((e) => e.type === 'boss') || null;
    this.player = new Player(this.level.spawn);
    this._buildCrew();
    this.bolts = [];
    this.orbs = [];
    this.particles.clear();
    this.state = 'playing';
    this.hud._lastLives = -1;
    this.hud.setLives(this.stats.lives);
    this.hud.setStage(n);
    this.hud.setVisible(true);
    this.screens.hideAll();
    this.camera = new Camera(this.level.width, this.level.height);
    this.camera.snapTo(this.player.centerX, this.player.y + this.player.h / 2);
    this.audio.ensure();
    this.audio.setDucked(false);
    this._setMusic('game');
  }

  quitToMenu() {
    this._setupMenuScene();
    this.audio.setDucked(false);
    this.music.setDucked(false);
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
      this.music.setDucked(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.screens.hideAll();
      this.audio.setDucked(false);
      this.music.setDucked(false);
    }
  }

  // ---------- scoring ----------

  _distanceScore() {
    return this.stats.distanceBase + Math.floor(this.player.maxX / 10);
  }

  _currentScore() {
    const s = this.stats;
    if (!s) return 0;
    return this._distanceScore()
      + s.embers * SCORE.ember
      + s.golden * SCORE.goldenRoach
      + s.stomps * SCORE.stomp
      + s.zaps * SCORE.zap
      + s.stagesCleared * SCORE.stageBonus
      + (s.bossDown ? SCORE.boss : 0);
  }

  _computeFinal(withFinish) {
    const s = this.stats;
    const rows = [
      ['Embers', `${s.embers} × ${SCORE.ember}`, s.embers * SCORE.ember],
    ];
    if (s.golden > 0) rows.push(['Golden roach (hidden!)', `${s.golden} × ${SCORE.goldenRoach}`, s.golden * SCORE.goldenRoach]);
    rows.push(['Critters stomped', `${s.stomps} × ${SCORE.stomp}`, s.stomps * SCORE.stomp]);
    if (s.zaps > 0) rows.push(['Droids zapped', `${s.zaps} × ${SCORE.zap}`, s.zaps * SCORE.zap]);
    const distance = this._distanceScore();
    rows.push(['Distance', `${distance} pts`, distance]);
    if (s.stagesCleared > 0) rows.push(['Stage bonuses', `${s.stagesCleared} × ${SCORE.stageBonus}`, s.stagesCleared * SCORE.stageBonus]);
    if (s.bossDown) rows.push(['Overseer Prime defeated', `+${SCORE.boss}`, SCORE.boss]);
    let total = rows.reduce((a, r) => a + r[2], 0);
    if (withFinish) {
      rows.push(['Reunion bonus', `+${SCORE.finish}`, SCORE.finish]);
      const timeBonus = Math.max(0, Math.round((SCORE.timeLimit * 3 - s.elapsed) * SCORE.timeBonusPerSecond));
      rows.push(['Time bonus', `${s.elapsed.toFixed(1)}s elapsed`, timeBonus]);
      total += SCORE.finish + timeBonus;
    }
    return { rows, total };
  }

  _addScoreText(x, y, text, color) {
    this.particles.scoreText(x, y, text, color);
  }

  // ---------- music + volume ----------

  /** Background music for a game state; synth sequencer as fallback. */
  _setMusic(mode) {
    if (this.music.failed) this.audio.startMusic(mode);
    else this.music.setMode(mode);
  }

  _stopMusic() {
    this.music.stop();
    this.audio.stopMusic();
  }

  /** Load the saved volume slider value. */
  _initVolume() {
    let v = 0.7;
    try {
      const s = localStorage.getItem('bongdroid.volume');
      if (s !== null && Number.isFinite(Number(s))) v = Number(s);
    } catch { /* private mode etc. */ }
    this.setVolume(Math.max(0, Math.min(1, v)));
  }

  /** Volume slider 0..1: scales music AND sfx; persisted across sessions. */
  setVolume(v) {
    this.audio.setVolumeScale(v);
    this.music.setVolumeScale(v);
    if (this.screens.volSlider) this.screens.volSlider.value = String(Math.round(v * 100));
    if (this.screens.volValue) this.screens.volValue.textContent = `${Math.round(v * 100)}%`;
    try { localStorage.setItem('bongdroid.volume', String(v)); } catch { /* ignore */ }
  }

  // ---------- blaster ----------

  _fireBolt(dx, dy) {
    const p = this.player;
    p.shootTimer = 0.18;
    this.bolts.push({
      x: p.centerX + dx * 22,
      y: p.y + 32 + dy * 22,
      w: 16,
      h: 6,
      vx: dx * BOLT_SPEED,
      vy: dy * BOLT_SPEED,
      life: 1.1,
    });
    this.audio.play('blaster');
    this.particles.sparks(p.centerX + dx * 30, p.y + 32 + dy * 30, 4, PALETTE.neonRedBright);
  }

  /** Mouse reticle position in world space. */
  _aimWorld() {
    return { x: this.camera.x + this.input.mouse.x, y: this.camera.y + this.input.mouse.y };
  }

  /** Gamepad reticle: fixed reach along the right-stick vector. */
  _padAimPoint() {
    const s = this.input.state;
    const reach = 240;
    return {
      x: this.player.centerX + s.aimX * reach,
      y: this.player.y + 32 + s.aimY * reach,
    };
  }

  _updateBolts(dt) {
    const level = this.level;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += (b.vy || 0) * dt;
      let dead = b.life <= 0;
      const bRect = { x: b.x - b.w / 2, y: b.y - b.h / 2, w: b.w, h: b.h };

      // bolts pass through one-way platforms; only solid ground stops them
      if (!dead) {
        for (const s of level.solids) {
          if (s.type === 'ground' && overlap(bRect, s)) {
            dead = true;
            this.particles.sparks(b.x, b.y, 5, PALETTE.neonRedBright);
            break;
          }
        }
      }

      // hit a critter
      if (!dead) {
        for (const e of this.enemies) {
          if (e.dead || !overlap(bRect, e)) continue;
          dead = true;
          if (e.type === 'boss') {
            const downed = e.hit();
            this.audio.play('bosshit');
            this.camera.shake(5);
            this.particles.sparks(b.x, b.y, 10, PALETTE.neonRedBright);
            if (downed) this._onBossDefeated(e);
          } else {
            const downed = e.hit(); // brutes crack on the first zap, then pop
            if (downed) {
              this.stats.zaps++;
              this._addScoreText(e.x + e.w / 2, e.y - 6, `+${SCORE.zap}`, PALETTE.neonRedBright);
              this.audio.play('zap');
              this.particles.sparks(e.x + e.w / 2, e.y + e.h / 2, 12, '#c2f276');
            } else {
              // armor cracked but the brute lives - spit and shake it loose
              this.audio.play('zap');
              this.camera.shake(2);
              this.particles.sparks(b.x, b.y, 6, '#dfe3ea');
            }
          }
          break;
        }
      }

      // bolts shoot enemy orbs out of the sky
      if (!dead) {
        for (let j = this.orbs.length - 1; j >= 0; j--) {
          const o = this.orbs[j];
          if (overlap(bRect, { x: o.x - ORB_R, y: o.y - ORB_R, w: ORB_R * 2, h: ORB_R * 2 })) {
            this.orbs.splice(j, 1);
            dead = true;
            this.particles.sparks(o.x, o.y, 8, '#c2f276');
            break;
          }
        }
      }

      if (dead) this.bolts.splice(i, 1);
    }
  }

  _updateOrbs(dt) {
    const level = this.level;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life -= dt;
      o.x += o.vx * dt;
      o.vy += (o.grav || 0) * dt; // slug gunk lobs in arcs
      o.y += o.vy * dt;
      let dead = o.life <= 0;
      const oRect = { x: o.x - ORB_R, y: o.y - ORB_R, w: ORB_R * 2, h: ORB_R * 2 };

      if (!dead) {
        for (const s of level.solids) {
          if (s.type === 'ground' && overlap(oRect, s)) { dead = true; break; }
        }
      }
      if (!dead && overlap(this.player, oRect)) {
        if (this.player.hurt(o.x)) this._onHit();
        dead = true;
      }
      if (dead) {
        this.particles.sparks(o.x, o.y, 6, '#8fc94e');
        this.orbs.splice(i, 1);
      }
    }
  }

  /** Enemy hook: pipe rats, slugs and the boss fire gunk orbs (optional gravity). */
  _spawnOrb(x, y, vx, vy, grav = 0) {
    if (this.orbs.length < 40) this.orbs.push({ x, y, vx, vy, grav, r: ORB_R, life: 5 });
  }

  _enemyCtx() {
    return {
      player: this.player,
      solids: this.level.solids,
      hooks: {
        audio: this.audio,
        particles: this.particles,
        spawnOrb: (x, y, vx, vy, grav) => this._spawnOrb(x, y, vx, vy, grav),
      },
    };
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
    this._stopMusic();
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

  // ---------- stage flow ----------

  /** Stages 1-2 end at the signal beacon; stage 3 ends with the boss. */
  _stageClear() {
    if (this.state !== 'playing') return;
    this.state = 'stageclear';
    this.stageClearT = 0;
    this.stats.stagesCleared++;
    this.stats.distanceBase += Math.floor(this.player.maxX / 10);
    if (this.stats.lives < GAME.lives) {
      this.stats.lives++;
      this.hud.setLives(this.stats.lives);
    }
    this.audio.play('stageclear');
    this.particles.confettiBurst(this.player.centerX, this.player.y - 30, 30);
    this._addScoreText(this.player.centerX, this.player.y - 60, `+${SCORE.stageBonus} STAGE BONUS`, PALETTE.gold);
    this.hud.setVisible(false);
  }

  _updateStageClear(dt) {
    this.stageClearT += dt;
    this.particles.update(dt);
    this.camera.updateShake(dt);
    if (this.stageClearT >= 2.6) this._startStage(this.stage + 1);
  }

  // ---------- boss + finale ----------

  _onBossDefeated(boss) {
    if (this.state !== 'playing') return;
    this.stats.bossDown = true;
    this.audio.play('bossdown');
    this.camera.shake(14);
    const bx = boss.x + boss.w / 2;
    const by = boss.y + boss.h / 2;
    this.particles.sparks(bx, by, 40, PALETTE.neonRedBright);
    this.particles.sparks(bx, boss.y + boss.h * 0.45, 30, PALETTE.ember);
    this._addScoreText(bx, boss.y - 10, `+${SCORE.boss} OVERSEER PRIME DOWN`, PALETTE.gold);
    this.level.cage.open = true;
    this.hud.setVisible(false);

    const bb = this.level.bluntborg;
    this.state = 'party';
    this.party = {
      t: 0,
      startX: this.player.x,
      baseY: this.player.y,
      bbBaseY: bb.y,
      bongShown: false,
      tableScale: 0,
      smokeTimer: 0,
      disco: 0,
      fwTimer: 0.6,
    };
  }

  _updateParty(dt) {
    const p = this.party;
    const level = this.level;
    const bb = level.bluntborg;
    p.t += dt;
    const t = p.t;

    // the boss keeps collapsing, the cage keeps lifting
    if (this.boss && this.boss.dead) this.boss.deadTimer += dt;
    if (level.cage && level.cage.open) {
      level.cage.openT = Math.min(1, (level.cage.openT || 0) + dt / 1.1);
    }

    // camera settles on the pair
    const midX = (this.player.centerX + bb.x + bb.w / 2) / 2;
    this.camera.follow(midX, this.player.y + this.player.h / 2, 0, dt);
    this.camera.updateShake(dt);
    this.particles.update(dt);

    // Bluntborg hops free of the cage
    if (t < 1.4) {
      bb.y = p.bbBaseY - Math.abs(Math.sin(t * 7)) * 16 * (1 - t / 1.4);
      bb.wave = true;
    }

    if (t < 1.6) {
      // Bongdroid shuffles over to Bluntborg
      const k = t / 1.6;
      const smooth = k * k * (3 - 2 * k);
      this.player.x = p.startX + (bb.x - 78 - p.startX) * smooth;
      this.player.y = p.baseY;
      this.player.facing = 1;
      this.player.onGround = true;
      this.player.runPhase += dt * 9;
    } else {
      // the reunion dance
      bb.dance = Math.min(1, (t - 1.6) / 0.6);
      this.player.y = p.baseY - Math.abs(Math.sin(t * 5)) * 10;
      this.player.runPhase += dt * 9;
      this.player.facing = 1;
      if (Math.random() < dt * 5) this.particles.smokePuff(this.player.centerX, this.player.y + 4, false, '#8fa05e');
    }

    if (t >= 1.6 && !p.bongShown) {
      p.bongShown = true;
      this._setMusic('party');
      this.audio.play('party');
      this.particles.confettiBurst(level.plazaTable.x, level.plazaTable.y - 130, 30);
    }
    if (p.bongShown) {
      p.tableScale = Math.min(1, (t - 1.6) / 0.5);
      p.smokeTimer -= dt;
      if (p.smokeTimer <= 0) {
        p.smokeTimer = 0.13;
        this.particles.smokePuff(level.plazaTable.x - 2, level.plazaTable.y - 80 * p.tableScale, true);
      }
    }

    // --- the chili-dog crew: dance + bite cycles ---
    p.disco = p.bongShown ? Math.min(1, p.disco + dt * 0.8) : 0;
    for (const g of this.crew) {
      g.dance = p.bongShown ? Math.min(1, g.dance + dt * 2) : Math.max(0, g.dance - dt * 2);
      g.biteTimer -= dt;
      if (g.biteTimer <= 0 && !g.biting) {
        if (g.dogK >= 1) g.dogK = 0; // a fresh chili dog appears
        g.biting = true;
        g.biteT = 0;
        g.crunched = false;
        this.audio.play('crunch');
      }
      if (g.biting) {
        g.biteT += dt;
        const k = g.biteT / 0.55;
        g.bite = k < 1 ? Math.sin(k * Math.PI) : 0;
        if (k >= 0.45 && !g.crunched) {
          g.crunched = true;
          this.particles.crumbs(g.x + g.w * 0.75, g.y + 26, 6);
          g.dogK = Math.min(1, g.dogK + 0.25);
          if (g.dogK >= 1) this.particles.sparks(g.x + g.w * 0.75, g.y + 20, 8, PALETTE.gold);
        }
        if (k >= 1) {
          g.biting = false;
          g.bite = 0;
          g.biteTimer = 1.6 + Math.random() * 1.4;
        }
      }
    }

    // --- fireworks over the arena ---
    if (p.bongShown) {
      p.fwTimer -= dt;
      if (p.fwTimer <= 0) {
        p.fwTimer = 0.45 + Math.random() * 0.5;
        const fx = this.camera.x + 120 + Math.random() * (VIEW.width - 240);
        const fy = 90 + Math.random() * 200;
        const colors = [PALETTE.neonRedBright, PALETTE.mint, PALETTE.ember, PALETTE.gold, PALETTE.white];
        this.particles.fireworkBurst(fx, fy, colors[(Math.random() * colors.length) | 0]);
        if (Math.random() < 0.7) this.audio.play('firework');
      }
    }

    // confetti encore bursts
    for (const bt of [2.4, 3.6, 4.8, 6.0, 7.2]) {
      const key = `burst${bt}`;
      if (t >= bt && !p[key]) {
        p[key] = true;
        this.particles.confettiBurst(level.plazaTable.x + (Math.random() - 0.5) * 220, level.plazaTable.y - 150, 26);
      }
    }

    if (t >= 9.0) this._showResults();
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
      this.music.setMuted(muted);
      if (muted) this.screens.toast('Muted');
    }

    switch (this.state) {
      case 'menu': this._updateMenu(dt); break;
      case 'playing': this._updatePlaying(dt, input); break;
      case 'paused':
        if (input.pausePressed) this.togglePause();
        break;
      case 'stageclear': this._updateStageClear(dt); break;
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
    const ctx = this._enemyCtx();
    for (const e of this.enemies) e.update(dt, this.t, ctx);
    this.player.update(dt, { moveX: 0, jumpHeld: false, jumpPressed: false }, this.level,
      { audio: this.audio, particles: this.particles });
    this.particles.update(dt);
    this.camera.updateShake(dt);
  }

  _updatePlaying(dt, input) {
    const level = this.level;
    this.stats.elapsed += dt;

    updateDynamicSolids(level, this.t, dt, this.player);
    this.particles.update(dt);
    this.player.update(dt, input, level, { audio: this.audio, particles: this.particles });

    // --- energy blaster: right stick aims, else mouse at the reticle, else straight ---
    if (input.aimActive && Math.abs(input.aimX) > 0.15) {
      this.player.facing = input.aimX > 0 ? 1 : -1;
    }
    this._shootCooldown -= dt;
    if (input.shootHeld && this._shootCooldown <= 0) {
      this._shootCooldown = BOLT_COOLDOWN;
      let dx = this.player.facing;
      let dy = 0;
      if (input.aimActive) {
        dx = input.aimX;
        dy = input.aimY;
        this.player.aimAngle = Math.atan2(dy, dx);
      } else if (input.mouseShoot && this.input.mouse.active) {
        const aim = this._aimWorld();
        const mx = this.player.centerX;
        const my = this.player.y + 32;
        const len = Math.hypot(aim.x - mx, aim.y - my) || 1;
        dx = (aim.x - mx) / len;
        dy = (aim.y - my) / len;
        if (Math.abs(dx) > 0.15) this.player.facing = dx > 0 ? 1 : -1;
        this.player.aimAngle = Math.atan2(dy, dx);
      }
      this._fireBolt(dx, dy);
    }
    this._updateBolts(dt);
    this._updateOrbs(dt);

    const ectx = this._enemyCtx();
    for (const e of this.enemies) e.update(dt, this.t, ectx);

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

    // --- sewer critters: stomp or hurt ---
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (!overlap(this.player, e)) continue;
      if (e.isStompableFrom(this.player)) {
        e.dead = true;
        e.deadTimer = 0;
        this.player.vy = -PH.stompBounce;
        this.stats.stomps++;
        this._addScoreText(e.x + e.w / 2, e.y - 6, `+${SCORE.stomp}`, PALETTE.white);
        this.audio.play('stomp');
        this.particles.sparks(e.x + e.w / 2, e.y + e.h / 2, 12, '#c2f276');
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
      } else if (hz.type === 'geyser') {
        // erupting slime column: catches you, hurts you, and punts you skyward
        const cycle = (this.t + (hz.phase || 0)) % hz.period;
        if (cycle < hz.onTime && overlap(this.player, hz) && this.player.hurt(hz.x + hz.w / 2)) {
          this.player.vy = -PH.geyserBoost;
          this.player.jumpCutApplied = true; // don't let a held jump cut the punt short
          this._onHit();
          this.audio.play('jump');
          this.particles.sparks(this.player.centerX, this.player.y + this.player.h, 14, '#8fc94e');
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
          color: Math.random() < 0.5 ? '#c2f276' : '#8fc94e',
          type: 'spark',
        });
      }
    }

    // --- stage goals ---
    if (level.goal && overlap(this.player, level.goal)) this._stageClear();
    // (stage 3 has no goal - it ends when OVERSEER PRIME falls)

    // --- camera + hud ---
    this.camera.follow(this.player.centerX, this.player.y + this.player.h / 2, this.player.vx, dt);
    this.camera.updateShake(dt);
    const goalX = level.goal ? level.goal.x : (this.boss ? this.boss.x : level.width);
    this.hud.update({
      score: this._currentScore(),
      lives: this.stats.lives,
      progress: Math.max(0, Math.min(1, this.player.maxX / goalX)),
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

    const level = this.level;
    Art.drawWorldGrid(ctx, this.camera.x, level.width);
    for (const hz of level.hazards) if (hz.type === 'plasma') Art.drawPlasma(ctx, hz, this.t);
    for (const s of level.solids) Art.drawSolid(ctx, s, this.t);
    for (const hz of level.hazards) if (hz.type === 'spike') Art.drawSpike(ctx, hz);
    for (const cp of level.checkpoints) Art.drawCheckpoint(ctx, cp, this.t);
    for (const sg of level.signs) Art.drawSign(ctx, sg.x, sg.y, sg.text, this.t);
    if (level.arch) Art.drawPlazaArch(ctx, level.arch.x, level.arch.groundY, this.t, level.arch.label);
    if (level.beacon) Art.drawBeacon(ctx, level.beacon, this.t);
    for (const em of level.embers) Art.drawEmber(ctx, em, this.t);

    // critters by type
    for (const e of this.enemies) {
      if (e.type === 'sweeper' || e.type === 'spiker') Art.drawSweeper(ctx, e, this.t);
      else if (e.type === 'brute') Art.drawBrute(ctx, e, this.t);
      else if (e.type === 'drone') Art.drawDrone(ctx, e, this.t);
      else if (e.type === 'hopbot') Art.drawHopbot(ctx, e, this.t);
      else if (e.type === 'leech') Art.drawLeech(ctx, e, this.t);
      else if (e.type === 'slug') Art.drawSlug(ctx, e, this.t);
      else if (e.type === 'sentry') Art.drawSentry(ctx, e, this.t);
      else if (e.type === 'boss') Art.drawBoss(ctx, e, this.t);
    }

    // slime geysers vent from the floor
    for (const hz of level.hazards) if (hz.type === 'geyser') Art.drawGeyser(ctx, hz, this.t);

    // projectiles
    for (const b of this.bolts) Art.drawBolt(ctx, b);
    for (const o of this.orbs) Art.drawOrb(ctx, o, this.t);

    // the reunion crew: Bluntborg (caged on the final stage) + the chili-dog girls
    if (level.bluntborg) {
      Art.drawPedestal(ctx, level.bluntborg.x + level.bluntborg.w / 2, GROUND_Y);
      Art.drawBluntborg(ctx, level.bluntborg, this.t);
      if (level.cage) Art.drawCage(ctx, level.cage, this.t);
      for (const g of this.crew) Art.drawRobotGirl(ctx, g, this.t);
    }

    Art.drawPoopCop(ctx, this.player, this.t);
    // the bong sits in FRONT of the pair so the reunion reads clearly
    if (this.party && this.party.bongShown) {
      Art.drawBongTable(ctx, level.plazaTable.x, level.plazaTable.y, this.t,
        (this.party.tableScale || 0.01) * 1.3);
    }
    this.particles.draw(ctx);
    for (const hz of level.hazards) if (hz.type === 'laser') Art.drawLaser(ctx, hz, this.t);

    // aim reticle (world space): right stick beats mouse; hide the OS cursor
    // only while playing with the mouse.
    if (this.state === 'playing') {
      if (this.input.state.aimActive) {
        const aim = this._padAimPoint();
        Art.drawReticle(ctx, aim.x, aim.y, this.t);
      } else if (this.input.mouse.active) {
        const aim = this._aimWorld();
        Art.drawReticle(ctx, aim.x, aim.y, this.t);
      }
    }
    const hideCursor = this.state === 'playing' && this.input.mouse.active;
    if (hideCursor !== this._cursorHidden) {
      this._cursorHidden = hideCursor;
      this.canvas.style.cursor = hideCursor ? 'none' : 'default';
    }

    ctx.restore();

    // finale disco wash (screen space, additive)
    if (this.party && this.party.disco > 0) Art.drawDisco(ctx, this.t, this.party.disco);

    // stage clear overlay
    if (this.state === 'stageclear') {
      const a = Math.min(1, this.stageClearT / 0.35);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(8,7,13,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px "Cascadia Mono", Consolas, monospace';
      ctx.shadowColor = PALETTE.neonRed;
      ctx.shadowBlur = 26;
      ctx.fillStyle = PALETTE.neonRedBright;
      ctx.fillText(`STAGE ${this.stage + 1} CLEAR`, VIEW.width / 2, 300);
      ctx.shadowBlur = 0;
      ctx.font = '17px "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`+${SCORE.stageBonus} BONUS · CHASSIS REPAIRED +1`, VIEW.width / 2, 338);
      ctx.fillStyle = PALETTE.silver;
      ctx.font = '14px "Cascadia Mono", Consolas, monospace';
      ctx.fillText(
        this.stage === 0 ? 'SIGNAL LOCKED - BLUNTBORG TRAIL AHEAD' : 'SIGNAL LOCKED - OVERSEER PRIME TERRITORY AHEAD',
        VIEW.width / 2, 368);
      ctx.restore();
    }

    // finale title overlay
    if (this.state === 'party' && this.party.t > 6.8) {
      const a = Math.min(1, (this.party.t - 6.8) / 0.8);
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
      ctx.fillText('Bongdroid & Bluntborg - and the whole chili-dog crew', VIEW.width / 2, 206);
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

    // A pad press is not a real browser gesture, but browsers that do count it
    // will start audio here; the rest get the hint toast below.
    if (s.padGesture) {
      this.audio.ensure();
      this.music.unlock();
    }
    if (!this._musicHinted && !this.music.started && !this.music.failed && !this._autoMode) {
      this._musicHintT += dtReal;
      if (this._musicHintT > 2.5) {
        this._musicHinted = true;
        this.screens.toast('Browser rule: one click or keypress starts the music');
      }
    }

    // autotest scripted input (opt-in via ?autotest)
    if (this._auto && !this._auto.done) this._autotestInput(s);

    // carry edge flags so a press is never lost on frames that run no physics step
    if (s.jumpPressed) this._carry.jump = true;
    if (s.shootPressed) this._carry.shoot = true;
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
        shootHeld: s.shootHeld,
        shootPressed: first ? this._carry.shoot : false,
        mouseShoot: s.mouseShoot,
        aimX: s.aimX,
        aimY: s.aimY,
        aimActive: s.aimActive,
        pausePressed: first ? this._carry.pause : false,
        mutePressed: first ? this._carry.mute : false,
      });
      if (first) {
        this._carry.jump = false;
        this._carry.shoot = false;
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
  // Modes: ?autotest (default: scripted stage-1 run),
  //   ?autotest=party    (jump to the finale, verify it reaches the results screen),
  //   ?autotest=boss     (stand in the arena and blaster OVERSEER PRIME down),
  //   ?autotest=gameover (teleport onto spikes with 1 life, verify game over).

  _initAutotest() {
    window.__errors = [];
    window.onerror = (msg, _src, line) => { window.__errors.push(`${msg} @${line}`); };
    window.addEventListener('unhandledrejection', (e) => window.__errors.push(`promise: ${e.reason}`));
    let mode = new URLSearchParams(location.search).get('autotest') || 'run';
    if (mode === '1' || mode === 'true') mode = 'run'; // ?autotest=1 alias
    this._auto = { frame: 0, done: false, mode };
    this.startRun();
    if (mode === 'party') {
      // straight to the finale: stage 3, boss already down, player near the plaza
      this._startStage(2);
      this.player.x = 5150;
      this.player.y = GROUND_Y - this.player.h;
      this.player.maxX = 5150;
      this.stats.distanceBase = 1400;
      this.stats.stagesCleared = 2;
      const boss = this.enemies.find((e) => e.type === 'boss');
      boss.hp = 1;
      boss.hit();
      this._onBossDefeated(boss);
    } else if (mode === 'boss') {
      // real boss fight: stand in the arena (invulnerable) and hold fire
      this._startStage(2);
      this.player.x = 4680;
      this.player.y = GROUND_Y - this.player.h;
      this.player.maxX = 4680;
      this.stats.distanceBase = 1400;
      this.stats.stagesCleared = 2;
    } else if (mode === 'gameover') {
      this.stats.lives = 1;
      this.player.x = 1920; // onto the spike strip
      this.player.y = GROUND_Y - this.player.h;
    }
    if (mode === 'run') {
      // park the reticle on screen so headless shots show the aim UI
      this.input.mouse.active = true;
      this.input.mouse.x = 820;
      this.input.mouse.y = 480;
    }
  }

  _autotestInput(s) {
    if (this._auto.mode === 'boss') {
      s.moveX = 0;
      s.shootHeld = true;
      s.jumpPressed = false;
      s.jumpHeld = false;
      // keep the smoke test alive: the boss and its orbs can't kill us here
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 1);
      return;
    }
    s.moveX = 1;
    const ph = this._auto.frame % 45;
    s.jumpPressed = ph === 0;
    s.jumpHeld = ph < 10;
  }

  _autotestTick() {
    this._auto.frame++;
    const targets = { party: 720, boss: 900, gameover: 120 };
    const target = targets[this._auto.mode] || 420;
    if (this._auto.frame < target) return;
    this._auto.done = true;

    let pass = window.__errors.length === 0;
    let extra = '';
    if (this._auto.mode === 'party' || this._auto.mode === 'boss') {
      const resultsVisible = !document.getElementById('screen-results').classList.contains('hidden');
      const total = document.getElementById('res-total').textContent;
      extra = ` bossDown=${this.stats.bossDown} resultsVisible=${resultsVisible} total=${total}`;
      pass = pass && this.state === 'results' && resultsVisible && total !== '0' && this.stats.bossDown;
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