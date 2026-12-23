# Levels

Noah asked on 2026-12-22 for a level cap of 30 that takes a week of playing, about 20 hours. Each hero levels alone.
All numbers: `src/game/levels.ts`. Walks: `src/game/walk.ts`. Packs on later walks: `src/enemies/roam.ts`.

## What a level gives

Every level adds 2% health and damage, makes the hero whole, and brings one more thing:

| Levels | Gift |
| --- | --- |
| 2, 4, 6, 7, 8, 9 | a form for one ability |
| 3 and 5 | a new ability: the guard, then the call |
| 13, 16, 19, 22, 26, 30 | one ability gets its second form as well |
| the other fifteen from 10 | a rank: one ability does 10% more and is ready 5% sooner, five ranks at most for each |

So a hero of level 30 has every form of every ability, and ranks enough for three of the five. Forms and ranks can be moved at any time, for nothing.

## Where 20 hours come from

One trip through the five maps is about 20 minutes of fighting for the simulated player. Asking for more experience would only have meant beating the same
few enemies over and over. So the road can be walked twenty times. The next walk opens when the last boss is freed, and any portal leads there.
On each walk after the first:

- enemies, bosses and finds are higher: 9 levels above the start on walk 2, then 1.5 more with each walk;
- up to 10 more packs roam each map, as many as find room, somewhere else on every visit. They are the map's own enemies, in the company they keep there;
- bosses and chests are back. Quests stay done, and earlier walks stay open.

No map is ever locked, on any walk.

Experience is 30% of the full health of everyone beaten, so tougher enemies bring more by themselves. The plan:

| Hours | Walk | Level |
| --- | --- | --- |
| about 0.3 | first map done | 6 |
| 1.5 | 1 done | 10 |
| 5 | 5 done | 15 |
| 10 | 9 done | 21 |
| 15 | about 12 done | 26 |
| 20 | about 15 done | 30 |

Walks beyond that are for a hero of level 30.

**This is a plan, not a measurement.** The experience on each map is measured. The time is the simulated player's fighting time, doubled, plus three minutes a map for
looking around, gear and travel. Real players may well need half as long or twice as long. The game counts the hours: the ability screen shows
the time played, and the save section `clock` when each level came (seconds). Once someone has played a few evenings, compare that with the table.
Too slow: lower the later entries of `TOTAL`. Too fast: lower `SHARE`. Never raise an entry of `TOTAL`, since that would take levels away.

When a map gets new fights or a boss, it brings more experience and takes more time, so the pace stays about the same.

## Keeping it hard

Gear, sets, second forms and ranks multiply each other, so a hero grows faster than any one of them says. `late`, `lateSting` and `lateBulk` in
`src/game/difficulty.ts` answer that from enemy level 10 on. Bosses have their own numbers, made for the first walk; `walk.times()` says how much more they get.
Measure with `node tools/balance.mjs --map=reach --walk=11 --mode=journey --runs=3`. It gives the hero the level and the gear that fit that walk.
