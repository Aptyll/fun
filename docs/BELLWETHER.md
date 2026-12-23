# The Bellwether, Bellfrost's boss

A sheep the size of a hay cart that once led travellers over the pass by following the great bell. When the bell fell silent it lost its
way, and the bell round its own neck filled with ice. It sleeps by the frozen waterfall. Nobody has to fight it: the road over the lake
passes it by without waking it, and it must not hold the way on (Noah, 2026-12-23: "it should be easier to progress through a level"). It is freed, not killed: the ice falls off, its bell rings, and it lies down where it can see the road.

No horns, nothing dark about it. It never speaks.

## The fight

- **Between moves** it trots round the hero. The Gatewarden and the Great Snuffer stand and turn; this one has to be followed.
- **The bell is the way in.** After a butt, after a run, and longest when it has fallen through the ice, its head hangs and the bell lies on
  the ice before it, marked in gold. Three blows knock the ice off. It rings, and the sheep stands and listens for five seconds, taking much more damage.
- **Butt**, **kick** (at whoever stays behind it) and **leap**. The lake cannot take the leap: cracks spread, one towards the hero, and holes
  open that freeze over again after some seconds.
- **Run** across the lake: once, twice or three times by part. Lead it over a hole and it falls in.
- **Flock**: it shakes rows of snowballs from its fleece. Each row has a gap, and any blow bursts a ball.
- **Snowstorm**: it is gone in the white and comes running out of it three times. Its lantern and the warning on the ground show through.

Part 2 (67% health) begins with a snowstorm, part 3 (34%) with the flock. From part 2 on a storm comes again every
40 seconds or so, usually three in a whole fight.

## Where things are

| | |
|---|---|
| Every number and line | `src/boss/bellwether/tuning.ts` |
| The fight | `bellwether.ts`, poses in `poses.ts`, legs, bell and lantern in `body.ts` |
| Holes, snowballs, whiteout | `snow.ts` |
| Model | `tools/blender/bellwether.py` (`--draft`, `--preview=FILE.png`), about 2 minutes |
| Sounds | `tools/sounds/bellwether.py`: fleece, packed snow, and a stopped bell. A warning is as long as the move's `BLOW`: change both together |
| Its ground | `FIGHT_ICE` in `src/maps/bellfrost/plan.ts`. Keep props and other fights off it |
| Checks | `tools/checks/lake-boss.mjs`, `boss-sounds.mjs` |

Saved as the find `boss/bellwether`.

## Looking and balancing

`node tools/boss.mjs out.jpg storm --map=bellfrost --part=1` (also `listen`, `wake`, `burst`, `calm`).

`node tools/bossbot.mjs --map=bellfrost --gear=3 --rarity=magic --skill=0.55 --react=0.42`. The test player is a guess at a person; no
one has played this yet.

In level 3 magic gear, 7000 health, 2026-12-23:

| Test player | Dodges | Reacts in | Won | Length |
|---|---|---|---|---|
| careful | every blow it sees | 0.3 s | 22 of 22, almost unhurt | 2.5 min |
| good | 75% | 0.3 s | 22 of 22 | 2.4 min |
| average | 55% | 0.42 s | 12 of 22 | 2.3 min |
| weak | 35% | 0.6 s | 1 of 22 | |
