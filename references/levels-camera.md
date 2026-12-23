# Levels and camera

## A level is data

`buildWorld(level, theme, props, seed)` creates land, shore, water and scattered props from circles (`nodes`) and paths (`links`). Collision uses the same function that draws the land, so players cannot get stuck on something invisible. For other shapes (city, dungeon, track), write a generator with the same interface: `{ group, sd, confine }`.

Keep one source of truth. If you draw and collide with different data, they will drift apart.

## Each area must answer

1. What is *new to do* here, not just new to see?
2. Which landmark is visible from the entrance?
3. Where can one rest and look?
4. What surprise waits off the direct path?
5. How does it end differently from the last one?

Rhythm: calm, tension, relief, larger tension, quiet reward. Fights back to back are tiring; walking for more than 20 s without anything is boring.

Guide with light, colour, paths and movement before using an arrow. The arrow is for people who are lost.

## Cameras (`camera.js`)

| Rig | Strength | Watch out for |
|---|---|---|
| `iso` three-quarter | Space, tactics, characters visible | Tall props in the foreground |
| `topdown` | Many enemies, precise aim | Only heads visible: colour must identify |
| `third` behind | Immersion, scale | Camera in walls; needs mouse look; enemies behind the player need a warning |
| `first` | Presence, horror, shooting | The body is invisible: hands or weapon needed; effects must not blind |
| `side` | Platforms, clear duels | Depth is hard to judge: lock movement to a line or narrow lane |

Reading key: `horizon-52`

Movement is always relative to the camera. The tester checks that `D` moves right on screen.

## Rules

- The player sits slightly *below* the centre in three-quarter view: one sees more of what is coming.
- In boss fights, frame both. Pull back when they separate. Check pictures where they are far apart: a boss cut off at the top is a common mistake.
- Damp with `damp(value, target, rate, dt)`, never `lerp(a, b, 0.1)` per frame. That depends on the frame rate.
- When the player is moved to a new place, call `rig.snap()`. Otherwise the camera flies across the map.
- Shake is for impact only, squared (`trauma²`), and can be turned off.
- Low cameras see the sky and the horizon. Design them; from above they never appear.

## Checkpoints

Save after each area and before each boss. One function (`place(step)`) clears everything: enemies, shots, timers, effects, music tension. Every bug of the kind "after retry there are two bosses" comes from cleaning up in several places.
