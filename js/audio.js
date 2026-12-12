// WebAudio: synthesized SFX + a small step-sequencer music engine.
// No audio files - everything is generated, keeping the game fully static.

const NOTE = {
  A1: 55.00, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00,
  A2: 110.00, B3: 246.94, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.00,
  A3: 220.00, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00,
  A4: 440.00, C5: 523.25, E5: 659.25, G5: 783.99, A5: 880.00,
};

// Music modes: chord progressions (one chord per bar, 8 eighth-note steps/bar).
const MODES = {
  menu: {
    bpm: 84,
    bass: ['A2', 'A2', 'F2', 'F2', 'C3', 'C3', 'G2', 'G2'],
    pad: [['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['F3', 'A3', 'C4'],
          ['C4', 'E4', 'G4'], ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['G3', 'B3', 'D4']],
    arp: ['A4', 'C5', 'E5', 'G5'],
    arpEvery: 4,
    hat: false,
  },
  game: {
    bpm: 108,
    bass: ['A2', 'A2', 'F2', 'F2', 'C3', 'C3', 'G2', 'G2'],
    pad: [['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['F3', 'A3', 'C4'],
          ['C4', 'E4', 'G4'], ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['G3', 'B3', 'D4']],
    arp: ['A4', 'E5', 'C5', 'G4'],
    arpEvery: 2,
    hat: true,
  },
  party: {
    bpm: 126,
    bass: ['A2', 'C3', 'F2', 'G2', 'A2', 'C3', 'E3', 'G2'],
    pad: [['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['G3', 'B3', 'D4'],
          ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['E3', 'G3', 'B3'], ['G3', 'B3', 'D4']],
    arp: ['A4', 'C5', 'E5', 'A5', 'G5', 'E5', 'C5', 'A4'],
    arpEvery: 1,
    hat: true,
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.volumeScale = 1;    // user volume slider (0..1), scales everything
    this.mode = null;         // current music mode name
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._ducked = false;
  }

  /** Must be called from a user gesture (click/keydown) at least once. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9 * this.volumeScale;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this._ducked ? 0.25 : 1.0;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9 * this.volumeScale, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  /** User volume slider 0..1 - scales music + SFX (mute still overrides). */
  setVolumeScale(scale) {
    this.volumeScale = Math.max(0, Math.min(1, scale));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9 * this.volumeScale, this.ctx.currentTime, 0.02);
    }
  }

  setDucked(ducked) {
    this._ducked = ducked;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(ducked ? 0.25 : 1.0, this.ctx.currentTime, 0.08);
    }
  }

  // ---------- SFX ----------

  play(name) {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'jump':
        this._tone({ type: 'square', f0: 200, f1: 330, dur: 0.14, gain: 0.10, at: t });
        break;
      case 'stomp':
        this._noise({ dur: 0.12, gain: 0.18, freq: 900, at: t });
        this._tone({ type: 'sine', f0: 420, f1: 90, dur: 0.18, gain: 0.22, at: t });
        break;
      case 'ember':
        this._tone({ type: 'sine', f0: 880, f1: 880, dur: 0.07, gain: 0.12, at: t });
        this._tone({ type: 'sine', f0: 1318.5, f1: 1318.5, dur: 0.10, gain: 0.12, at: t + 0.06 });
        break;
      case 'golden':
        [880, 1108.7, 1318.5, 1760].forEach((f, i) =>
          this._tone({ type: 'triangle', f0: f, f1: f, dur: 0.12, gain: 0.12, at: t + i * 0.07 }));
        break;
      case 'hurt':
        this._tone({ type: 'sawtooth', f0: 300, f1: 100, dur: 0.25, gain: 0.16, at: t });
        this._noise({ dur: 0.15, gain: 0.10, freq: 500, at: t });
        break;
      case 'checkpoint':
        this._tone({ type: 'triangle', f0: 659.25, f1: 659.25, dur: 0.09, gain: 0.12, at: t });
        this._tone({ type: 'triangle', f0: 987.77, f1: 987.77, dur: 0.14, gain: 0.12, at: t + 0.08 });
        break;
      case 'click':
        this._tone({ type: 'square', f0: 700, f1: 700, dur: 0.05, gain: 0.06, at: t });
        break;
      case 'party':
        // little fanfare
        [NOTE.A4, NOTE.C5, NOTE.E5, NOTE.A5, NOTE.E5, NOTE.A5].forEach((f, i) =>
          this._tone({ type: 'triangle', f0: f, f1: f, dur: 0.16, gain: 0.13, at: t + i * 0.11 }));
        break;
      case 'gameover':
        [NOTE.A4, NOTE.F4, NOTE.D4, NOTE.A3].forEach((f, i) =>
          this._tone({ type: 'sawtooth', f0: f, f1: f * 0.98, dur: 0.22, gain: 0.10, at: t + i * 0.18 }));
        break;
      case 'giggle': {
        // hee-hee-hee: four quick blips, rising and wobbly
        const base = 620 + Math.random() * 120;
        [0, 0.09, 0.17, 0.26].forEach((dt, i) => {
          const f = base * (1 + i * 0.12) * (1 + (Math.random() - 0.5) * 0.06);
          this._tone({ type: 'square', f0: f, f1: f * 1.15, dur: 0.06, gain: 0.055, at: t + dt });
        });
        break;
      }
      case 'blaster':
        this._tone({ type: 'square', f0: 1250, f1: 280, dur: 0.11, gain: 0.10, at: t });
        this._noise({ dur: 0.05, gain: 0.06, freq: 3200, at: t });
        break;
      case 'zap':
        this._tone({ type: 'square', f0: 480, f1: 1250, dur: 0.08, gain: 0.09, at: t });
        this._noise({ dur: 0.06, gain: 0.07, freq: 2000, at: t });
        break;
      case 'bosshit':
        this._tone({ type: 'square', f0: 170, f1: 70, dur: 0.18, gain: 0.14, at: t });
        this._noise({ dur: 0.12, gain: 0.10, freq: 420, at: t });
        break;
      case 'bossdown':
        this._noise({ dur: 0.7, gain: 0.20, freq: 300, at: t });
        this._tone({ type: 'sawtooth', f0: 210, f1: 38, dur: 0.9, gain: 0.16, at: t });
        this._tone({ type: 'square', f0: 90, f1: 30, dur: 1.1, gain: 0.10, at: t + 0.15 });
        break;
      case 'crunch':
        this._noise({ dur: 0.09, gain: 0.09, freq: 1300, at: t });
        this._noise({ dur: 0.06, gain: 0.06, freq: 700, at: t + 0.07 });
        break;
      case 'firework':
        this._noise({ dur: 0.05, gain: 0.08, freq: 2500, at: t });
        this._tone({ type: 'sine', f0: 380, f1: 1300, dur: 0.3, gain: 0.05, at: t + 0.02 });
        break;
      case 'cage':
        [NOTE.E4, NOTE.A4, NOTE.C5].forEach((f, i) =>
          this._tone({ type: 'triangle', f0: f, f1: f, dur: 0.12, gain: 0.11, at: t + i * 0.08 }));
        break;
      case 'stageclear':
        [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5].forEach((f, i) =>
          this._tone({ type: 'triangle', f0: f, f1: f, dur: 0.14, gain: 0.11, at: t + i * 0.10 }));
        break;
      default: break;
    }
  }

  _tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.1, gain = 0.1, at = 0 }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(at); osc.stop(at + dur + 0.02);
  }

  _noise({ dur = 0.1, gain = 0.1, freq = 1000, at = 0 }) {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter); filter.connect(g); g.connect(this.sfxGain);
    src.start(at); src.stop(at + dur + 0.02);
  }

  // ---------- Music sequencer ----------

  startMusic(mode) {
    if (this.mode === mode && this._timer) return;
    this.stopMusic();
    if (!this.ensure()) return;
    this.mode = mode;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.06;
    this._timer = setInterval(() => this._schedule(), 60);
    this._schedule();
  }

  stopMusic() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
    this.mode = null;
  }

  _schedule() {
    if (!this.ctx || !this.mode || this.muted) return;
    if (this.ctx.state !== 'running') {
      // context not unlocked yet (no user gesture): keep time synced, schedule nothing
      this._nextTime = this.ctx.currentTime + 0.06;
      return;
    }
    const m = MODES[this.mode];
    if (!m) return;
    const stepDur = 60 / m.bpm / 2; // eighth notes
    const lookahead = 0.25;
    while (this._nextTime < this.ctx.currentTime + lookahead) {
      this._playStep(m, this._step, this._nextTime, stepDur);
      this._step = (this._step + 1) % (m.bass.length * 8);
      this._nextTime += stepDur;
    }
  }

  _playStep(m, step, at, stepDur) {
    const bar = Math.floor(step / 8) % m.bass.length;
    const inBar = step % 8;

    // Bass: root on every eighth, octave lift on the 4th.
    const bassF = NOTE[m.bass[bar]] || 110;
    const f = inBar === 3 || inBar === 7 ? bassF * 2 : bassF;
    this._mTone({ type: 'triangle', f0: f, f1: f, dur: stepDur * 0.9, gain: 0.16, at });

    // Pad: sustained chord at the top of each bar (two detuned saws, lowpassed).
    if (inBar === 0) {
      const chord = m.pad[bar] || [];
      for (const n of chord) {
        const nf = NOTE[n] || 220;
        this._mTone({ type: 'sawtooth', f0: nf, f1: nf, dur: stepDur * 7.6, gain: 0.028, at, lp: 750, detune: 6 });
        this._mTone({ type: 'sawtooth', f0: nf, f1: nf, dur: stepDur * 7.6, gain: 0.028, at, lp: 750, detune: -6 });
      }
    }

    // Arp sparkles.
    if (m.arp && inBar % m.arpEvery === 0) {
      const idx = (step / m.arpEvery) % m.arp.length;
      const af = NOTE[m.arp[idx]] || 440;
      this._mTone({ type: 'square', f0: af, f1: af, dur: stepDur * 0.5, gain: 0.035, at, lp: 2400 });
    }

    // Hat.
    if (m.hat) {
      this._mNoise({ dur: inBar % 2 === 1 ? 0.05 : 0.025, gain: inBar % 2 === 1 ? 0.03 : 0.018, at });
    }
  }

  _mTone({ type, f0, f1, dur, gain, at, lp = 0, detune = 0 }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, at + dur);
    if (detune) osc.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let node = osc;
    if (lp) {
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = lp;
      node.connect(filt); node = filt;
    }
    node.connect(g); g.connect(this.musicGain);
    osc.start(at); osc.stop(at + dur + 0.05);
  }

  _mNoise({ dur, gain, at }) {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 6000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filt); filt.connect(g); g.connect(this.musicGain);
    src.start(at); src.stop(at + dur + 0.02);
  }
}
