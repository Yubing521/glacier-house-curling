# Glacier House — Aurora Curling Championship

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Yubing521/glacier-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Yubing521/glacier-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete, original curling match in a single browser page, played from
above under the aurora. You skip **Ruby** against the **Sapphire** AI
skip over six ends of six stones each: draw to the button, tuck a guard
in front of the house, freeze onto the shot stone, or call the takeout
and clear them out. The hammer — last stone of the end — passes to the
team that did not score, a blank end keeps it, and a tied match goes to
an extra end.

Stones slide, curl late as they slow, and collide like granite. Choose
an in-turn or out-turn, set the weight on the meter, then sweep: hold
the mouse and your sweepers scrub a glossy brush trail into the ice so
the stone runs farther and straighter, while your skip shouts the call.
The Sapphire skip reads the house, sketches draws, guards, freezes and
takeouts, slides each candidate through the same physics headlessly,
and plays the line that leaves the best house — difficulty is honest
aiming error, never a dumber plan. Hog-line and free-guard-zone rules
are enforced, counting stones wear gold stars, and a broadcast HOUSE
CAM watches the rings. No libraries, no assets, no network: every shape
and sound is drawn and synthesised by the game's own code.

## How to play

Open `game/index.html` in a desktop browser (or serve the `game/`
folder with any static server, e.g. `node serve.ts`). Click **START THE
MATCH**; you win the toss and hold the hammer in End 1.

## Controls

| Input | Action |
| --- | --- |
| Mouse move | Aim the delivery line |
| Hold mouse / SPACE, release | Charge weight, deliver the stone |
| Hold mouse / SPACE while sliding (or scrub the mouse) | Sweep — farther and straighter |
| Q / E | Out-turn / in-turn curl |
| 1 / 2 / 3 | Shot call: guard / draw / takeout weight |
| ← / → | Fine aim |
| F | Speed ×1 / ×2.5 |
| P or Esc | Pause |
| H | Help |
| M | Mute / unmute |
| R | Restart from the pause / champion screens |

## Layout

- `game/index.html` — the 1280×720 stage shell.
- `game/src/rink-geometry-and-teams.js` — sheet lines, house, teams, match format.
- `game/src/stone-physics-and-collisions.js` — slide, late curl, sweeping effect, granite collisions, headless simulation.
- `game/src/match-state-and-rules.js` — ends, hammer, hog line, free guard zone, house scoring, extra end.
- `game/src/ai-skip-strategy.js` — the Sapphire skip: candidate shots, simulation search, house evaluation.
- `game/src/sweeping-brush-trail.js` — sweep input, glossy brush trail, ice chips.
- `game/src/ice-sheet-and-arena-render.js` — aurora arena, pebbled sheet, stones, curlers, HOUSE CAM.
- `game/src/hud-scoreboard-and-shot-banner.js` — scoreboard, end/hammer panel, weight meter, banners, screens.
- `game/src/audio-synth-crowd-and-stone.js` — synthesised rumble, clacks, brooms, crowd and chimes.
- `game/src/shot-poses-for-screenshots.js` — deterministic match moments for the screenshots.
- `game/src/main.js` — match state machine, input, render loop.
- `screenshots/` — four real renders of the game (cover first).
- `main.ts` — copies `game/` and `screenshots/` out and writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
