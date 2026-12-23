---
title: How I built a platformer where your dead bodies are the puzzle
description: A devlog on Trust Issues, a browser troll platformer: a DOM-free simulation, a fixed 120 Hz step, solid corpses, and a test harness that proves each level needs its deaths.
date: 2026-12-22
updated: 2026-12-23
kind: games
tags: Devlog, Game physics, JavaScript
cover: /games/img/og-trust-issues.jpg
game: trust-issues
---

[Trust Issues](/games/trust-issues) is a troll platformer with one rule that changes everything: when you die, your body stays in the level, and it is solid. You use your own corpses as bridges, step stools and weights for pressure plates.

The idea is simple to say and surprisingly fiddly to build. This post covers the parts that mattered most. It is plain JavaScript, no engine, and it runs in the browser.

## 1. Keep the simulation away from the screen

The first decision was to split the game into two halves:

- **The simulation** (`sim.js`) knows about tiles, the player, traps and bodies. It has no DOM, no canvas and no audio. It takes inputs (left, right, jump) and advances time.
- **The game** draws whatever the simulation says and plays sounds for the events it emits (death, plop, gate opening).

Because the simulation never touches the browser, the same file runs in Node. That one decision made the most important tool in the project possible: automated level tests (more on that below).

## 2. A fixed time step

Platformers feel bad when physics depends on frame rate. A jump that clears a gap at 60 fps should clear it at 144 fps too. So the simulation always steps at a fixed **120 Hz** (`DT = 1/120`), and the renderer runs as many steps as real time requires.

Two small forgiveness timers make the controls feel kind without the player noticing:

- **Coyote time** (0.09 s): you can still jump just after running off a ledge.
- **Jump buffer** (0.12 s): a jump pressed just before landing still counts.

## 3. Bodies are just boxes, with a few rules

A dead player becomes an axis-aligned box the same size as the player (20 by 26 pixels). Bodies fall with gravity, stack on each other, ride moving platforms and press plates, exactly like the player. The interesting part was the edge cases:

- **Not every death leaves a body.** Falling off the map does not. Spikes and crushers do. A crusher leaves a flat "pancake" body, which slides down to the floor so it does not float.
- **Walking over bodies.** A pile of bodies is bumpy. The player can step up small ledges (11 pixels), so walking across a pancake feels smooth instead of snagging.
- **Do not trap the player at spawn.** When you respawn, any body sitting right on the start point is removed, and the rest are nudged out of solid tiles.
- **A cap.** The level keeps at most 60 bodies. Past that, the oldest one disappears.

## 4. Traps reset, bodies stay

On every respawn the level resets: floors come back, spikes retract, doors return. Bodies do not. That asymmetry is the whole game. It is also why a trap must always fire the same way: the player is building knowledge, and their pile of bodies is the proof of it.

Gates tied to pressure plates have one extra rule: a gate will not close while any body (or the player) is inside it. Without that, a closing gate could crush a body into a wall and the puzzle would break.

## 5. Tests that prove the deaths are needed

This is my favourite part. Each level stores its intended solution as a list of attempts, written as tiny scripts like "run right until x = 15, jump". A Node script replays them through the real simulation and checks two things:

1. **The level is beatable.** The final attempt must reach the exit.
2. **It is not beatable too early.** An earlier attempt must not win by accident, and a naive player who just holds right and spams jump must not win on the first try.

The second check matters because in Trust Issues the deaths are the puzzle. If a level can be beaten without dying, the body mechanic is just decoration. Every one of the 20 levels passes both checks, so when I tweak gravity or jump height, I know immediately if I broke a level.

## What I would do differently

- **Write the test harness first.** I added it after a few levels and had to rewrite solutions.
- **Design levels as jokes.** The best levels set up an expectation and break it once, like a punchline. The worst ones were just hard.

If you want to see how it all feels, **[play Trust Issues](/games/trust-issues)**. It is free and runs in your browser. If you are looking for more games in this genre, I also wrote about [games like Level Devil](/blog/games-like-level-devil).
