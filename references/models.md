# Models from code

A model is a list of parts merged into one mesh:

```js
[G.cone(1, 1.5, 9), '#3f6f58', [0, 1.5, 0], [0, 0, 0.1], [1, 1, 1], 0]
// geometry        colour     position     rotation     scale      glow
```

`build(parts)` makes one mesh with outline and shadow. `group([x,y,z], …)` makes a joint. `humanoid({...})` makes a jointed character; `animate()` moves it without keyframes.

## Silhouette first

Paint the character black in your mind. Still recognisable? Then add colour.

1. **One big idea.** A bell-shaped robe, a crooked lantern pole, a crab with one huge claw.
2. **Proportions tell character.** Large head: likeable. Wide shoulders: strong. Long limbs: uncanny.
3. **Break symmetry.** One horn, one shoulder plate, a patch, a tilted hat.
4. **Three sizes of shape.** Large mass, medium form, small accent. All the same size looks like a toy brick.
5. **One bright spot** where the eye should land, normally face or weapon.

From a high camera, the player sees head, shoulders and weapon. Spend detail there. Large feet and a thick weapon remain readable; fingers do not. A weapon that points straight away from the camera disappears: hold it upright when idle.

Reading key: `silhouette-19`

## Faces

Eyes make a character alive. Large, clear, slightly too far apart. A white highlight helps. For portraits, `portrait(stage, rig)` renders the head. Check it from the front *and* from the game camera. Rest the expression before you add a mouth.

## Animation

- Anticipate, strike, settle. The strike takes 2 to 4 frames; the settle is where weight lives.
- Everything alive moves a little when idle: breathing, cape, antenna.
- Each enemy moves differently: hop, float, stomp, slither. Recognisable by movement alone.
- Damp each joint instead of switching poses. `animate` does this.

## Props and world

- Build a *family* of props per area: something tall, low, small, one giant landmark, one thing that moves.
- `buildWorld` instances them: hundreds cost one draw call each kind.
- Vary scale and rotation. The camera side gets low props only, so nothing hides the player.

## Memory

- Call `free(root)` for each removed object, and dispose its own material. `scene.remove()` alone leaks. The tester measures this.
- Never create geometry in the game loop. Create once, reuse, or use `Vfx`.
- `userData.u.flash` on a boss should be low (about 0.2), or it stays white when hit often.
