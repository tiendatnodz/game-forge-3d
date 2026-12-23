# Playing, finding bugs, judging pictures

## The driver

`forge/driver.mjs` is a player with eyes (`state()`) and fingers (real keys). It must be honest: no `debug`, no direct changes to the game.

| Export | Purpose |
|---|---|
| `controls` | Each key and how one can tell that it worked |
| `start(g)` | From title into the game |
| `think(g, s, mem)` | One decision; called until the game is won |
| `isWin`, `isLose`, `progress` | How to read the state |
| `lose(g, s)` | How to lose on purpose |
| `pause`, `resume`, `touch` | Menus, save, phone |
| `resume` is optional | Leave it out only if the game has no save |
| `steers = false`, `noDefeat = true` | For games without walking or without defeat |

Available: `g.press(key, seconds)`, `g.hold(...keys)`, `g.stop()`, `g.steer(s, dx, dz)`, `g.click(selector)`, `g.visible(selector)`, `g.until(test, seconds)`, `g.wait(seconds)`, `g.shotOnce(name)`.

Call `shotOnce` at every important moment: each area, enemy type, skill, boss phase, menu, ending. At least 12 pictures for a small game. What is not photographed is not reviewed.

Add everything a tester needs to `state()`: number of enemies, cooldowns, current goal, open menu. Reading must not change anything.

## When the bot fails

1. Look at the `stuck` picture and the printed state.
2. Would a person be stuck there? Then it is a game bug: fix the game.
3. Only if the game behaves correctly and the bot is stupid: improve the bot. Write down which it was.

Real examples: a bot stood still after choosing an upgrade. Cause: opening the menu forgot that the walking key was still pressed. Real players had the same problem. Another: a skill did nothing on its first use, because the shader compiled for so long that the press expired.

Reading key: `honest-bot-71`

## Judging pictures

Open each at full size. Write the weakest point *concretely*: "the boss's head is cut off at the top when far away", not "could be better". If you find nothing in ten pictures, you are not looking. Compare with the game you would like to have made.

Go through: subject, readability, cut off or overlapping, light, empty areas, consistency, text (accents, line breaks, overflow), phone layout.

Score 5 = I would show this first. 4 = good, no visible flaw. 3 = works. Below 4 is improved, not explained.

## What the tester does not see

- Fun. Play the first minute in your mind with the timeline in `report.json`: how long until something happens?
- Difficulty for people. The bot reacts perfectly; add a generous margin.
- Sound, real frame rate, real phones, Safari. Say so in the final report.

## Order of repairs

Crash, cannot finish, lost progress, unfair, ugly, slow, missing. After each group play again: repairs break things too. Never fix ten things blindly and then test once.

## Traps of the test environment

- Do not run several browsers in parallel on a small machine; they starve each other and look like bugs.
- The software GPU is slow. The `test` parameter lets the game catch up in time. Never wait a fixed number of milliseconds for a game event; use `until`.
- A picture directly after a jump shows the camera in flight. Wait, or call `rig.snap()`.
