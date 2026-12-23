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
- Bosses never get weaker. The Gatewarden keeps its beaten parts beaten after a fall, but each part has to be beaten in one go. Someone stuck needs better dodging or better gear.
- No blow should take more than about 70% of the health of a hero with the usual gear for that place. Without gear, the last boss fells a hero in one or two blows.

## Where to change it
`src/game/difficulty.ts` holds the numbers for all enemies and bosses together. Single enemies: the first lines of their files in `src/enemies/`.
No boss takes more than 70% of the hero's full health with one blow (`most`), whatever the gear.
Bosses: `src/boss/tuning.ts` and `tuning.ts` in each folder of `src/boss/`. Who stands where: `encounters.ts` of each map.

## Measured on 2026-12-23, falls per map
First walk, with levels, gear, elites, abilities and the hero who runs 7 m/s. Eight runs each unless noted. A few unlucky runs fall very often and pull the average up, so the middle run is given too.

| Map | Average player (middle run) | Careful player |
| --- | --- | --- |
| Amber Cliffs with the Gatewarden | 1.0 (0 to 1), 16 runs | 0.2 |
| Bellfrost, before the Bellwether | 1.4 (1) | 0.0 |
| Moonwater Gardens, before its boss | 0.3 (0) | 0.1 |
| Golden Reach with the Harbourmaster | 2.4 (1), 16 runs | 0.3 |
| Glasswood with the Great Snuffer | 2.9 (1) | 0.3 |

Moonwater is still mild for the average player: its fights are short, and more enemies there would go over the drawing limit.
The Gatewarden and the Harbourmaster take about a minute and a half, the Great Snuffer about two.
The Bellwether alone takes about a hundred seconds. It fells the average player in about one first try in seven, and one who only holds attack every time.
A weak player, who answers one warning in three and never learns, falls about 19 times in the Amber Cliffs (6 runs), most often at the Gatewarden and only
about once in the pillar plaza. That is the price of a difficult game; lower `harm`, `bossHarm` or the Gatewarden's `DAMAGE` if real beginners give up there.
The Thirsty Heron is measured by its own test player, this tool's player does not climb out of its flood.

### Weapons, level 1 to 30
Damage a second against one enemy that stands still, a common weapon, no other gear. A weapon's own damage and speed are `times` in `src/loot/items.ts`, so they
multiply everything else. As `more` they were added to the level bonus and slow weapons fell behind: the cleaver from 94% of the greatsword to 85%.

| | Greatsword | Cleaver | Longblade | Longbow | Shortbow | Greatbow |
| --- | --- | --- | --- | --- | --- | --- |
| Level 1 | 54 | 51 | 56 | 74 | 73 | 74 |
| Level 30 | 84 | 81 | 89 | 103 | 100 | 105 |

### With balance that breaks, 2026-12-23, 08:15 UTC
Amber Cliffs again, after bosses and big enemies could be broken open (`docs/BALANCE-BREAK.md`), groups grew, wounds stayed after a fall, and the hero had the new abilities.
Falls on the whole way, Gatewarden included:

| Player | Way | `main` before | Now |
| --- | --- | --- | --- |
| Average | with side paths | 1.1 (20 runs) | 0.5 (20 runs) |
| Average | road only | 2.7 (6 runs) | 0.9 (20 runs) |

The Gatewarden's `DAMAGE` went up by about 30% for this; with the numbers before, the average player hardly ever fell to it. Its heaviest blow takes 61 of the 100 health of a hero without gear.
A weak player falls about once in the plaza and most often to the Gatewarden: 12 times, and most of them gave up. Since its beaten parts stay beaten after a fall it is 8 times and they get through
(8 runs each). The average player falls to it 0.7 times either way, one who only holds attack about 5 times (8 runs). The other four bosses can be broken too; of those only the Great Snuffer was compared (8 fights each: 7 lost before, 6 after).
Runs of eight are too few: the same numbers gave 0.3 falls once and 1.1 the next time. Use 20 or more.

### With levels and later walks, same day
Average player, falls per map. Two runs each unless noted, so these only show that no walk is hopeless or trivial. The hero has no new ability power after level 9.

| Walk (enemy level) | Amber Cliffs | Golden Reach | Glasswood |
| --- | --- | --- | --- |
| 2 (10) | 1.5 (6 runs, ringing Scrapjaw softened) | | |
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
