# Feel: why it is fun to press the button

## Response

- An action starts on the **same frame** as the key press. Wind-up belongs to enemies.
- `Input` remembers a press for 0.18 s, so pressing slightly early works.
- Allow cancelling: the end of an attack can become a dash. Being locked in feels like lag.
- Movement stops at once. Slight acceleration is fine, sliding is not (unless there is ice).

## Impact: all of this on one frame

| Layer | Light hit | Heavy hit |
|---|---|---|
| Time stops | 0.03 s | 0.06–0.08 s |
| Camera shake | 0.12 | 0.25–0.5 |
| Target flashes | yes | yes |
| Sparks | 6–8 | 14–30 |
| Sound | short | deeper, louder |
| Number | small | large, coloured |
| Push back | slightly | strongly |

One missing layer is noticeable. Too much of all of them hides the game: shake must have a setting to turn it off.

## Effects

One flat ring is not an effect. Layer them: **announce → core → shock → debris → trace**. `vfx.impact()` does five layers. Build your own skills from `spawn` kinds: `pillar twist nova rune crack beam flash slash hole`. Add a new one as a snippet in `KINDS`.

- Every skill has its own *shape*, not only its own colour.
- Bright core, darker coloured edge. Everything white means nothing is hot.
- Short. Most effects last 0.2–0.6 s, traces on the ground up to 1.5 s.
- First use must not freeze: `vfx.warm()` compiles shaders behind the title screen.

Reading key: `hitstop-64`

## Enemy attacks

1. **Announce** 0.6–1.0 s: pose and shape on the ground. `vfx.telegraph` applies damage in exactly the shape it draws. Never show one shape and test another.
2. **Strike** quickly.
3. **Pause** 0.5–0.9 s. This is the player's turn; without it there is no rhythm.

- At most two attackers at once, whatever the crowd size.
- Attacks aim at where the player *was*. Then moving helps.
- Each enemy asks one question: Can you step aside? Can you reach me? Can you wait?
- A boss has 3 to 5 clearly different attacks, a second phase that changes behaviour, and a moment of weakness.

## Balance: start here, then measure

| | Easy | Normal | Hard |
|---|---|---|---|
| Damage taken | ×0.6 | ×1 | ×1.7–1.9 |
| Enemy health | ×0.75 | ×1 | ×1.3 |

- Normal enemy: 3 to 5 hits. Boss: 45 to 90 s for a person. A normal enemy hit costs 6–10% health, a boss hit 10–15%.
- **The bot is better than a new player.** It reacts at once and never panics. If the bot loses half its health, a person dies. The first boss in the original project had to be weakened by 40% after a real player tried it.
- After a defeat: back within three seconds, at the start of that fight, with a hint. Offer an easier setting after repeated defeats, without mockery.
- Reward good play: a perfect dodge slows time. It turns fear into appetite.

## Fairness check

After each defeat, can the player say what they should have done? If the answer is "nothing", it is a design bug: `forge bug add`.
