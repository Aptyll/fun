# How hard the game is

Noah asked for a difficult game. The aim is **hard but fair**: every attack is announced and can be dodged, and a mistake costs a lot.
The players are imagined (`PLAYERS` in `tools/balance.mjs`): nobody has been measured yet, so trust the differences between runs more than any
single number, and change `PLAYERS` once real people have played.

## Targets, for a whole map with the gear found on the way

| Player | Target |
| --- | --- |
| Average: answers two warnings in three, often dodges at the wrong moment | Falls about once or twice in the first map and more often in each later one; the last boss is the hardest fight |
| Careful: slower, but watches everything and attacks only when it is safe | Can win every fight, and falls less than once a map |
| Only holds the attack button | Loses to both bosses and to the last ordinary fight of most maps |

- The very first fight is a lesson and stays harmless.
- What is easy to see coming hits hardest. Rings, stomps and mist, which catch careful players too, cost little.
- Difficulty comes from damage and pace. Enemies gain health only by level, about as fast as gear makes the hero stronger.
- Each map starts two levels above the one before, for enemies and for chests, so gear keeps improving.
- A fall never costs gear. Beaten enemies stay beaten for four minutes, long enough to walk back. After that a fight returns one level higher, two at most.
- Bosses never get weaker. Someone stuck needs better dodging or better gear.
- No blow should take more than about 70% of the health of a hero with the usual gear for that place. Without gear, the last boss fells a hero in one or two blows.

## Where to change it
`src/game/difficulty.ts` holds the numbers for all enemies and bosses together. Single enemies: the first lines of their files in `src/enemies/`.
Bosses: `src/boss/tuning.ts` and `src/boss/snuffer/tuning.ts`. Who stands where: `encounters.ts` of each map.

## Measured on 2026-12-23, falls per map
Eight runs each (16 for Golden Reach), with the hero who runs 7 m/s, with gear, elites and the learned abilities. A few unlucky runs fall very often and pull the average up, so the middle run is given too.

| Map | Average player (middle run) | Careful player |
| --- | --- | --- |
| Amber Cliffs with the Gatewarden | 0.9 (1) | 0.4 |
| Golden Reach, before its boss | 2.0 (2) | 0.2 |
| Glasswood with the Great Snuffer | 9.8 (2) | 0.0 |

One of the eight average runs in Glasswood fell 41 times, nearly all to the boss; without it the average is about 5.
The Gatewarden takes a little over a minute, the Great Snuffer about two and a half for a careful player.
A weak player, who answers one warning in three and never learns, fell about 22 times in the Amber Cliffs (5 runs, before the hero got faster). That is the price of a difficult
game; lower `harm`, `bossHarm` or the Gatewarden's `DAMAGE` if real beginners give up there.

Later that night, with balance that breaks, bigger groups and wounds that stay after a fall. Road only, without the side paths, same tool (`--mode=road`), falls on the way including the Gatewarden:

| Player | `main` before | After |
| --- | --- | --- |
| Average | 3.9 (15 runs, a few very unlucky ones among them) | 1.4 (12 runs) |
| Careful | not measured | 0.3 (3 runs) |
| Weak | 31 (6 runs) | 16 (9 runs, before the Gatewarden's damage went up by an eighth) |

A boss that can be broken open lasts less long, so the Gatewarden's `DAMAGE` was raised to keep the average player's falls at one or two. Do the same check for the other bosses before trusting them.
Bellfrost and Moonwater Gardens are not measured yet.

### With levels and later walks, same day
Average player, falls per map. Two runs each unless noted, so these only show that no walk is hopeless or trivial. The hero has no new ability power after level 9.

| Walk (enemy level) | Amber Cliffs | Golden Reach | Glasswood |
| --- | --- | --- | --- |
| 1 | 0.5 (6 runs) | 1.0 (2 runs, before the last change) | 2.2 (5 runs) |
| 2 (10) | 7.0 (2 and 12) | | |
| 6 (16) | 4.0 | | |
| 11 (23) | 5.0 | | |
| 15 (29) | | 2.5 | |
| 20 (37) | | | 1.0 |

Hero level assumed on arrival: walk 1: 1, 7 in Golden Reach, 8 in Glasswood. Later walks: `AT` in `tools/balance.mjs`.
When abilities grow stronger after level 9, raise `lateSting` and `lateBulk`.

## Measuring
`npm run build`, then `node tools/balance.mjs --map=autumn --mode=journey --runs=12` (a few minutes). It plays the built game's own code without drawing it.
On later maps the hero arrives with what the maps before would have given.
Try `--mode=fights --only=1` for one fight alone, or `--set=harm:1.5,tempo:1` to test other difficulty numbers without changing the game.
Even with twelve runs, a difference of one fall for the average player is noise.
