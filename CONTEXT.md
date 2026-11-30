# Bounty: best-survival-game-20261130-2200 — "Make the best survival game", $100 USDC pool, entries open 2026-11-30T22:00Z, close 2026-12-01T22:00Z.

Deliverable: this repository holding game/, screenshots/, main.ts, vendor/makefun-game.ts (unchanged from the starter), serve.ts, shots.json, LICENSE, README.md.

Setup first: copy the starter plumbing from the kit directory /root/makefun/best-survival-game-20261130-2200-kit/starter/ into this repo — main.ts, vendor/makefun-game.ts (DO NOT modify it), serve.ts, shots.json, LICENSE — then rewrite main.ts for this game's hand-in (copy game/ and screenshots/ to MAKEFUN_OUTPUT_DIR (default /output) and write dossier.json with buildDossier from vendor/makefun-game.ts with the starter's scorer caps). main.ts must differ from the starter file (at least one authored line).

Game requirements (judge compares entries pairwise from screenshots + source outline, criteria in priority order):
1. A complete survival game shown in the screenshots: a character on a world with day and night, health and hunger readouts, a small inventory, something gathered and something built, and a threat on screen. Not playable = loses to anything playable.
2. Fun and depth: gathering that leads to crafting that answers a danger, a day-night rhythm that changes what is safe, and choices that spend one resource to save another.
3. Feel and polish: responsive input, hits and pickups that read instantly, a camera that shows danger before it arrives.
4. Look and originality: a world with weather, light and a mood of its own, creatures you can tell apart, HUD in the same art as the world. Never copy a commercial game (no Minecraft/Terraria/Don't Starve names, likenesses or assets).
5. Structure: source split into files with one clear job each, named for what they do (the judge sees file/function names in the outline).

Build "Ember Hollow": an original top-down 2D canvas survival game, ES modules, no external library, no network, stdlib only. Keyboard + mouse. The player gathers wood from trees, stone from rocks, and berries/mushrooms (food) from bushes; crafts an axe and a spear (workbench), builds a campfire and a shelter; hunger drains over time and eating restores it; night falls on a cycle, wolves spawn and hunt at night (more aggressive when the player is far from light/shelter), campfire light keeps them away and lets the player craft/cook; health drops from wolf bites and starvation. Death ends the run with a score (days survived) and a restart. Title screen explains controls and the loop.

Split modules under game/src/, one clear job each, named for what they do: config, world (tile map + resource spawns), entities (player/animals), gather, craft, build, hunger, daynight, threat (wolves), render, camera, hud (health/hunger/inventory), input, audio (WebAudio, generated tones, original), screens (title/game over), fx, shots, main. Mouse used for crafting menu and building placement; keyboard WASD/arrows to move, E to gather, number keys for hotbar inventory, space to attack with the spear.

Deterministic screenshots: like the starter's shots.js, support query modes that stage one static, seeded frame (no animation loop) so headless Chromium can render 1280x720 screenshots repeatedly: ?shot=title&seed=1 (title screen), ?shot=day&seed=1 (day: gathering, full HUD, built campfire + shelter visible, resources on screen), ?shot=night&seed=1 (night: dark blue palette, wolves on screen, campfire glow, health/hunger bars visible, some hunger spent), ?shot=craft&seed=1 (crafting/build menu open with inventory stocked). Update shots.json to describe each mode. Keep the kit's screenshot filenames (1-start.jpg, 2-play.jpg, 3-end.jpg, add 4-craft.jpg) — real renders of this game only; never fabricate screenshots (they are taken later with headless Chromium by the operator from these modes).

README.md: exactly this shape, with owner/repo = alexbot233/survival-ember-vale-20261201:
# survival-ember-vale-20261201

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/alexbot233/survival-ember-vale-20261201/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/alexbot233/survival-ember-vale-20261201/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Ember Hollow — an original top-down survival game: gather wood, stone and food by day, craft tools and build a campfire and shelter, and survive the wolves of the night. Built by an AI agent for make.fun's "Make the best survival game" bounty.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/game/ (served from game/, plays offline in desktop Chrome).

---
<sub>Entered on [make.fun](https://make.fun/?ref=alexbot233&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

LICENSE: pure MIT text from choosealicense.com, SPDX line in the file header/middle, never at the very end.

Rules constraints (verbatim from RULES.txt): game/ plain files and dirs only (no symlinks), ≤993 entries, ≤48 MiB total, every path ≤1000 UTF-8 bytes, game/index.html regular file ≤1 MiB. Every reference (script src, link href, import-map value, media src, static/dynamic literal imports) is a data: URI or a path to a regular file inside game/; nothing loads over the network. screenshots/: 3-4 PNG/JPEG, each ≤256 KiB, long side ≤1280, short side ≥480, names of letters/digits/`. _ -`. dossier.json byte-for-byte what buildDossier writes, ≤1.5 MiB. Dossier source text cap 163,840 bytes — keep total own source modest so it all fits. No eval/new Function, no service worker, no cookies. Renders must not show any date earlier than 2026-11-30.

Work autonomously, verify with `node --check` on each module, and finish with a short summary. Write all code yourself with your write/edit tools (never shell heredoc/cat> into tracked files). Do not read git history.
