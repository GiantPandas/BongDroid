// Global tuning constants, palette and leaderboard configuration.

export const VIEW = { width: 1280, height: 720 };

export const PHYSICS = {
  gravity: 2300,          // px/s^2
  moveSpeed: 340,         // px/s target ground speed
  accelGround: 3000,
  accelAir: 1800,
  friction: 2600,
  jumpVelocity: 850,      // px/s upward
  jumpCutMultiplier: 0.45,// release jump early -> shorter hop
  maxFallSpeed: 1500,
  coyoteTime: 0.10,       // s of grace after leaving a ledge
  jumpBufferTime: 0.12,   // s of grace before landing
  stompBounce: 560,       // px/s bounce after stomping a droid
  hurtKnockback: 320,
  hurtInvulnTime: 1.6,
  geyserBoost: 950,           // upward punt when a slime geyser catches you
};

export const SCORE = {
  ember: 50,
  goldenRoach: 420,       // hidden bonus orb
  stomp: 150,
  zap: 100,               // blaster kill
  boss: 2500,             // boss defeated
  stageBonus: 500,        // per stage cleared
  finish: 1000,
  timeLimit: 240,         // seconds; time bonus = max(0, timeLimit - elapsed) * perSecond
  timeBonusPerSecond: 5,
};

export const BOSS = {
  hp: 12,
  chargeSpeed: 430,
  volleyShots: 3,
  volleyCooldown: 1.7,
  idleCooldown: 1.3,
  orbSpeed: 270,
};

export const GAME = {
  lives: 3,
  stepDt: 1 / 60,         // fixed physics timestep
  maxStepsPerFrame: 5,
};

/**
 * Background music: real audio files played as a looping playlist.
 * Drop more tracks into music/ and list them here. ogg plays in
 * Chrome/Firefox/Edge; browsers that can't (Safari) automatically fall
 * back to the synthesized sequencer in audio.js.
 */
export const MUSIC = {
  tracks: ['music/jazz-droid-1.ogg', 'music/jazz-droid-2.ogg'],
  // Same tracks as mp3: browsers that can't decode Vorbis (Safari/iOS) play
  // these instead. Keep them in sync when you change the playlist.
  fallbackTracks: ['music/jazz-droid-1.mp3', 'music/jazz-droid-2.mp3'],
  volume: 0.45,          // background level under the SFX
  duckVolume: 0.12,      // while paused
};

export const PALETTE = {
  bgDeep: '#08070d',
  bgMid: '#140a16',
  bgFar: '#161018',
  neonRed: '#ff2244',
  neonRedBright: '#ff5470',
  neonRedDeep: '#7e0f2a',
  silver: '#dfe3ea',
  silverMid: '#9aa2b0',
  silverDark: '#4a5160',
  silverMatteTop: '#79808e',
  silverMatteBot: '#454c5a',
  ember: '#ff7a3c',
  gold: '#ffcf4d',
  mint: '#8affc3',        // Bluntborg's accent
  white: '#f4f6fa',
  smoke: '#b8bcc8',
  dark: '#0a0812',
};

/**
 * Leaderboard configuration.
 *
 * GitHub Pages is static-only, so there is no server code running there.
 * Out of the box the game keeps a LOCAL leaderboard in localStorage.
 *
 * To share one board among friends, deploy server/leaderboard.js somewhere
 * (Render / Fly.io / Railway free tiers, or any Node box) and set the
 * endpoint below, e.g. 'https://your-app.onrender.com/api'.
 * The game falls back to local scores whenever the endpoint is unreachable.
 */
export const LEADERBOARD = {
  endpoint: null, // e.g. 'https://your-app.onrender.com/api'
  topCount: 10,
};
