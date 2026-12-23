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
- Bosses never get weaker. At every boss a beaten part stays beaten after a fall (`mend` in `src/boss/boss.ts`), but each part has to be beaten in one go. Someone stuck needs better dodging or better gear.
- No blow should take more than about 70% of the health of a hero with the usual gear for that place. Without gear, the last boss fells a hero in one or two blows.

- One move of a boss should leave a healthy hero standing, not only one blow, and rings cost little. The Great Snuffer's glare, sweep and rings broke that until 11:45 UTC. It rests less instead: 1.7 falls for
  the average player (12 runs), none for the careful one.

## Where to change it
`src/game/difficulty.ts` holds the numbers for all enemies and bosses together. Single enemies: the first lines of their files in `src/enemies/`.
No boss takes more than 70% of the hero's full health with one blow (`most`), whatever the gear.
Bosses: `src/boss/tuning.ts` and `tuning.ts` in each folder of `src/boss/`. Who stands where: `encounters.ts` of each map.

## Measured on 2026-12-23, 10:00 UTC, falls per map
First walk, with balance that breaks, levels, gear, elites and all abilities. 12 to 14 runs each. A few unlucky runs fall very often and pull the average up, so the middle run is given too.

| Map | Before these numbers | Average player (middle run) | Careful player |
| --- | --- | --- | --- |
| Amber Cliffs with the Gatewarden | 0.4 | 0.8 (0), 16 runs; road only 1.3 (1), 20 runs | 0.0 |
| Bellfrost with the Bellwether | 1.3 | 1.8 (1) | 0.1 |
| Moonwater Gardens, before the Thirsty Heron | 0.0 | 1.2 (0) | 0.3 |
| Golden Reach with the Harbourmaster | 0.1 | 2.1 (1) | 0.3 |
| Glasswood with the Great Snuffer | 0.7 | 3.4 (3) | 0.2 |

Breaking and the ability tree had made the hero about four times as strong by Golden Reach, more than enemies gained, so every fight there was over in half the time.
`sting` and `bulk` now follow the hero again, Moonwater's fights are one level higher, and all five bosses have more health and hit harder. The Gatewarden also rests less between moves.

- Bosses, average player: Gatewarden 60 to 90 s, Bellwether 100 s, Harbourmaster 140 s, Great Snuffer 160 s, tries that failed included.
- The Bellwether alone fells the average player in 3 of 12 first tries, a careful one never, one who only holds attack in 10 of 12.
- The Thirsty Heron is measured with `bossbot.mjs` (level 5 magic gear, no hero levels, 8 fights each), because this tool's player does not climb out of its flood: skill 1 wins 7, skill 0.75 wins 6, skill 0.55 with 0.42 s wins 2. About two minutes.
- A weak player, who answers one warning in three and never learns, falls about 14 times in the Amber Cliffs (10 runs), 8 of them at the Gatewarden and less than once in the plaza. In later maps such a player
  falls about as often and may give up. That is the price of a difficult game; lower `harm`, `bossHarm` or the Gatewarden's `DAMAGE` if real beginners give up there.
- In Bellfrost the average player often wakes the Bellwether while walking over the lake, so its falls are partly counted in other fights.

### The first boss as a new player meets it, 11:15 UTC
Straight along the road (`--mode=road`), so with the least gear and hero level 4 to 5. Falls at the Gatewarden alone.

| Player | Emberblade | Wayfinder | Lantern Sage |
| --- | --- | --- | --- |
| Average, its harder first draft (14 runs) | 1.9 | 0.8 | 1.2 |
| Average, now (20 runs) | 1.2 | | |
| Careful, harder draft (6 runs) | | 0.0 | |
| Weak, harder draft (8 runs) | 14, gave up | 15, gave up | 14, gave up |
| Weak, now (8 runs) | 11 | 9 | 13 |

**Help from the third fall on** (`src/boss/patience.ts`, 11:45 UTC, 12 runs each): the weak player now always gets through, after 5 falls with the Emberblade (measured with slightly less help),
5 with the Lantern Sage and 8 with the Wayfinder, about half of whose damage there came from enemies met on the way back. First tries are unchanged.

So it is hard but fair: watching it is enough. Weak players do better after the side paths, which bring gear and levels. A weak archer fell 6 times in the plaza, mostly to Scrapjaw shells;
they do three quarters of its bite (`SHELL`) and come less often at someone far off (`FAR`). Now it is 3 to 4 times.

**Again with the new start** (13:20 UTC: Hearthwick open, one Rustling alone comes first), main road only, 16 average and 8 to 10 weak runs. Falls at the Gatewarden, and in brackets how many full bars of health it took:

| Player | Emberblade | Wayfinder | Lantern Sage |
| --- | --- | --- | --- |
| Average | 0.7 (1.8) | 0.1 (1.3) | 0.6 (2.1) |
| Weak | 4.0 (6.4) | 8.0 (11.3) | 4.6 (7.1) |

A careful Emberblade never fell in 10 runs. With the side paths the average player falls 0.4 to 0.8 times on the whole map, as before, so no number changed. The Wayfinder is the easiest class here for an average player and the hardest for a weak one.

### Parties
Average player, Golden Reach, falls on the whole way (`--party=N`, 8 to 10 runs each).

| Companions | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Blows a quarter of a plain hero's, 25% health each | 2.0 | 3.6 | 3.6 | 3.0 |
| Now: blows 0.9 of it (`RULES.damage`), 15% health each (`party`) | 2.0 | 1.5 | 1.4 | 1.1 |

They used to deal about 3% of all damage each, because the hero's gear is not counted in their blows and they are often busy walking. Now it is 10 to 15%, so company helps a little and never plays the game for anyone.

### With beaten parts that stay beaten at every boss, 11:50 UTC
20 runs each, whole maps. The Dunedelver did 14 damage then, was 17, because its bursts were what stopped weak players in Golden Reach. The Harbourmaster and the Bellwether move about 6% faster and rest a third less.

| Average player | Falls (middle run) | At the boss |
| --- | --- | --- |
| Bellfrost, before the faster Bellwether | 2.4 (2) | 1 of 5 first tries lost, with it faster |
| Golden Reach | 2.6 (3) | 0.25 |
| Glasswood | 2.5 (2) | 1.6 |

Then the Harbourmaster's throw and haul went from 62 and 71 to 44 and 62: caught by both in a row, a healthy hero fell within seconds of the start. The average player now loses 3 of 16 first tries to it, was 11,
and still falls to it 0.26 times in a whole run (20 runs).

A careful player: Golden Reach 0.1 (8 runs), no first try lost at the Bellwether (20) or the Harbourmaster (16). A weak player still falls 17 times in Golden Reach, 10 of them in the last ordinary fight, and gives up there.
That fight was then rebuilt, see below.

### Golden Reach's fights rebuilt, 13:30 UTC
Whole map with the Emberblade (`--mode=journey`), falls per fight. A weak player who has fallen more than 14 times in all gives up.

| Player | Third | Fourth | Fifth, before the boss | Harbourmaster | All |
| --- | --- | --- | --- | --- | --- |
| Average before (20 runs) | 0.45 | 0.15 | 0.80 | 0.25 | 1.7 |
| Average now (20 runs) | 0.10 | 0.30 | 0.55 | 0.15 | 1.1 |
| Weak before (8 runs) | 5.1 | 5.3 | 10.0 | never reached | gave up |
| Weak now (8 runs) | 2.5 | 4.3 | 6.5 | 8.3 | 18.1 |

In another 12 runs 10 weak players beat the fifth fight; before, none of 8 did. Two thirds of their damage had come from the Dunedelver, which nobody could answer while it was under the sand.
What changed: it can be thrown out, its burst does 20, the Galewing's gust hurts half as much, two Galewings never come together with a burrowing pack, the last fight has a quiet moment and lies
further from the boss, and enemies keep more wounds with each fall in the same fight. Runs of the same numbers differ: another version close to this one gave the average player 1.3.
Two Galewings at once stop weak players; one more Dunedelver does not. How well blows count under the sand (`GRIP`) moves the average player most: 1.4 gave 0.3 to 0.8 falls, none while the mound runs gave 2.7.

### Weapons, level 1 to 30
Damage a second against one enemy that stands still, a common weapon, no other gear. A weapon's own damage and speed are `times` in `src/loot/items.ts`, so they
multiply everything else. As `more` they were added to the level bonus and slow weapons fell behind: the cleaver from 94% of the greatsword to 85%.

| | Greatsword | Cleaver | Longblade | Longbow | Shortbow | Greatbow |
| --- | --- | --- | --- | --- | --- | --- |
| Level 1 | 54 | 51 | 56 | 74 | 73 | 74 |
| Level 30 | 84 | 81 | 89 | 103 | 100 | 105 |

### When balance that breaks came in, 2026-12-23, 08:15 UTC
Older than the table above, kept for comparison.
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

### Later walks, same day
Average player, falls per map, with the new numbers. Few runs, so these only show that no walk is hopeless or trivial. The hero has no new ability power after level 9.

| Walk | Map | Falls | Runs |
| --- | --- | --- | --- |
| 2 | Amber Cliffs | 7.7 (careful 1.3) | 6 |
| 2 | Glasswood | 3.3 | 8 |
| 8 | Golden Reach | 7.0 | 3 |

`lateSting` and `lateBulk` went down to 0.01 after these runs, which takes about a tenth off walk 8. A walk has about twelve fights, twice as many as the first.

Hero level assumed on arrival: walk 1: 1, 7 in Golden Reach, 8 in Glasswood. Later walks: `AT` in `tools/balance.mjs`.
When abilities grow stronger after level 9, raise `lateSting` and `lateBulk`.

## Measuring
`npm run build`, then `node tools/balance.mjs --map=autumn --mode=journey --runs=12` (a few minutes). It plays the built game's own code without drawing it.
On later maps the hero arrives with what the maps before would have given.
Try `--mode=fights --only=1` for one fight alone, or `--set=harm:1.5,tempo:1` to test other difficulty numbers without changing the game.
Even with twelve runs, a difference of one fall for the average player is noise.
