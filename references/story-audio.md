# Story and sound

## Story in few words

Players read little, so each line must earn its place.

- **Someone wants something and it costs something.** This is enough for a story. "Save the world" is not a want; "keep my grandmother's lamp burning" is.
- **A turn.** What the player believed at the beginning is not quite true at the end. The enemy has a reason one could understand.
- **Objects and places tell.** A bed for two, one cup. No explanation.
- **Player actions are the story.** If the theme is forgetting, let a skill cost memory.

### Dialogue

At most 2 sentences per box, at most 5 boxes in a row. Each person speaks differently: length, words, what they avoid saying. Cover the names. Can one still tell who speaks?

| Weak | Better |
|---|---|
| "Greetings, hero! The evil lord has stolen the crystals." | "You are late. Sit. No, not there, that was hers." |
| "I will defeat you!" | "I also had a lamp. Do you know how long a night is?" |

Write in the user's language like a good author of that language, not like a translation. Many languages have forms of address that show the relationship between speakers (French tu/vous, Japanese honorifics, Vietnamese kinship pronouns); get them right. Keep all text in `content.js`, never in the rules.

Reading key: `lantern-voice-38`

Choices need consequences that one notices within a minute. Two buttons with the same result are a lie.

## Sound from code

`audio.js` creates everything with Web Audio; nothing is downloaded and nothing needs a licence.

- Sound needs a user gesture. `unlock()` is called on click, touch and key.
- **Every action has a sound; similar actions have related ones.** Vary pitch by a few percent, or repetition sounds like a machine gun.
- **Danger is audible before it is visible.** The player learns this subconsciously.
- Music changes with `mood.tension`: 0 calm, 1 fight, 2 boss. Change scale and tempo per area too.
- Silence is a tool. Half a second without anything before the boss is stronger than any drum.
- Never let the music be louder than a hit. Separate volume controls for music and effects.

## New sounds

Building blocks: a tone (sine, triangle), a noise burst through a filter, a fast pitch drop. A sword is filtered noise with rising pitch; an impact is a falling sine plus a short noise; a reward is three rising notes from the scale of the music.

You cannot hear the result in a test environment. Say so honestly, keep levels conservative and check that no exceptions occur.
