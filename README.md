# Game Forge 3D

A skill that makes AI agents build **finished 3D browser games**. You give one idea; the agent delivers one offline HTML file. You choose the genre, art style and viewpoint. The agent has to ask you first, pass a series of gates, and play the game with real key presses until it reaches the ending.

![Two finished games made with the same engine](docs/demo.jpg)

Download and open to play: [The Lamplighter](demos/the-lamplighter.html) (action, toon) and [Signal Courier](demos/signal-courier.html) (evasion, neon).

## Use it

Give this to your agent. It must be able to run commands and needs Node 20 or newer.

```text
Clone https://github.com/tiendatnodz/game-forge-3d, read all of SKILL.md and follow its workflow exactly.
The game I want: <your idea>
```

You can write in any language. The agent answers, and writes the game's text, in yours.

**Agents: start with [`SKILL.md`](SKILL.md).** This page is an overview and does not replace it.

## How the agent is kept honest

`forge gate` re-evaluates everything from evidence on every run. While a gate is closed, later work waits.

| Gate | Opens only when |
|---|---|
| 1. CLONE | The skill is a real git clone, all 8 references were read (each hides a key), the tools are unmodified |
| 2. BRIEF | You were asked about 10 topics, your words are quoted, and you approved the summary |
| 3. DESIGN | All 12 parts of the design are written. Until then, building is refused |
| 4. BUILD | The game builds, is not the sample with a new name, and has no unfinished markers |
| 5. PLAY | Exactly this source was played to victory without cheats |
| 6. LOOK | Every picture was opened (a random code is printed under it), criticised, and nine qualities scored |
| 7. FIX | Every bug has a cause and a fix, and at least two versions were played to the end |

To be clear: an agent determined to invent text can fool some of these. The gates stop carelessness; they do not replace your eyes.

## The play-tester

Playwright opens Chromium, tries every control, plays from title to ending, loses on purpose, retries, reopens the save, presses random keys, and checks three phone sizes with touch. It also measures memory leaks, draw calls, and buttons that overlap or leave the screen. Failures go into `forge/bugs.json` automatically.

It cannot judge fun, sound, real frame rate or real iPhones.

## What is inside

- **Engine** (Three.js)
  - 6 art styles: `toon` `lowpoly` `clay` `pixel` `neon` `realistic`
  - 5 cameras: `iso` `topdown` `third` `first` `side`
  - Characters and worlds built from code, shader effects, generated music and sound
  - Dialogue with portraits, versioned saves, automatic quality
  - Keyboard, mouse, touch and gamepad; forced full-screen landscape
- **8 craft references** in [`references/`](references): genres, art direction, models, feel, levels and camera, story and audio, interface and performance, playtesting
- **2 finished games** of very different genres, which prove the engine and are replayed by CI on every push

## Commands

```bash
node tools/forge.mjs new my-game           # create a project
node tools/forge.mjs demo sample --play    # build a sample and let the tester play it
node tools/forge.mjs demo neon-courier

# inside a game folder
node forge/tools/forge.mjs gate            # what is blocked, and why
node forge/tools/forge.mjs play            # full play-through
node forge/tools/forge.mjs review          # pictures that must be judged
node forge/tools/forge.mjs bug add "..."   # record a bug
GITHUB_TOKEN=... node forge/tools/forge.mjs publish my-repo
```

The token is only read from the environment and never written to a file. `publish` refuses to push when it finds a secret in the code.

MIT licence.
