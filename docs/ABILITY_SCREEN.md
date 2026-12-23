# The ability screen

Opened with K, or the right stick pressed in. It has to answer five questions without being read: what do I have, what can I choose now, what comes later,
what would this choice do, and how do I go back?

| Question | How the screen answers |
| --- | --- |
| What do I have? | The bar from the fight, with the same pictures and keys. A chosen card is lit and ticked |
| What can I choose now? | A gold spark, and only there. The screen opens on the first ability that has one |
| What comes later? | A dark tile or step with one line, "Level 5" |
| What would it do? | The hero does it, on straw targets, as soon as a card is pointed at. The words are one line |
| How do I go back? | Undo takes back the last choice. Any choice can be swapped at any time, for nothing |

One ability is shown at a time. Nothing looks chosen before the player chose it: a card that is only pointed at gets a thin line and no tick.

**Pressing.** Mouse: point to try, click to take. Keys: left and right along the bar, up to the choices, Enter takes; or press the ability's own key to find
it. Controller: the same with the stick, A and B. No step needs more than one confirmation, because nothing here can go wrong for good.

**During play.** One line above the display names one thing at a time, a new ability before a choice. It is large for four seconds, then stays small until
the ability was used or the choice was made.

## The practice yard (`src/practice/`)

The picture behind the screen is the map the player is on, at the clearest spot near its arrival point (`clearing()`). A second hero stands there, wearing
the player's gear, with a fight of his own. So everything he shows is the real ability with its real numbers, and nothing in the paused game changes.

- **A new ability or choice** works there without any extra code. If the usual scene for its role does not show it well, give it one in `SPECIAL` in
  `src/practice/shows.ts`: when he acts, where the targets stand, and how long it runs.
- **Effects** must belong to the hero or `CombatFx` they are made for and end in `clear()`. One kept in a module would show up in both fights.
- Look at it with `node tools/practice.mjs`, and at every ability at once with `--shows`. Rules: `tools/checks/abilityscreen.mjs`.
