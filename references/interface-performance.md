# Interface, phones, saves, speed

## On screen while playing

Only what changes decisions now: health, skills, goal. Everything else goes into the pause menu. Place it at the edges, keep the middle free. Do not cover the game with frames, glass panels and badges.

- Text at least 14 px on phones, contrast against bright *and* dark ground (dark shadow or solid plate).
- Buttons at least 44 px, thumb reach at the bottom, `env(safe-area-inset-*)` for notches.
- Hide action buttons during dialogue and choices.
- Icons are drawn SVGs of one family. Emoji look different on every device.
- Every meaning carried by colour also has a shape or text.
- Write to the DOM only when a value changes (`#set` in `ui.js`).

## Full-screen landscape

- Browsers only permit full screen after a gesture. `main.js` asks on click, touch and key.
- After the player leaves with Esc, do not force it again.
- iPhone Safari does not fully support this. `Stage` therefore **rotates the whole interface** when a phone is held upright. All pointer positions must go through `stage.point(e)`, or touch is off by 90 degrees.
- Checking `document.fullscreenElement` immediately after a tap returns nothing; wait a second.

## Input

- Use `event.code` (physical key), not `event.key`. WASD must also work with a French keyboard or an input method for another language (Chinese, Vietnamese, Japanese).
- When the window loses focus: release all keys and pause.
- When a menu opens: forget buffered presses, but keep keys that are still physically down. Otherwise the player stands still after closing it.
- Touch: joystick appears where the thumb lands. Multi-touch must work: move and attack simultaneously.

Reading key: `thumbs-90`

## Saves

- `saver(key, version, migrations)`: number every format, and write a migration when it changes. A lost save is a lost player.
- Wrap `localStorage` in try/catch: it throws in private windows and embedded previews.
- Save on progress and when the page is hidden, not every frame.
- Clamp loaded values: health above the maximum breaks bars.

## Speed

| Budget | Phone | Computer |
|---|---|---|
| Draw calls | < 150 | < 260 |
| Triangles | < 300k | < 900k |
| Shadow maps | 1 | 1 |
| Particles | 600 | 1400 |

- Merge static parts, use instancing for repeats, pool effects, no `new` inside the loop.
- `Stage` lowers quality automatically when frames are slow. At level 0 there is no post-processing: check that it still looks good.
- Fixed 60 steps per second with an accumulator. Behaviour then does not depend on the display.
- Simulated time after a hidden tab must be capped, or everything happens at once.
- Test machines render with a software GPU. Their frame rate says **nothing** about real devices. Judge budgets, and report frame rate as untested.
