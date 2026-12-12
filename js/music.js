// Background music player: real .ogg files from music/, played as a looping
// playlist through one <audio> element.
//
// Browser rules this has to live with:
//  - no playback before a user gesture -> main.js calls unlock() from its
//    existing pointerdown/keydown unlock listener (kept for the whole session).
//  - Safari can't play Vorbis/.ogg -> on a load error we flag `failed` and the
//    game falls back to the synthesized sequencer in audio.js.
//  - mute/pause are driven by the game (setMuted / setDucked).

export class MusicPlayer {
  /**
   * @param {string[]} tracks list of audio file URLs
   * @param {object} opts { volume, duckVolume, disabled }
   */
  constructor(tracks, opts = {}) {
    // Safari/iOS can't decode Vorbis: point them at the mp3 copies instead of
    // going silent. If nothing is playable, flag `failed` so main.js falls
    // back to the synthesized sequencer.
    const list = this._supportsOgg(tracks) ? tracks : (opts.fallbackTracks || []);
    this.tracks = (list || []).filter(Boolean);
    this.volume = opts.volume ?? 0.45;
    this.duckVolume = opts.duckVolume ?? 0.12;
    this.disabled = !!opts.disabled;

    this.mode = null;        // 'menu' | 'game' | 'party' (last requested state)
    this.index = 0;          // current track index
    this.started = false;    // playback unlocked by a user gesture
    this.muted = false;
    this.ducked = false;
    this.volumeScale = 1;    // user volume slider (0..1)
    this.failed = false;     // files can't play here -> use synth fallback

    this.el = null;
    this._fadeTimer = null;

    if (!this.disabled && this.tracks.length === 0) this.failed = true;
    if (!this.disabled && this.tracks.length > 0) this._createEl();
  }

  /** Can this browser decode Vorbis in an Ogg container? */
  _supportsOgg(tracks) {
    if (!tracks || tracks.length === 0) return true;
    try {
      const a = document.createElement('audio');
      return !!a.canPlayType('audio/ogg; codecs="vorbis"');
    } catch {
      return true;
    }
  }

  _createEl() {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = this._targetVolume();
    el.addEventListener('ended', () => this._advance());
    el.addEventListener('error', () => {
      this.failed = true;
      this._halt();
    });
    this.el = el;
  }

  _targetVolume() {
    if (this.muted) return 0;
    return (this.ducked ? this.duckVolume : this.volume) * this.volumeScale;
  }

  /** Mode -> preferred track. Menu/party favor track 1, gameplay track 2. */
  _trackForMode(mode) {
    if (mode === 'game' && this.tracks.length > 1) return 1;
    return 0;
  }

  /** Call from a user gesture (click/keydown). Starts playback if allowed. */
  unlock() {
    if (this.disabled || this.failed || !this.el || this.started) return;
    this.started = true;
    this._play(this._trackForMode(this.mode));
  }

  /** Point the background music at a game state. Same track => no restart. */
  setMode(mode) {
    if (this.disabled || this.failed || !this.el) return;
    this.mode = mode;
    if (!this.started) return; // will start on unlock()
    const idx = this._trackForMode(mode);
    if (idx === this.index && !this.el.paused) return;
    this._play(idx);
  }

  _play(idx) {
    this.index = ((idx % this.tracks.length) + this.tracks.length) % this.tracks.length;
    this.el.src = this.tracks[this.index];
    const p = this.el.play();
    // Blocked-by-policy rejections are expected before the first gesture;
    // unlock() retries then. Anything else just gets swallowed here.
    if (p && p.catch) p.catch(() => {});
    this._fadeIn();
  }

  _advance() {
    if (this.disabled || this.failed || !this.el) return;
    this._play(this.index + 1);
  }

  /** Short fade-in so track switches aren't abrupt. */
  _fadeIn() {
    if (this._fadeTimer) clearInterval(this._fadeTimer);
    const el = this.el;
    const target = this._targetVolume();
    el.volume = 0;
    const t0 = performance.now();
    this._fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 600);
      el.volume = target * k;
      if (k >= 1) { clearInterval(this._fadeTimer); this._fadeTimer = null; }
    }, 30);
  }

  setDucked(ducked) {
    this.ducked = ducked;
    if (this.el) this.el.volume = this._targetVolume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.el) this.el.volume = this._targetVolume();
  }

  /** User volume slider 0..1 - scales the music files. */
  setVolumeScale(scale) {
    this.volumeScale = Math.max(0, Math.min(1, scale));
    if (this.el) this.el.volume = this._targetVolume();
  }

  /** Pause and forget position; a later gesture (unlock) restarts the music. */
  stop() {
    this._halt();
    this.started = false;
  }

  _halt() {
    if (this._fadeTimer) { clearInterval(this._fadeTimer); this._fadeTimer = null; }
    if (this.el) this.el.pause();
  }
}