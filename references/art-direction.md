# Art direction

Beauty here comes from decisions, not from polygon counts. `src/engine/styles.js` holds each look as one entry.

| Style | Suits | Needs |
|---|---|---|
| `toon` | Adventure, action, comedy, fantasy | Strong silhouettes, few colours, dark blue ink instead of black |
| `lowpoly` | Calm exploration, strategy | Beautiful light, faceted shapes, no tiny details |
| `clay` | Puzzle, children, humour | Rounded forms, thick shapes, soft light |
| `pixel` | Retro, roguelite | Large shapes; anything thinner than 2 pixels flickers |
| `neon` | Shooter, racing, rhythm | Darkness. If everything glows, nothing glows |
| `realistic` | Horror, simulation | More model detail, restraint in colour. The most expensive to do well in code; tell the user honestly |

Own style: copy an entry, change numbers, look at pictures. Compare with `?style=clay&camera=third`.

## Colour

Choose five colours with jobs: ground, distance, hero, danger, reward. Write them down in the design.

- The hero has a colour that appears nowhere else. So has danger.
- Ground is less saturated than characters. Bright and saturated belongs to what matters.
- Shadows have a colour (blue, violet), never grey or black. The style's `tint` does this.
- Each area has a different *temperature*, not just another hue.
- Avoid the default look: violet-blue gradients, glass panels, everything in cyan. Take colours from a place, a dish, a season.

## Light

- One sun with a clear direction, one hemisphere light of the opposite temperature. More lights are rarely better.
- Shadows anchor everything. An object without a shadow floats.
- Fog has the same colour as the horizon. This gives depth for free.
- `sun` above about 4 with bright ground washes the picture out. Lower the light, do not darken the colours.

Reading key: `ink-light-83`

## Mistakes that cost hours (all happened)

- **Fire turns blue or grey.** Bloom produces values above 1, and contrast curves turn negative there. Clamp before grading. `stage.js` does this; keep it.
- **Custom shaders look too dark.** They skip colour conversion. End fragment shaders with `#include <colorspace_fragment>`.
- **Everything turns white.** Additive effects are stacked. Lower alpha and use one strong shape. Without post-processing they clip sooner; see `gain` in `vfx.js`.
- **A mouth looks like a moustache.** The outline was applied to small face parts. Use `outline: false`.
- **Transparent walls fog the picture.** A see-through cylinder around an arena covers everything in low cameras. Draw a ring on the ground.
- **Outlines tear at edges.** Use the smoothed normals (`sn`) that `merge` calculates.

## Composition

Look at each picture very small. There should be one clear subject. Frame it with dark shapes near the edges, keep the area of play calm, place detail around it. Every area needs a landmark that can be described in three words.

## Typography

One display font with character, one very legible body font. Both must support the user's language: test real sentences with every accent (é, ü, ş, ệ, ж, 灯): fonts often lack some of them. Fonts are embedded through `forge.config.json`; no network.
