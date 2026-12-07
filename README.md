# Riverside Strikers — five-a-side football

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Hachiko66/riverside-strikers/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Hachiko66/riverside-strikers/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**Riverside Strikers** is a complete five-a-side football game that runs
offline in a desktop browser from static files — an entry in make.fun's
[best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600).

You are Riverside in blue. Harbour in red defends the other end. Two minutes
on the clock, most goals wins.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move your player (the ringed one) |
| SPACE | Shoot at goal — the ball rises as it flies |
| X or mouse click | Pass toward a teammate (click to aim the pass) |
| SHIFT (hold) | Sprint — drains stamina, which refills as you rest |
| P | Pause · M mute |

Control switches automatically: you always steer the Riverside player closest
to the ball, and the ball carrier when Riverside have it.

## What is in the game

- A full match: kickoff, a two-minute clock, goals, celebrations, full time,
  and play again — with a scoreboard that always shows score and time.
- Passing, pressing, shooting and stamina: shape a move, sprint into space,
  pass around a press, shoot from range.
- Feel: passes travel, shots rise over defenders, the crowd jumps and
  confetti falls when the ball crosses the line; a whistle ends the match.
- A goalkeeper who tracks the ball and rushes out, defenders who press and
  tackle, teammates who make runs into space.
- Deterministic: a seeded simulation on a fixed 60 Hz step, so the same
  match plays the same way twice. Synthesized WebAudio sounds, no files.
- Original art, names and code — plain canvas 2D, no libraries, no network.

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser — it plays from
`file://` too.

## Layout

- `game/` — the playable game: `index.html` plus `src/` (one job per file:
  `config`, `random`, `input`, `teams`, `physics`, `ai`, `world`, `render`,
  `sound`, `shots`, `main`)
- `main.ts` — the make.fun hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game (title, play, goal, full time)
- `shots.json` — the screenshot plan `playtest.ts` follows
- `playtest.ts` — end-to-end playtest: staged scenes, live input, `file://`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
