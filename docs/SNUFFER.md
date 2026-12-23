# The Great Snuffer

The last boss, at the west end of Glasswood. It is the great lamp itself: Tallow gave it legs and an arm so that it could go out and gather
the light of every other lamp, "to keep it safe". It carries its own snuffing hood as a hammer. Tallow is in the cabin at its side.
Beaten, it is not destroyed. It walks to the middle of the ground, kneels, lays the hood down and opens. Then its last light goes out.
That is where the ending begins: the hero has to give their own flame.

## The fight
It wakes when the hero comes within 9.5 m. Three lamps stand round the ground.

| Part | Health | New |
| --- | --- | --- |
| 1 | 100 to 68% | Hood slam, a wide sweep, three beams from the gaps in its shutters |
| 2 | 68 to 34% | It puts the three lamps out and locks its shutters. Beams all round, twice. Sparks that come down where the hero is heading. It draws everything in, then lets go |
| 3 | below 34% | Faster, three volleys of beams, and rings after the slam and the draw |

- While the lamps are out it takes little damage. The hero lights one by going up to it or striking it. When all three burn, it is dazzled for
  about five seconds with its shutters flung open, and takes half as much again.
- It puts them out again and again: the time between counts while it attacks, but not while it is shut or dazzled.
- Drawing in opens its shutters too, for whoever dares to stay close. Staying close for long makes it draw in sooner.
- Every blow is marked on the ground first. Volleys never overlap. The ground glows for half a second where a ring will start.
- One blow can't carry it past the end of a part. Each part that ends gives the hero 30 health, each lamp 4.
- If the hero falls or walks away it returns to its post, mends and lights the lamps again. After a fall a beaten part stays beaten; walking away starts it over.
- Freed, it stays a lamp, saved with the other finds as `boss/snuffer`. It drops seven items of level 12.

## Connecting to it
`bossEvents` (`src/boss/events.ts`) announces the same moments as for the Gatewarden, with `boss: 'snuffer'`, and `lamp` with `lit` or `out`.
The ending takes over at `end`: `await boss.finale()` returns `{ wick, setLight }`, the tip of the wick and a dial from 0 (cold) to 1 (burning).
It also works on a later visit, and puts the open lamp in place at once.

Its sounds are made in `tools/sounds/snuffer.py` and connected in `src/boss/sounds.ts`. A new move needs a warning of its own there; a check fails if one is silent or shared.

## Changing it
- Numbers, lines and places: `src/boss/snuffer/tuning.ts`. Poses: `poses.ts`. Model: `tools/blender/snuffer.py` (`--draft` while iterating).
- The ground and its three lamps: `ARENA` and `FIGHT_LAMPS` in `src/maps/glasswood/plan.ts`.
- Look at a move: `node tools/boss.mjs out.jpg draw --map=glasswood --part=2`. `dazzle` and `calm` work too.
- Balance: `node tools/bossbot.mjs --map=glasswood --gear=3 --rarity=magic`. The test player needs
  0.3 s to react, like a person. In level 3 magic gear it won 8 of 8 at skill 1 (one to six light hits at most, about 175 s) and 3 of 3 at skill
  0.75, with as little as 20 health left. In level 3 rare gear it won 3 of 3 at 0.75, in about 75 s. No person has played it yet.
  Since the lamps go out more often (4 to 5 times a fight instead of 2) magic gear won 4 of 4 in 140 to 156 s and rare gear 3 of 3 in 58 to 74 s, with a more careful test player.
  All these runs are from before its blows were made much heavier, see `docs/BALANCE.md`.

## A boss for another map
Extend `Boss` (`src/boss/boss.ts`: parts, warnings, timed blows, rings, health bar) and `Puppet` (`src/boss/puppet.ts`: moving parts, limbs that reach),
then add a line to `POSTS` in `src/boss/index.ts`. A boss never holds up the
journey: keep the map's far-end portal (`way` in its `index.ts`) outside the arena and outside the distance at which the boss wakes.

## What Tallow says
Tallow speaks from the cabin; the lines are in `LINES` in `src/boss/snuffer/tuning.ts`. The first meeting (`src/boss/story/snuffer.ts`, 32 s, once per saved game) says why the light was taken:
Tallow knows what the dark is like. (Being lost as a boy, and who found him, stays unsaid: it is the hidden secret.) The first time the hero lights all three lamps, Tallow notices that the hero still has their own. How these scenes work: docs/BOSS.md.
