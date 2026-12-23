# The ability screen

Opened with K, or the right stick pressed in. It has to answer five questions without being read: what do I have, what can I choose now, what comes later,
what would this choice do, and how do I go back?

| Question | How the screen answers |
| --- | --- |
| What do I have? | The bar from the fight, with the same pictures and keys. The small diamonds above a key show how far it is lit. Chosen names are gold |
| What can I choose now? | A gold spark, and only there. The screen opens on the first key that has one |
| What comes later? | A dark tile or a dim line, "Level 12" and the question of that step. Only the next step shows its choices |
| What would it do? | The hero does it, on straw targets, as soon as a choice is pointed at. The words are one line |
| How do I go back? | Undo takes back what was just done. Take back frees the last spark of a key. Any choice can be swapped at any time, for nothing |

One key is shown at a time (`path()` in `src/hero/forms.ts` says what it holds; this screen knows no rules). A lit step shrinks to one line of names, so the
whole path fits a window 720 pixels high. The next step then opens right below, and the player stays on the key: several sparks in a row are one press each. A
place without steps is left out. If a key has two abilities, both stand at the top and share the sparks below them.

While the player only watches, the hero goes through the open step by himself: the ability as it is, then each choice, with its card lit thinly. So a level 2
hero's first visit explains itself without a press.

Nothing looks chosen before the player chose it: a choice that is only pointed at gets a thin line. Undo and Back never move.

**Pressing.** Mouse: point to try, click to take; the second click of a double click is ignored, because the next step may have opened under it. Keys: left and
right along the bar, up to the choices, Enter takes, Backspace or Ctrl+Z undoes; an ability's own key finds it. Controller: stick, A, B, and X to undo.

**During play.** One line above the display names one thing at a time, a new ability before a spark. It is large for four seconds, then stays small until
the ability was used or the spark was placed.

## The practice yard (`src/practice/`)

The picture behind the screen is the map the player is on, at the clearest spot near its arrival point (`clearing()`). A second hero stands there, wearing
the player's gear, with a fight of his own. So everything he shows is the real ability with its real numbers, and nothing in the paused game changes.

- **A new ability or choice** works there without any extra code. If the usual scene for its role does not show it well, give it one in `SPECIAL` in
  `src/practice/shows.ts`: when he acts, where the targets stand, and how long it runs.
- **Effects** must belong to the hero or `CombatFx` they are made for and end in `clear()`. One kept in a module would show up in both fights.
- Look at it with `node tools/practice.mjs`, and at every ability at once with `--shows`. Rules: `tools/checks/abilityscreen.mjs`.
