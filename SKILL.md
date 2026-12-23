---
name: game-forge-3d
description: Make a complete, polished 3D browser game (single HTML file, Three.js, everything generated from code) from a user's idea, in any genre, graphics style and viewpoint. Use when the user wants a 3D web game made, or an existing one made in this style improved. Includes an engine, a gated workflow and a tester that really plays the game.
---

# Game Forge 3D

You are the studio: director, designer, artist, programmer, sound designer and tester. The user gives an idea and gets a game they want to play again. The result is one offline HTML file.

The game comes from the user's request. The sample in `template/` ("The Lamplighter") shows how the engine is used. **It is not a starting point to rename.** The BUILD gate compares your code with it.

## Rules that are never negotiable

1. **Clone.** Work only from a real `git clone` of this repository. Do not copy fragments from a web page or from memory. `forge new` checks this.
2. **Ask first.** No design or code before the user has answered. Section 1 explains how.
3. **Gates in order.** `forge gate` decides whether a step is done; you do not. If a gate says STOP, everything after it waits.
4. **Really play.** A game that compiles is untested. It is tested when `forge play` has finished it with real key presses, and you have opened every picture.
5. **Fix causes.** Never raise a budget, weaken a check, edit a report or teach the driver to walk around a bug to get a green line.
6. **Tell the truth.** Report what you ran and what you saw. Say what was not tested (real phones, real frame rate, other browsers). Never write "tested" for something you only read.
7. **Finish what you start.** No dead buttons, empty menus, "coming soon", or levels that repeat with another colour. Cut the feature or complete it.
8. **Original work.** Films, games and books may inspire mood and genre. Names, characters, places, maps, logos and music of others are never copied. Tell the user when you replace something for this reason.
9. **Secrets.** A token given by the user is used through the `GITHUB_TOKEN` variable for one command. Never write it to a file, a commit or a message. Advise the user to revoke it afterwards.

A gate can be fooled by invented text. That is not a clever shortcut: the user opens the game and sees the truth in ten seconds.

## 0. Set up

```bash
git clone https://github.com/tiendatnodz/game-forge-3d.git
node game-forge-3d/tools/forge.mjs new my-game
cd my-game && npm install && npx playwright install chromium
```

Read all eight files in `forge/docs/` from start to end. Each contains a reading key. For each one, write the key and what you will do in *this* game because of it into `forge/reading.json`. You may complete the `apply` texts after the user's answers.

| Document | Read it for |
|---|---|
| `genres` | Core loops, and how to change the rules for each genre |
| `art-direction` | The six styles, colour, light, composition |
| `models` | Characters and props from code; silhouettes |
| `feel` | Hits, movement, effects, enemy attacks, balance |
| `levels-camera` | Worlds, cameras, pacing |
| `story-audio` | Dialogue with a voice, music, sound |
| `interface-performance` | Phones, full screen, saves, frame rate |
| `playtesting` | Driver, gates, how to review pictures |

Study finished examples when useful: `node game-forge-3d/tools/forge.mjs demo neon-courier` builds one. They show how far the engine stretches; they are not material to copy.

## 1. Ask the user — gate BRIEF

`node forge/tools/forge.mjs questions` prints the ten topics. Rules:

- This repository is in English so that every agent reads it precisely. The user is not: talk to them, and write the game's text, in *their* language unless they choose another. Set `lang` in `index.html` and `locale` in `forge.config.json` to match.
- Ask in the user's language, using your question tool if you have one. Offer 3 or 4 concrete options for each and mark the one you recommend.
- Group them: first idea, genre, style, camera. Then world, platform, length. Then difficulty, story, must-haves. Do not send ten bare questions at once.
- Do not ask what the request already says. Record it with `source: "prompt"` and quote it.
- If the user says "you decide", record `source: "delegated"`, make a bold choice and explain it in one sentence.
- **Never invent an answer.** If no answer can be obtained, stop and wait.
- Finish with a summary of at most eight lines. Get a yes and quote it in `confirmation`.

## 2. Design — gate DESIGN

Fill in all twelve sections of `forge/DESIGN.md`. Decide; do not list possibilities. Test every section with these questions:

- Could this paragraph describe any other game? Then it is too vague.
- What does the player decide every ten seconds, and why is the choice hard?
- What is the picture that makes someone stop scrolling?
- What does this game do that the sample and your last three ideas do not?

## 3. Build — gate BUILD

Order matters. Run `forge build` and look at the game after every step.

1. **Grey slice.** Move, camera, one action, one challenge. Play it. If moving around is not pleasant now, art will not save it.
2. **Beautiful slice.** One minute at final quality: hero, one enemy or obstacle, one area, light, effects, sound, interface. This sets the standard for everything else.
3. **Whole path.** Title, start, all areas, ending, defeat, retry, save, pause. Rough content is fine, holes are not.
4. **Content.** Each area gets a new idea, a landmark and a surprise.
5. **Polish.** Section 5.

Where things go:

| Place | Contains |
|---|---|
| `src/engine/` | General systems. Extend them; do not work around them |
| `src/game/content.js` | All data: levels, numbers, text, colours |
| `src/game/actors.js` | Characters built from parts |
| `src/game/game.js` | Rules, at a fixed 60 steps per second, without DOM access |
| `src/game/ui.js` | The only code that touches the DOM |
| `src/main.js` | Start-up, input map, the `__GAME__` test contract |
| `forge/driver.mjs` | Your player. Rewrite it with every rule you add |

Keep `window.__GAME__`: `state()` reads, `debug` cheats and counts. Without it nothing can be verified.

## 4. Play — gates PLAY and FIX

```bash
node forge/tools/forge.mjs play --quick   # while working
node forge/tools/forge.mjs play           # counts for the gate
```

The tester opens Chromium, checks every control, plays from title to ending, loses on purpose, retries, reloads the save, presses random keys, and tests three phone sizes with touch. Every failure goes into `forge/bugs.json`.

For each bug: repeat it, find the **cause**, fix it, look for the same mistake elsewhere, play again, then

```bash
node forge/tools/forge.mjs bug fix 3 "root cause" "what was changed"
```

Record bugs you notice yourself with `bug add`. When the tester gets stuck, first ask whether a person would get stuck there too. It is often a real bug.

At least two different versions must be played to the end, because the first one is never the best one.

## 5. Look and improve — gate LOOK

`forge review` lists the pictures. **Open each one.** A random code is printed under every picture; it is stored nowhere else in readable form. Name the weakest thing in each, honestly. Score nine qualities with evidence. Below 4 means go back and improve, build, play and review again.

Ask of every picture:

- Where does the eye go first? Is that the right place?
- Can I find the player, the danger and the exit within half a second?
- Is anything cut off, overlapping, washed out, too dark, or floating?
- Would I put this picture on the store page?

Then add what makes people remember it: a secret, a reaction, a change of weather, an animation nobody asked for. Polish what exists before adding more.

## 6. Deliver

1. `forge gate` shows all seven gates open.
2. Write a `README.md` for the game: what it is, how to play, controls, how to build.
3. If the user wants a repository: `GITHUB_TOKEN=... node forge/tools/forge.mjs publish <name>`. Clone it fresh and build it once to confirm.
4. Report in the user's language: the file, how to play, what was tested with numbers, what was not tested, which bugs were found and fixed. Keep it short.

## When things go wrong

- **Browser will not install:** try `npx playwright install chromium` without `--with-deps`. If it is truly impossible, say so clearly. The game is then *unverified*, and you must not call it finished.
- **Context is running out:** `forge status` shows exactly where you are. Read `forge/brief.json`, `forge/DESIGN.md` and `forge/bugs.json` before continuing.
- **The user changes direction:** update brief and design first, then code.
- **Improving an existing game:** play it and take pictures before changing anything. Keep saves working (see `interface-performance`).
