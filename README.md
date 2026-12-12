# BONGDROID: Reunion Run

A 2D side-scrolling platformer you play as **Bongdroid** — a robot who is *very* stoned
(half-lidded eyes, lazy wobble, permanent smoke trail). Fight past small security droids,
plasma pits, spike strips and timing lasers on **Reunion Route 7** to reach your partner
**Bluntborg**. When you reunite: party, confetti, and a shared bong. Score-based, with a
leaderboard for you and your friends.

- **Zero dependencies** — vanilla JS + canvas, no build step, no frameworks.
- **Procedural art** — every visual is drawn in code: deep neon red + shiny matte silver.
- **Synthesized audio** — SFX and music are generated with WebAudio, no audio files.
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
| Keyboard | `A`/`D` or `←`/`→` move · `Space`/`W`/`↑` jump · `P`/`Esc` pause · `M` mute |
| Mouse | click = jump (menus are point-and-click) |
| Gamepad | stick/d-pad move · `A` jump · `Start` pause · d-pad + `A` navigate menus |

Jump is variable-height (release early for a short hop), with coyote time and jump
buffering, so it feels forgiving. Stomp droids from above for bonus points; touching
them any other way (or lasers, spikes, plasma) costs a chassis cell. You have 3.

## Scoring

| Source | Points |
| --- | --- |
| Distance covered | 1 pt per 10 px |
| Ember pickup | +50 |
| Golden roach (hidden, risky spot) | +420 |
| Droid stomp | +150 |
| Reunion bonus (reach Bluntborg) | +1000 |
| Time bonus | +5 per second under 240 s |

Checkpoints light up as you pass them; falling in plasma or losing all 3 chassis cells
ends the run (game over still submits your score).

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
css/style.css         neon UI theme
js/
  main.js             game loop, states, collisions, scoring, party cutscene
  config.js           tuning constants, palette, leaderboard endpoint
  input.js            keyboard + mouse + gamepad -> one input snapshot
  audio.js            WebAudio SFX + step-sequencer music (menu/game/party)
  art.js              all procedural drawing (robots, level, parallax background)
  level.js            "Reunion Route 7" level data + moving solids + lasers
  player.js           Bongdroid physics (coyote, buffer, variable jump, smoke)
  enemy.js            Sweeper + Drone droids
  physics.js          AABB collision helpers (one-way platforms included)
  camera.js           follow camera with lookahead + shake
  particles.js        smoke, sparks, confetti, score popups
  hud.js              score / chassis / progress overlay
  screens.js          DOM screens + gamepad menu navigation
  leaderboard.js      local board + optional online board client
server/leaderboard.js zero-dependency Node server (static + API)
scripts/check.js      syntax check all files   (npm run check)
scripts/test.js       logic smoke tests        (npm test)
```

## Tuning

Everything is in `js/config.js`: gravity, jump feel, scoring values, lives, palette.
Level geometry is plain data in `js/level.js` (ground/platform/plasma/spike/laser
helpers) — add a platform or move a drone by editing one line.

## Dev notes

- `npm run check` — syntax-checks every JS file.
- `npm test` — logic tests (level sanity, physics, laser timing, name sanitizing).
- `?autotest=1` — headless smoke mode: the game plays itself for ~7 s and writes
  `PASS/FAIL` + progress into the document title (used for CI-style checks with a
  headless browser).
