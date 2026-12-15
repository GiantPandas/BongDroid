# BONGDROID: Reunion Run

A 2D side-scrolling platformer you play as **Bongdroid** — the Poop Policeman, a mound of
poop in a police uniform who is *very* stoned (half-lidded eyes, lazy wobble, permanent
stink trail, loyal flies, random giggle fits). Fight or
blaster your way down **SEWER ROUTE 7** past three stages of gross sewer critters
(giant cockroaches, echolocating bats, mutant toads, gunk-spitting pipe rats), toxic
sludge pits, rusted rebar and timing lasers. Stage 3 ends in the **OVERSEER PRIME**
boss arena: drop the colossal mutant rat tyrant, the cage opens, and Bluntborg is
free for the full celebration — disco lights, fireworks, and the chili-dog crew.
Score-based, with a leaderboard for you and your friends.

- **Zero dependencies** — vanilla JS + canvas, no build step, no frameworks.
- **Procedural art** — every visual is drawn in code: grimy sewer stone, moss, slime
  and rust under sickly green light, with neon red kept as the danger accent.
- **Real background music** — your `.ogg` tracks loop as a playlist (`music/`), with a
  synthesized fallback for browsers that can't play them. SFX are synthesized (WebAudio).
- **Keyboard + mouse + gamepad** — standard gamepad mapping supported (Xbox/PS layouts).

## Play locally

ES modules require `http://` (opening `index.html` from disk won't work). The included
server does both jobs — serves the game *and* the leaderboard API:

```
node server/leaderboard.js
```

Then open **http://localhost:3000**. (Any static server works too, e.g.
`npx serve` or `python -m http.server` — but then the online leaderboard API isn't there,
and the game falls back to local scores.)

## Controls

| Device | Action |
| --- | --- |
| Keyboard | `A`/`D` or `←`/`→` move · `Space`/`W`/`↑` jump · `X`/`J` energy blaster · `P`/`Esc` pause · `M` mute |
| Mouse | move = aim reticle · left-click = aimed blaster · right-click = jump |
| Gamepad | left stick/d-pad move · **right stick = aim** · `A` jump · `X`/`B`/`RT` aimed blaster · `Start` pause · d-pad + `A` navigate menus |

Jump is variable-height (release early for a short hop), with coyote time and jump
buffering, so it feels forgiving. The **energy blaster** zaps critters from a distance
(+100 each) and is the *only* way to hurt the boss. Stomping critters from above also
works (+150) — except **quill roaches** and armored **brute roaches**: their plating makes
stomping hurt, zap them instead (brutes take two zaps). Touching a live critter (or lasers,
rebar, sludge, geysers) costs a chassis cell. You have 3; clearing a stage repairs one.

## Sewer hazards & critters

The sewer fights back in more ways than one:

- **Crumbling slabs** — rotten concrete that shakes apart ~0.6 s after you land on it and
  reforms a few seconds later. Keep moving.
- **Sweeping lasers** — beam emitters riding rusted floor tracks, sliding back and forth
  while they cycle on/off. Time your crossing twice: once for the sweep, once for the blink.
- **Slime geysers** — vent grates bubble as a warning, then erupt. The column hurts, but it
  also *punts* you skyward (~200 px) — sometimes the only way over a ledge.
- **Ceiling leeches** hang in the dark and drop the instant you pass underneath, then
  slither after you across the floor.
- **Brute roaches** are armored walls of chitin: two zaps to crack open (the pips above
  their heads count down), and they charge at 2.4× patrol speed when you crowd them.
- **Slug spitters** are stationary artillery lobbing *arcing* gunk orbs over gaps —
  standing still is death, and so is backing into a wall they're covering.

## Scoring

| Source | Points |
| --- | --- |
| Distance covered | 1 pt per 10 px |
| Ember pickup | +50 |
| Golden roach (hidden, risky spot) | +420 |
| Critter stomp | +150 |
| Critter zapped (blaster) | +100 |
| Stage clear bonus | +500 per stage |
| OVERSEER PRIME defeated | +2500 |
| Reunion bonus (finale) | +1000 |
| Time bonus | +5 per second under 720 s |

Checkpoints light up as you pass them; falling in the sludge or losing all 3 chassis cells
ends the run (game over still submits your score).

## Music

Drop audio files into `music/` and list them in `js/config.js`:

```js
export const MUSIC = {
  tracks: ['music/jazz-droid-1.ogg', 'music/jazz-droid-2.ogg'],
  fallbackTracks: ['music/jazz-droid-1.mp3', 'music/jazz-droid-2.mp3'],
  volume: 0.45,
  duckVolume: 0.12,
};
```

- Tracks loop as a playlist. Menu/finale favor track 1, gameplay track 2; track
  switches fade in gently and duck to 12% while paused.
- The **volume slider** on the menu scales music *and* SFX together, and is saved
  between sessions (`localStorage`).
- `.ogg` plays in Chrome/Firefox/Edge. Safari/iOS can't decode Vorbis, so identical
  `.mp3` copies in `music/` are used there automatically; if a browser could play
  neither, the built-in synthesized sequencer takes over. Nobody gets silence.
- **No sound until one click or keypress** — every browser blocks audio until the
  page receives a real user gesture, and gamepad buttons don't count. A controller-only
  player gets a one-time toast explaining this; one tap of any key or the mouse and
  the soundtrack starts for the whole session.
- Any format the browser supports works (`.mp3`, `.m4a`, `.wav`, `.flac`); just
  add the extension's MIME type in `server/leaderboard.js` if you use the local server.

## Leaderboard

GitHub Pages is **static-only** — it can't run server code — so the game ships with two
leaderboard modes:

1. **Local board (default, works on Pages out of the box):** scores are stored in
   `localStorage`, per device. Friends on the same machine share a board.
2. **Online board (shared by everyone):** deploy `server/leaderboard.js` to any small
   Node host — free tiers on **Render**, **Fly.io** or **Railway** work well — then set
   the endpoint in `js/config.js`:

   ```js
   export const LEADERBOARD = {
     endpoint: 'https://your-app.onrender.com/api', // <- your deployed server
     topCount: 10,
   };
   ```

   The server exposes `GET/POST /api/leaderboard` (JSON, CORS open, rate-limited,
   sanitized names, top 100 kept in `server/data/scores.json`). The game falls back to
   the local board automatically whenever the endpoint is unreachable.

## Deploy to GitHub Pages

1. Create a repo and push this folder (everything except `server/data/`).
2. **Settings → Pages → Deploy from a branch → `main` / root.**
3. Play at `https://<you>.github.io/<repo>/`.

Optional: also deploy `server/leaderboard.js` (it's a single file + `package.json`),
then point `LEADERBOARD.endpoint` at it and commit — now everyone shares one board.

## Project layout

```
index.html            page + DOM screens (menu, pause, game over, results)
css/style.css         neon UI theme + volume slider
music/                background music (.ogg playlist)
js/
  main.js             game loop, stage flow, boss fight, finale, scoring
  config.js           tuning constants, palette, music + leaderboard config
  input.js            keyboard + mouse + gamepad -> one input snapshot
  audio.js            WebAudio SFX + synthesized music fallback
  music.js            .ogg playlist player (fade, duck, mute, fallback flag)
  art.js              all procedural drawing (sewer level, poop cop, critters, boss, crew)
  level.js            three stages of level data + moving solids + lasers
  player.js           Bongdroid (the poop policeman) physics: coyote, buffer,
                      variable jump, stink trail, giggles
  enemy.js            sewer critters (roach/bat/toad/pipe rat) + OVERSEER PRIME
  physics.js          AABB collision helpers (one-way platforms included)
  camera.js           follow camera with lookahead + shake
  particles.js        smoke, sparks, confetti, fireworks, crumbs, score popups
  hud.js              score / chassis / stage / progress overlay
  screens.js          DOM screens + gamepad menu navigation + volume slider
  leaderboard.js      local board + optional online board client
server/leaderboard.js zero-dependency Node server (static + API)
scripts/check.js      syntax check all files   (npm run check)
scripts/test.js       logic smoke tests        (npm test)
```

## Tuning

Everything is in `js/config.js`: gravity, jump feel, scoring values, lives, boss HP,
palette, music tracks. Level geometry is plain data in `js/level.js` (ground/platform/
plasma/spike/laser helpers) — add a platform or move a bat by editing one line.

## Dev notes

- `npm run check` — syntax-checks every JS file.
- `npm test` — logic tests (three-stage level sanity, physics, laser timing, name
  sanitizing, music files exist).
- `?autotest=1` — headless smoke modes: the game plays itself and writes `PASS/FAIL`
  into the document title. Modes: default (stage-1 run), `=party` (finale reaches the
  results screen), `=boss` (blaster the boss down for real), `=gameover` (death screen).
  Used for CI-style checks with a headless browser.
