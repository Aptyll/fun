# Abilities

Noah: "Add a better ability system, think about how games provide progression and freedom. Right now the current way to choose abilities is boring and
confusing and hard to navigate." The design below is Claude's.

## In four sentences (this is all a player has to know)

1. Every level brings one thing: a **spark** or a **new ability**.
2. A spark lights the next step on the path of any key you like, and each step is one choice of two or three.
3. One key can prepare enemies and another set them off, so the keys work together.
4. Everything can be changed at any time, for nothing.

## The path: the same four steps on all six keys

| Step | From level | The player is asked | Choices |
| --- | --- | --- | --- |
| 1 Shape | 2 | How does it move? | 2, own to the ability |
| 2 Touch | 6 | What does it leave on enemies? | 3, shared: Alight, Held, Marked |
| 3 Follow-up | 12 | What does it set off? | 3, shared: one answer to each touch |
| 4 Mastery | 20 | How do you master it? | 2, shared: both shapes at once / two uses before it must rest |

Touch opens at level 6 because that is what a hero reaches at the end of the first map: beating its boss brings something new to do in the next one.

A seventh tile, the **Heart**, holds passives: five steps, from levels 4, 9, 14, 19 and 25, each one of three. Same screen, same spark, same rules.

Steps 2 to 4 are written once and work for every ability of every class. Guard and dodge have no blow of their own at first, so their touch lands on whoever
strikes at the hero (guard) or whomever he passes (dodge).

**Touches and follow-ups.** An enemy carries one touch at a time, the newest, for about 4 s, and it is plain to see. A follow-up only answers a touch that
came from *another* key and uses it up. An ability answers the old touch first and then leaves its own. Quicken counts once per use. That makes two-key and three-key combinations the heart of a build, for a lone hero and in a party.

## What the levels bring

| Levels | |
| --- | --- |
| 3 and 5 | the guard, then the call (as now) |
| 10, 13, 16, 19, 22 | a second ability for a key: around, arrive, ahead, guard, call. The player puts either one on the key |
| the other 22 | a spark |

22 sparks, 29 steps. So nobody lights everything: wide (every key to step 3, few masteries), deep (three or four mastered keys, others plain), or much Heart.
A level whose second ability does not exist yet for a class brings only strength until it does. It never hands out a spark instead, so nothing is taken back later.

## Changing your mind

- Tap another choice on a lit step: swapped, free, at once.
- Take back the last spark of a key and put it somewhere else: free, at once. Undo is one button.
- **Sparks sit in the key, not in the ability.** Put another ability on the key and it is just as far along. Each ability remembers its own choices.
- An ability newly put on a key starts with its full wait, so swapping in a fight gains nothing.

## Rules for whoever writes a choice

1. It changes what the player sees or does. "10% more damage" alone is never a choice. Numbers belong to gear and levels.
2. One line of at most twelve words, no numbers unless they matter, no word the screen has not explained.
3. The two or three choices of a step should be about equally strong, and each best for somebody. Shapes must work together, since mastery can join them.
4. A key lit to the end is worth roughly 1.5 times a plain one, the whole tree about 1.6 times the hero's damage. The balance thread has the last word.
5. Border with gear: powers on gear add effects to plain blows and numbers. If a gear power does the same as a choice, tell its owner.
6. Clean fantasy, see the content rule.

## In the code

`src/game/levels.ts` says what each level brings, `src/hero/paths.ts` lists the steps and the choices all abilities share, and `src/hero/forms.ts` is the only place
that knows the rules. The screen asks `path(place)` and calls `take`, `back` and `put`; the game asks `has`, `touch`, `follow` and `mastery`; how rich an effect looks
comes from `lit`. A step whose list of choices is empty is not shown, so parts can be merged one by one. If a step is added below one that is lit already, it can be
lit afterwards.

Saves (section `abilities`): `picked` holds the shapes, so versions before sparks still read it. In saves from before, each shape counts as a lit step. Names a version
does not know are kept. **Never rename an id.** A lit step stays lit even if levels bring fewer sparks later.

To add a second ability for a key: give the class a second entry with the same role in its list, after the first. Its level is in `LEARNED`.
The Watchfire is the example: numbers and rules in `src/hero/watchfire.ts`, its look in `src/hero/watchfirefx.ts`, its scenes in `src/practice/shows.ts`, its pictures in
`tools/textures/make_abilities.py` and `make_choices.py`, its checks in `tools/checks/watchfire.mjs`.

## Taken from other games (principles only)

- Last Epoch: each ability has its own small path. Kept, but four steps instead of a wide tree.
- Diablo 3: shapes that change a move and can be swapped at will. Players of Diablo 4 asked for exactly that back.
- Diablo 4's rework: several layers of modifiers per skill and no passives between them. Hence layers, and the Heart apart from the keys. Its warning: many
  combinations can shrink to one correct one, so touches need a partner on another key.
- World of Warcraft: choice steps where only one of two can be had, and something at every level.
- Hades: few choices at a time, and pairs that work together.
