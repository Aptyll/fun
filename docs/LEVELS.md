# Levels

Noah asked on 2026-12-22 for a level cap of 30 that takes a week of playing, about 20 hours. Each hero levels alone.
All numbers: `src/game/levels.ts`. Walks: `src/game/walk.ts`. Packs on later walks: `src/enemies/roam.ts`.

## What a level gives

Every level adds 2% health and damage and makes the hero whole. Levels 2, 4, 6, 7, 8 and 9 bring a form for one ability, level 3 the guard and level 5 the
call (`GIFTS`). What abilities gain beyond that belongs to the ability system, which is being redesigned.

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
looking around, gear and travel. Real players may well need half as long or twice as long. The game counts the hours: the level at the bottom of
the screen shows the time played, and the save section `clock` when each level came (seconds). Once someone has played a few evenings, compare that with the table.
Too slow: lower the later entries of `TOTAL`. Too fast: lower `SHARE`. Never raise an entry of `TOTAL`, since that would take levels away.

When a map gets new fights or a boss, it brings more experience and takes more time, so the pace stays about the same.

## Keeping it hard

Gear, sets and abilities multiply each other, so a hero grows faster than any one of them says. `late`, `lateSting` and `lateBulk` in
`src/game/difficulty.ts` answer that from enemy level 10 on. Bosses have their own numbers, made for the first walk; `walk.times()` says how much more they get.
Measure with `node tools/balance.mjs --map=reach --walk=11 --mode=journey --runs=3`. It gives the hero the level and the gear that fit that walk.
