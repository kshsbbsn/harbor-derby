# Harbor Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kshsbbsn/harbor-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kshsbbsn/harbor-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original five-a-side soccer game built for the make.fun bounty
**“Make the best soccer game”** (`best-soccer-game-20261207-1600`).

Under the harbor lights, the **Ember Foxes** meet the **Tide Sharks** for a
two-half derby. You play the ringed Fox: dribble, pass, chip and shoot your
way through a pressing defence, mind your stamina on the sprint, and beat a
keeper who reads your shots. The crowd sways, jumps and roars when the ball
crosses the line — and the match can end in a win, a loss, or a derby draw.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open
`http://localhost:8080` in desktop Chrome. No build step, no network requests.

- **WASD / arrow keys** — move (you control the ringed Fox nearest the ball)
- **Click** — pass toward the pointer, or shoot when you click near the goal
- **Space** — shoot · **C** — chip shot (lofted, drops late)
- **X / Z** — pass to the best-placed mate
- **Shift (hold)** — sprint, at the cost of stamina
- **P / Esc** — pause · **M** — mute · **R** — restart the match

Two 90-minute halves on an accelerated clock, kick-offs after every goal,
throw-ins, half-time, and a full-time screen with the derby result and your
match stats.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code, taken in headless Chrome via `node take-shots.mjs` (see `shots.json` for
the staged scenes: kick-off, mid-match, goal celebration, full time).

## Layout

- `game/index.html` + `game/src/` — the game (ES modules, canvas 2D, synthesised WebAudio)
  - `config.js` — tuning, teams, colours
  - `random.js` — seeded RNG and small math helpers
  - `input.js` — keyboard + mouse
  - `audio.js` — synthesised kicks, whistles, crowd and goal horn
  - `physics.js` — ball and player movement, posts, trapping
  - `ai.js` — pressing, marking, support runs, goalkeeping, distribution
  - `world.js` — the match: phases, clock, goals, restarts, human actions
  - `crowd.js` — the stands, the jump, the confetti
  - `render.js` — pitch, players, ball, scoreboard, banners
  - `shots.js` — the staged scenes for the entry's screenshots
  - `main.js` — boot + fixed-step game loop
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the kit unchanged
- `serve.ts` — tiny static server for local play-testing

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
