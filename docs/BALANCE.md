# Balance of the Amber Cliffs

How hard the first map should be, and how to measure it. The players are imagined (`PLAYERS` in `tools/balance.mjs`): nobody has been measured yet,
so trust the differences between runs more than any single number, and change `PLAYERS` once real people have played.

## Targets, with the gear found on the way
Someone new is probably between weak and average.

| Fight | Average player loses | Weak player falls | What it is for |
| --- | --- | --- | --- |
| 1 Lone Rustling | about 5% of full health | never | See one leap |
| 2 Road pack | 5 to 15% | never | The first crowd |
| 3 South Scrapjaw | 5 to 20% | never | The first machine |
| 4 North path | 15 to 30% | up to 0.3 times | A pack in a Lampwright's light, then a Ruinbound, with a chest behind |
| 5 Plaza | 35 to 60% | about once | All four kinds at once: the test before the boss |
| 6 Gatewarden | falls up to 0.5 times | about twice | The end of the map |

- Each fight should cost more than the one before, for all three players.
- Gear: something to wear after nearly every fight, and about 1.6 times the damage and 1.4 times the staying power at the boss.
- A fall never costs gear, and beaten enemies stay beaten for four minutes, long enough to walk back and try again.

## Measuring
`npm run build`, then `node tools/balance.mjs --mode=journey --runs=12` (a few minutes). It plays the built game's own code without drawing it.
Try `--mode=fights --only=1` for one fight alone, or `--try=file.mjs` to test numbers without changing the game.
Twelve runs are enough to see a trend; a difference of 0.2 falls is noise.
