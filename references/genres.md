# Genres: what the player decides

Genre is a promise about decisions. Keep `src/engine/`, replace the rules in `game.js`.

| Genre | Decision every few seconds | Core of the code | It fails when |
|---|---|---|---|
| Action RPG | Attack now or wait for the opening? | Combo, dodge, announced attacks | Enemies only have more health |
| Roguelite | Which upgrade fits my build? | Seeded rooms, pool of effects that combine | Upgrades are only "+10%" |
| Survival / horde | Where is the gap, what do I pick up? | Pooled enemies, instancing, spawn director | The screen is full and nothing matters |
| Platformer | Can I reach it? | Gravity, coyote time, jump buffer, height collision | The camera hides the landing |
| Puzzle | What happens if…? | Grid or state machine, undo, no time pressure | One solution found by guessing |
| Tower defence | Where, and when do I upgrade? | Paths, targeting rules, wave preview | One tower beats everything |
| Racing | Brake or drift? | Speed, grip, track as spline, ghost | No feeling of speed |
| Shooter | Cover or push? | Hit tests along a ray, recoil, ammunition | Enemies are targets, not opponents |
| Simulation / farming | What do I do with this day? | Time, resources, chain of goals | Waiting without a decision |
| Stealth | Go now or wait? | View cones, noise, alarm levels | Being seen means starting over |

Engine parts per genre: `humanoid`, `Vfx`, `CameraRig`, `Input`, `buildWorld` work for all. The sample moves on a flat plane; a platformer needs `y`, gravity and platforms in `game.js`. Racing needs its own track mesh and a chase camera (`third` with larger `dist`). Puzzle games usually want `iso` with a fixed target. If the game has no walking character, set `player: null` in `state()` and export `steers = false` in the driver.

## Three loops

- **Second:** press, see, hear, feel. Must be pleasant with nothing to win.
- **Minute:** a goal, an obstacle, a reward that changes what you can do.
- **Session:** a reason to return: story, new area, mastery, build.

Reading key: `ember-loop-27`

## Depth without more content

- Two systems that touch each other beat five that do not. Fire burns grass, wind moves fire: suddenly every level has choices.
- Every strength has a cost: time, position, resource or risk.
- Let the player do something clever that you did not script.
- Teach by situation. First safe, then with pressure, then combined with something known.
- Rewards change behaviour. "Dash leaves fire" is a new game; "+8% damage" is a number.

## First minute

0–5 s: something beautiful, one button. 5–15 s: the player moves. 15–40 s: first success. 40–60 s: first surprise and a question that needs an answer. No wall of text, no form, no long introduction.

## Length

Ten excellent minutes beat an hour of repetition. When time runs short, cut areas, never quality. A finished game with three areas is worth more than eight unfinished ones.
